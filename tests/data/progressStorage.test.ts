import { describe, expect, it, vi } from 'vitest';
import {
  EMPTY_PROGRESS,
  MAX_CLEARED_SCENARIOS,
  MAX_PROGRESS_RAW_LENGTH,
  PROGRESS_STORAGE_KEY,
  loadProgress,
  markScenarioCleared,
  mergeProgress,
  parseProgress,
  saveProgress,
  serializeProgress,
  type ProgressStorage,
} from '../../src/data/progressStorage.ts';

/**
 * 進捗（クリア状態）の保存と読み込みのテスト（要件定義書 4.4 改訂：保存データも外部入力として扱う）
 *
 * 観点: 未保存・正しいデータ / 壊れたデータ（大きすぎる・JSON でない・形が違う・形式バージョン違い・不正な ID・件数超過）/
 *       重複の整理 / クリアの記録（変化なしは同じオブジェクト・上限で古い記録を捨てる）/ 別タブの記録との合流 /
 *       保存できない環境（localStorage の例外）でも例外を投げない / ログに保存値を出さない
 */

const stored = (value: unknown) => JSON.stringify(value);
const validRaw = stored({ schemaVersion: 1, clearedScenarioIds: ['phishing-mfa'] });

/** テスト用の保存先（Map で中身を持つ） */
function createMemoryStorage(initial: Record<string, string> = {}) {
  const values = new Map(Object.entries(initial));
  const storage: ProgressStorage = {
    getItem: vi.fn((key: string) => values.get(key) ?? null),
    setItem: vi.fn((key: string, value: string) => {
      values.set(key, value);
    }),
  };
  return { storage, values };
}

/** 読み書きのたびに例外を投げる保存先（プライベートブラウズ・容量超過の再現） */
function createFailingStorage(name: string): ProgressStorage {
  const fail = () => {
    throw new DOMException('ブラウザの制限', name);
  };
  return { getItem: vi.fn(fail), setItem: vi.fn(fail) };
}

describe('parseProgress', () => {
  it('未保存（null）は初期状態として読み込む', () => {
    expect(parseProgress(null)).toEqual({ ok: true, progress: EMPTY_PROGRESS });
  });

  it('正しいデータを読み込む', () => {
    expect(parseProgress(validRaw)).toEqual({ ok: true, progress: { clearedScenarioIds: ['phishing-mfa'] } });
  });

  it('知らないキーは捨てて読み込む（同じ形式のまま項目が増えても記録を消さない）', () => {
    const raw = stored({ schemaVersion: 1, clearedScenarioIds: ['a'], futureField: true });
    expect(parseProgress(raw)).toEqual({ ok: true, progress: { clearedScenarioIds: ['a'] } });
  });

  it('重複した ID は1つにまとめる', () => {
    const raw = stored({ schemaVersion: 1, clearedScenarioIds: ['a', 'b', 'a'] });
    expect(parseProgress(raw)).toEqual({ ok: true, progress: { clearedScenarioIds: ['a', 'b'] } });
  });

  it('大きすぎるデータは JSON として解析する前に拒否する', () => {
    expect(parseProgress('x'.repeat(MAX_PROGRESS_RAW_LENGTH + 1))).toEqual({ ok: false, problem: 'too_large' });
  });

  it.each([['{'], ['undefined'], ['']])('JSON でない値（%j）を拒否する', (raw) => {
    expect(parseProgress(raw)).toEqual({ ok: false, problem: 'invalid_json' });
  });

  it.each([
    ['形式バージョンが違う', { schemaVersion: 2, clearedScenarioIds: [] }],
    ['形式バージョンが無い', { clearedScenarioIds: [] }],
    ['ID の一覧が配列でない', { schemaVersion: 1, clearedScenarioIds: 'phishing-mfa' }],
    ['ID が文字列でない', { schemaVersion: 1, clearedScenarioIds: [1] }],
    ['ID の形式が違う（大文字・記号）', { schemaVersion: 1, clearedScenarioIds: ['<script>'] }],
    ['件数が上限を超える', { schemaVersion: 1, clearedScenarioIds: Array.from({ length: MAX_CLEARED_SCENARIOS + 1 }, (_, i) => `s${i}`) }],
    ['オブジェクトでない', ['phishing-mfa']],
    ['null', null],
  ])('%s場合は拒否する', (_label, value) => {
    expect(parseProgress(stored(value))).toEqual({ ok: false, problem: 'invalid_shape' });
  });
});

