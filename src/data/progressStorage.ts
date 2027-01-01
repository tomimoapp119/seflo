// スキーマを作る前に Zod の設定（文字列からコードを作らない：ADR-014）を済ませるため、最初に読み込む
import '../schemas/zodConfig.ts';
import { z } from 'zod';
import { idSchema } from '../schemas/scenario.ts';
import { describeError } from '../utils/errorReporting.ts';
import { logger } from '../utils/logger.ts';

/**
 * 学習の進捗（シナリオのクリア状態）の保存と読み込み
 *
 * 設計意図:
 * - 保存先はこのブラウザの localStorage だけ。外部へ送らず、個人を特定する情報も持たない（要件定義書 1.3・4.3）。
 *   保存するのは「クリアしたシナリオの ID」だけで、日時も記録しない（必要最小限にするため）
 * - 保存データも外部入力として扱う（要件定義書 4.4 改訂）。利用者や拡張機能が書き換えたり、古い形式が残ったり
 *   しうるため、読み込み時に大きさ・JSON・形（Zod）を確かめ、どれかが違えば初期状態に戻す
 * - プライベートブラウズ等で localStorage を使えない環境では、読み書きの例外を捕まえてアプリを動かし続ける。
 *   その場合、クリアの記録はタブを開いている間だけ画面に残る（呼び出し側の状態）
 * - 判定や加工（純粋関数）と、localStorage への読み書きを分け、前者を入力と出力だけでテストできるようにする
 */

export const PROGRESS_STORAGE_KEY = 'seflo_progress_v1';
export const PROGRESS_SCHEMA_VERSION = 1;
/** 記録するシナリオの上限件数（不正に巨大なデータを溜めないため。同梱シナリオはこれより十分少ない） */
export const MAX_CLEARED_SCENARIOS = 100;
/**
 * 保存された文字列の上限（JSON として解析する前に確かめる）
 * 上限件数 × ID の最大長（40文字）＋引用符・区切りでも 5,000 文字未満に収まるため、余裕を見た値にする
 */
export const MAX_PROGRESS_RAW_LENGTH = 8192;

export interface Progress {
  readonly clearedScenarioIds: readonly string[];
}

export const EMPTY_PROGRESS: Progress = { clearedScenarioIds: [] };

/**
 * 保存データの形
 * 設計意図: 知らないキーは捨てて読み込む（z.object）。同じ形式バージョンのまま項目を足しても、
 * 古いアプリでクリア状態が消えないようにするため。形式を変えるときは schemaVersion を上げる
 */
const storedProgressSchema = z.object({
  schemaVersion: z.literal(PROGRESS_SCHEMA_VERSION),
  clearedScenarioIds: z.array(idSchema).max(MAX_CLEARED_SCENARIOS),
});

/** 読み込みで初期状態に戻した理由（ログと単体テストで使う） */
export type ProgressProblem = 'too_large' | 'invalid_json' | 'invalid_shape';

export type ProgressParseResult =
  | { readonly ok: true; readonly progress: Progress }
  | { readonly ok: false; readonly problem: ProgressProblem };

/**
 * 保存された文字列を進捗として検証する（純粋関数）
 * - 未保存（null）は初期状態として成功扱いにする
 * - 重複した ID は1つにまとめる（壊れたデータとはみなさない）
 */
export function parseProgress(raw: string | null): ProgressParseResult {
  if (raw === null) return { ok: true, progress: EMPTY_PROGRESS };
  if (raw.length > MAX_PROGRESS_RAW_LENGTH) return { ok: false, problem: 'too_large' };

  let json: unknown;
  try {
    json = JSON.parse(raw);
  } catch {
    return { ok: false, problem: 'invalid_json' };
  }

  const result = storedProgressSchema.safeParse(json);
  if (!result.success) return { ok: false, problem: 'invalid_shape' };
  return { ok: true, progress: { clearedScenarioIds: [...new Set(result.data.clearedScenarioIds)] } };
}

/** 保存する文字列にする（純粋関数） */
export function serializeProgress(progress: Progress): string {
  return JSON.stringify({ schemaVersion: PROGRESS_SCHEMA_VERSION, clearedScenarioIds: progress.clearedScenarioIds });
}

/**
 * シナリオをクリア済みにした進捗を返す（純粋関数）
 * - すでにクリア済みなら、同じオブジェクトをそのまま返す（呼び出し側が「変化なし」を判定できるように）
 * - 上限件数を超える場合は、古い記録から捨てる（新しくクリアしたシナリオを必ず残すため）
 */
export function markScenarioCleared(progress: Progress, scenarioId: string): Progress {
  if (progress.clearedScenarioIds.includes(scenarioId)) return progress;
  const ids = [...progress.clearedScenarioIds, scenarioId];
  return { clearedScenarioIds: ids.slice(Math.max(0, ids.length - MAX_CLEARED_SCENARIOS)) };
}

/** 2つの進捗のクリア記録を合わせる（別のタブが先に保存していた記録を消さないため） */
export function mergeProgress(base: Progress, addition: Progress): Progress {
  return addition.clearedScenarioIds.reduce(markScenarioCleared, base);
}

/** 読み書きに使う保存先（テストで差し替えられるよう、Storage の必要な部分だけを受け取る） */
export type ProgressStorage = Pick<Storage, 'getItem' | 'setItem'>;

/**
 * localStorage を取り出す
 * 設計意図: ブラウザの設定によっては、window.localStorage を参照しただけで例外（SecurityError）になるため
 */
function getDefaultStorage(): ProgressStorage | null {
  try {
    return window.localStorage;
  } catch {
    return null;
  }
}

/** 例外を、ログに出してよい最小限の情報（種類だけ）にする。メッセージに保存値が含まれうるため本文は出さない */
function errorName(error: unknown): string {
  return describeError(error).name;
}

/** 保存された進捗を読み込む。どんな失敗でも例外を投げず、初期状態を返す */
export function loadProgress(storage: ProgressStorage | null = getDefaultStorage()): Progress {
  if (!storage) {
    logger.warn('Progress', '保存領域を使えないため、クリアの記録はこのタブを開いている間だけ残ります');
    return EMPTY_PROGRESS;
  }

  let raw: string | null;
  try {
    raw = storage.getItem(PROGRESS_STORAGE_KEY);
  } catch (error) {
    logger.warn('Progress', '進捗を読み込めませんでした', { error: errorName(error) });
    return EMPTY_PROGRESS;
  }

  const result = parseProgress(raw);
  if (!result.ok) {
    // 保存値そのものはログに出さない（利用者の環境のデータのため）。理由と大きさだけを出す
    logger.warn('Progress', '保存された進捗の形式が正しくないため、初期状態に戻しました', {
      problem: result.problem,
      length: raw?.length ?? 0,
    });
    return EMPTY_PROGRESS;
  }
  return result.progress;
}

/** 進捗を保存する。保存できたかを返し、失敗しても例外を投げない */
export function saveProgress(progress: Progress, storage: ProgressStorage | null = getDefaultStorage()): boolean {
  if (!storage) return false;
  try {
    storage.setItem(PROGRESS_STORAGE_KEY, serializeProgress(progress));
    return true;
  } catch (error) {
    // 容量超過（QuotaExceededError）やプライベートブラウズの制限
    logger.warn('Progress', '進捗を保存できませんでした。クリアの記録はこのタブを開いている間だけ残ります', {
      error: errorName(error),
    });
    return false;
  }
}
