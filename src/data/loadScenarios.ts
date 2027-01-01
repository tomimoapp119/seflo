import { parseScenario, type Scenario, type ScenarioIssue } from '../schemas/scenario.ts';
import { describeError, reportError } from '../utils/errorReporting.ts';
import { logger } from '../utils/logger.ts';

/**
 * 同梱シナリオ JSON の読み込みと検証
 *
 * 設計意図:
 * - `src/data/scenarios/*.json` を自動で集めるため、シナリオ追加時にコードの登録作業を不要にする（要件定義書 5）
 * - JSON は型の付いていない値（unknown）として受け取り、必ず Zod で検証する（ADR-003）
 * - 1本が壊れていても他のシナリオは使えるよう、シナリオごとに成功・失敗を分けて返す
 */

export interface ScenarioLoadError {
  /** 問題のあったファイル名（例：phishing-mfa.json） */
  file: string;
  issues: ScenarioIssue[];
}

export interface ScenarioLoadResult {
  scenarios: Scenario[];
  errors: ScenarioLoadError[];
}

/** パス（例：./scenarios/phishing-mfa.json）からファイル名を取り出す */
function toFileName(path: string): string {
  return path.split('/').pop() ?? path;
}

/**
 * ファイルパス → JSON の中身 の対応を検証する（テストから任意のデータを渡せるよう、読み込み元と分離している）
 *
 * 追加の検証:
 * - ファイル名（拡張子なし）と `id` が一致すること。どのファイルを直せばよいかを id から辿れるようにするため
 * - 複数ファイルで `id` が重複しないこと。進捗保存のキーが衝突するため
 * - 複数ファイルで `order`（一覧の並び順）が重複しないこと。同じ値だと、どちらを上に出すかが書き手の意図と
 *   関係なく決まってしまうため（ADR-015）
 *
 * 返すシナリオは `order` の小さい順に並べる。一覧画面はこの順のまま番号を振って出す
 * （重複の判定はファイル名の順に行い、後のファイルをエラーにする。どのファイルが外れるかを毎回同じにするため）
 */
export function validateScenarioModules(modules: Readonly<Record<string, unknown>>): ScenarioLoadResult {
  const scenarios: Scenario[] = [];
  const errors: ScenarioLoadError[] = [];
  const seenIds = new Set<string>();
  /** 並び順 → それを使ったファイル名（重複したときに、どのファイルと重なったかを知らせるため） */
  const seenOrders = new Map<number, string>();

  for (const path of Object.keys(modules).sort()) {
    const file = toFileName(path);
    const result = parseScenario(modules[path]);

    if (!result.ok) {
      errors.push({ file, issues: result.issues });
      continue;
    }

    const expectedId = file.replace(/\.json$/, '');
    if (result.scenario.id !== expectedId) {
      errors.push({
        file,
        issues: [{ path: 'id', message: `id「${result.scenario.id}」がファイル名「${expectedId}」と一致しません` }],
      });
      continue;
    }

    if (seenIds.has(result.scenario.id)) {
      errors.push({ file, issues: [{ path: 'id', message: `id「${result.scenario.id}」が他のシナリオと重複しています` }] });
      continue;
    }

    const sameOrderFile = seenOrders.get(result.scenario.order);
    if (sameOrderFile !== undefined) {
      errors.push({
        file,
        issues: [{ path: 'order', message: `order「${result.scenario.order}」が「${sameOrderFile}」と重複しています` }],
      });
      continue;
    }

    seenIds.add(result.scenario.id);
    seenOrders.set(result.scenario.order, file);
    scenarios.push(result.scenario);
  }

  scenarios.sort((a, b) => a.order - b.order);

  for (const error of errors) {
    logger.error('ScenarioLoader', 'シナリオ JSON の検証に失敗しました', {
      file: error.file,
      issues: error.issues.map((issue) => `${issue.path}: ${issue.message}`),
    });
  }

  return { scenarios, errors };
}

/** Vite がビルド時に JSON を同梱する。値は検証前なので unknown として扱う */
const bundledScenarioModules: Record<string, unknown> = import.meta.glob('./scenarios/*.json', {
  eager: true,
  import: 'default',
});

/** 想定外の例外で読み込みが止まったときに、エラー画面へ出すファイル名の代わりの名前 */
export const LOADER_FAILURE_FILE = '（読み込み処理）';

/**
 * アプリに同梱された全シナリオを検証して返す
 *
 * 設計意図:
 * - 例外を投げない。呼び出し側（App.tsx）はモジュールの読み込み時にこれを呼ぶため、ここで例外が出ると
 *   ErrorBoundary やエラー画面より前に止まり、白い画面になってしまう。想定外の例外は記録し、検証エラーとして返す
 * - JSON の書式の誤り（カンマ抜け等）は、Vite がビルド時（開発サーバーでは読み込み時）にエラーにするため、
 *   公開した画面では起きない。ここで扱うのは、書式は正しいが中身がスキーマに合わない場合
 */
export function loadBundledScenarios(
  modules: Readonly<Record<string, unknown>> = bundledScenarioModules,
): ScenarioLoadResult {
  try {
    return validateScenarioModules(modules);
  } catch (error) {
    reportError('ScenarioLoader', error);
    return {
      scenarios: [],
      errors: [{ file: LOADER_FAILURE_FILE, issues: [{ path: '-', message: `想定外のエラー（${describeError(error).name}）` }] }],
    };
  }
}