describe('serializeProgress', () => {
  it('形式バージョン付きで保存し、そのまま読み戻せる', () => {
    const progress = { clearedScenarioIds: ['phishing-mfa', 'sql-injection'] };
    const raw = serializeProgress(progress);
    expect(JSON.parse(raw)).toEqual({ schemaVersion: 1, clearedScenarioIds: ['phishing-mfa', 'sql-injection'] });
    expect(parseProgress(raw)).toEqual({ ok: true, progress });
  });
});

describe('markScenarioCleared・mergeProgress', () => {
  it('クリアしたシナリオを足す', () => {
    expect(markScenarioCleared(EMPTY_PROGRESS, 'phishing-mfa')).toEqual({ clearedScenarioIds: ['phishing-mfa'] });
  });

  it('すでにクリア済みなら同じオブジェクトを返す（変化なしと判定できる）', () => {
    const progress = { clearedScenarioIds: ['phishing-mfa'] };
    expect(markScenarioCleared(progress, 'phishing-mfa')).toBe(progress);
  });

  it('上限件数に達していたら、古い記録を捨てて新しい記録を残す', () => {
    const full = { clearedScenarioIds: Array.from({ length: MAX_CLEARED_SCENARIOS }, (_, i) => `s${i}`) };
    const next = markScenarioCleared(full, 'newest');
    expect(next.clearedScenarioIds).toHaveLength(MAX_CLEARED_SCENARIOS);
    expect(next.clearedScenarioIds.at(-1)).toBe('newest');
    expect(next.clearedScenarioIds).not.toContain('s0');
  });

  it('別のタブの記録と合わせる（どちらの記録も消さない）', () => {
    const merged = mergeProgress({ clearedScenarioIds: ['a'] }, { clearedScenarioIds: ['b', 'a'] });
    expect(merged).toEqual({ clearedScenarioIds: ['a', 'b'] });
  });

  it('足すものが無ければ同じオブジェクトを返す', () => {
    const base = { clearedScenarioIds: ['a', 'b'] };
    expect(mergeProgress(base, { clearedScenarioIds: ['b'] })).toBe(base);
  });
});

describe('loadProgress', () => {
  it('保存先から読み込む', () => {
    const { storage } = createMemoryStorage({ [PROGRESS_STORAGE_KEY]: validRaw });
    expect(loadProgress(storage)).toEqual({ clearedScenarioIds: ['phishing-mfa'] });
    expect(storage.getItem).toHaveBeenCalledWith('seflo_progress_v1');
  });

  it('壊れたデータは初期状態に戻し、理由と大きさだけをログに出す（保存値は出さない）', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const secretLike = '{"schemaVersion":1,"clearedScenarioIds":["ほかのデータ"]}';
    const { storage } = createMemoryStorage({ [PROGRESS_STORAGE_KEY]: secretLike });

    expect(loadProgress(storage)).toEqual(EMPTY_PROGRESS);
    expect(warn).toHaveBeenCalledWith(expect.stringContaining('[Seflo:Progress]'), {
      problem: 'invalid_shape',
      length: secretLike.length,
    });
    expect(JSON.stringify(warn.mock.calls)).not.toContain('ほかのデータ');
  });

  it('読み込みで例外が出ても初期状態を返す', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    expect(loadProgress(createFailingStorage('SecurityError'))).toEqual(EMPTY_PROGRESS);
    expect(warn).toHaveBeenCalledWith(expect.stringContaining('進捗を読み込めませんでした'), { error: 'SecurityError' });
  });

  it('保存先を使えない環境（null）では初期状態を返す', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    expect(loadProgress(null)).toEqual(EMPTY_PROGRESS);
    expect(warn).toHaveBeenCalledTimes(1);
  });

  it('保存先を省略すると、このブラウザの localStorage を使う', () => {
    window.localStorage.setItem(PROGRESS_STORAGE_KEY, validRaw);
    expect(loadProgress()).toEqual({ clearedScenarioIds: ['phishing-mfa'] });
  });
});

describe('saveProgress', () => {
  it('形式バージョン付きで保存し、成功を返す', () => {
    const { storage, values } = createMemoryStorage();
    expect(saveProgress({ clearedScenarioIds: ['phishing-mfa'] }, storage)).toBe(true);
    expect(values.get(PROGRESS_STORAGE_KEY)).toBe(validRaw);
  });

  it('保存で例外が出ても投げずに失敗を返し、種類だけをログに出す', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    expect(saveProgress({ clearedScenarioIds: ['a'] }, createFailingStorage('QuotaExceededError'))).toBe(false);
    expect(warn).toHaveBeenCalledWith(expect.stringContaining('進捗を保存できませんでした'), {
      error: 'QuotaExceededError',
    });
  });

  it('保存先を使えない環境（null）では何もせず失敗を返す', () => {
    expect(saveProgress({ clearedScenarioIds: ['a'] }, null)).toBe(false);
  });
});
