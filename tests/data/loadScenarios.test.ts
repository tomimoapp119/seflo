import { describe, expect, it, vi } from 'vitest';
import { LOADER_FAILURE_FILE, loadBundledScenarios, validateScenarioModules } from '../../src/data/loadScenarios.ts';
import { createPhishingInput, createPhishingInputWith } from '../fixtures/scenarioFixtures.ts';

/**
 * シナリオ読み込みのテスト
 *
 * 観点: 同梱データがすべて有効 / 同梱データの文面で答えを見せない / 壊れたファイルだけを除外 /
 *       ファイル名と id の一致 / id の重複 / 一覧の並び順（order の順に並べる・order の重複）/ ログ出力
 */

/** 同梱シナリオの id・並び順だけを変えた入力を作る（ファイル名は id と合わせて渡すこと） */
function createInputWith(id: string, order: number) {
  return createPhishingInputWith((draft) => {
    draft.id = id;
    draft.order = order;
  });
}

describe('loadBundledScenarios（同梱データ）', () => {
  it('同梱のシナリオはすべて検証を通る', () => {
    const result = loadBundledScenarios();
    expect(result.errors).toEqual([]);
    expect(result.scenarios.map((scenario) => scenario.id)).toContain('phishing-mfa');
  });
});

/**
 * 正解のパーツを指す言葉（名前と、かっこの中の略語）
 * 例：「送信元の認証（SPF・DKIM・DMARC）」→ 送信元の認証・SPF・DKIM・DMARC
 */
function answerTerms(label: string): string[] {
  const match = /^(.*?)(?:（(.*)）)?$/.exec(label);
  const base = match?.[1] ?? label;
  const inner = match?.[2]?.split(/[・、]/).map((term) => term.trim()) ?? [];
  return [base, ...inner].filter((term) => term !== '');
}

describe('同梱のシナリオの文面（答えを見せない：要件定義書 3.5・ADR-011・ADR-016）', () => {
  /**
   * 設計意図: 防御を選ぶ前に見える文（用語の解説・手口のふりかえり・攻撃の解説文）と、誤答のときに出す文
   * （不正解のパーツの feedback・failureDetail・すり抜けたときの解説文）に、正解のパーツの名前が入ると、
   * 再挑戦の前に答えが分かってしまう。シナリオを足すたびに目で確かめる代わりに、同梱の全シナリオで確かめる
   * - 復旧のステップ（recovery：ADR-020）の文は、守れたときだけ再生するため、ここでは確かめない
   */
  it.each(loadBundledScenarios().scenarios.map((scenario) => [scenario.id, scenario] as const))(
    '%s：防御を選ぶ前と誤答のときの文に、正解のパーツの名前を書かない',
    (_id, scenario) => {
      const correctIds = new Set(scenario.defenseSlots.map((slot) => slot.correctDefenseId));
      const terms = scenario.defenseOptions
        .filter((option) => correctIds.has(option.id))
        .flatMap((option) => answerTerms(option.label));
      expect(terms.length).toBeGreaterThan(0);

      const texts = [
        ...scenario.nodes.map((node) => node.tooltip),
        ...scenario.defenseOptions.map((option) => option.tooltip),
        ...scenario.defenseOptions
          .filter((option) => !correctIds.has(option.id))
          .flatMap((option) => [option.feedback, JSON.stringify(option.failureDetail ?? {})]),
        ...scenario.steps.flatMap((step) => {
          if ('blockedBy' in step) return [step.captionVulnerable, step.captionWrongDefense];
          return step.recovery ? [] : [step.caption];
        }),
        JSON.stringify(scenario.lure ?? {}),
      ];
      for (const text of texts) {
        for (const term of terms) expect(text, `「${term}」が書かれています`).not.toContain(term);
      }
    },
  );
});

describe('validateScenarioModules', () => {
  it('壊れたファイルだけを除外し、他のシナリオは使える', () => {
    const error = vi.spyOn(console, 'error').mockImplementation(() => {});
    const broken = createPhishingInputWith((draft) => {
      draft.id = 'broken';
      draft.steps[0].from = 'nobody';
    });
    const result = validateScenarioModules({
      './scenarios/phishing-mfa.json': createPhishingInput(),
      './scenarios/broken.json': broken,
    });

    expect(result.scenarios.map((scenario) => scenario.id)).toEqual(['phishing-mfa']);
    expect(result.errors).toHaveLength(1);
    expect(result.errors[0]?.file).toBe('broken.json');
    expect(result.errors[0]?.issues.map((issue) => issue.path)).toContain('steps.0.from');
    expect(error).toHaveBeenCalledWith(
      '[Seflo:ScenarioLoader] シナリオ JSON の検証に失敗しました',
      expect.objectContaining({ file: 'broken.json' }),
    );
  });

  it('ファイル名と id が一致しなければエラーにする', () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    const result = validateScenarioModules({ './scenarios/renamed.json': createPhishingInput() });
    expect(result.scenarios).toEqual([]);
    expect(result.errors[0]?.issues[0]?.message).toContain('ファイル名「renamed」と一致しません');
  });

  it('同じ id が複数のファイルにあれば、2つ目以降をエラーにする', () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    const result = validateScenarioModules({
      './a/phishing-mfa.json': createPhishingInput(),
      './b/phishing-mfa.json': createPhishingInput(),
    });
    expect(result.scenarios).toHaveLength(1);
    expect(result.errors[0]?.issues[0]?.message).toContain('重複');
  });

  it('order の小さい順に並べる（ファイル名の順ではない）', () => {
    const result = validateScenarioModules({
      './scenarios/aaa-last.json': createInputWith('aaa-last', 30),
      './scenarios/zzz-first.json': createInputWith('zzz-first', 5),
      './scenarios/mmm-middle.json': createInputWith('mmm-middle', 10),
    });
    expect(result.errors).toEqual([]);
    expect(result.scenarios.map((scenario) => scenario.id)).toEqual(['zzz-first', 'mmm-middle', 'aaa-last']);
  });

  it('order が他のファイルと重なれば、ファイル名の順で後のファイルをエラーにする', () => {
    const error = vi.spyOn(console, 'error').mockImplementation(() => {});
    const result = validateScenarioModules({
      './scenarios/second.json': createInputWith('second', 1),
      './scenarios/first.json': createInputWith('first', 1),
    });
    expect(result.scenarios.map((scenario) => scenario.id)).toEqual(['first']);
    expect(result.errors).toEqual([
      { file: 'second.json', issues: [{ path: 'order', message: 'order「1」が「first.json」と重複しています' }] },
    ]);
    expect(error).toHaveBeenCalledWith(
      '[Seflo:ScenarioLoader] シナリオ JSON の検証に失敗しました',
      expect.objectContaining({ file: 'second.json' }),
    );
  });

  it('シナリオが0件でも例外を投げない', () => {
    expect(validateScenarioModules({})).toEqual({ scenarios: [], errors: [] });
  });
});

describe('loadBundledScenarios（想定外の例外）', () => {
  it('読み込み処理で例外が起きても投げず、検証エラーとして返す（白い画面にしない）', () => {
    const error = vi.spyOn(console, 'error').mockImplementation(() => {});
    const modules = {
      get './scenarios/broken.json'(): unknown {
        throw new TypeError('読み込めません');
      },
    };
    const result = loadBundledScenarios(modules);
    expect(result.scenarios).toEqual([]);
    expect(result.errors).toEqual([
      { file: LOADER_FAILURE_FILE, issues: [{ path: '-', message: '想定外のエラー（TypeError）' }] },
    ]);
    expect(error).toHaveBeenCalledWith(expect.stringContaining('[Seflo:ScenarioLoader]'), expect.anything());
  });
});
