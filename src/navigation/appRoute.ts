import { idSchema, type Scenario } from '../schemas/scenario.ts';

/**
 * 画面の切り替え（URL の # の後ろ）と、どの画面を出すかの規則（ADR-015）
 *
 * 設計意図:
 * - ルーターのライブラリを足さず、# の後ろだけで画面を切り替える。# の後ろはサーバーへ送られないため、
 *   どのシナリオを開いたかが配信元に伝わらず、配信の設定（書き換えの規則）も要らない
 * - 読み取りと判定は純粋関数にし、画面を描かずにテストで確かめられるようにする
 *   （描画・フォーカス・タブの題名は App と各画面が受け持つ）
 */

/** アプリの題名。index.html の <title> と同じ値を保つこと（テストで突き合わせる） */
export const APP_TITLE = 'Seflo（セフロ）｜動きでわかるサイバーセキュリティ入門';

/** 一覧の URL（# の後ろ）。学習画面の「シナリオ一覧」リンクの行き先 */
export const LIST_HASH = '#/';

const SCENARIO_HASH_PREFIX = '#/scenario/';

/** シナリオの学習画面の URL（# の後ろ）。id は小文字英数字と - _ だけなので、そのまま URL に使える */
export function scenarioHash(scenarioId: string): string {
  return `${SCENARIO_HASH_PREFIX}${scenarioId}`;
}

/** URL が指している場所 */
export type AppRoute =
  | { kind: 'list' }
  | { kind: 'scenario'; scenarioId: string }
  /** イラスト見本（開発用）。本番では開かない */
  | { kind: 'icons' }
  /** 知らない形の URL */
  | { kind: 'unknown' };

/**
 * # の後ろを読む
 * - 何も無い・`#`・`#/` は一覧
 * - `#/scenario/<id>` は学習画面。id の形がシナリオの規則に合わなければ、知らない形として扱う
 */
export function parseRoute(hash: string): AppRoute {
  if (hash === '' || hash === '#' || hash === LIST_HASH) return { kind: 'list' };
  if (hash === '#icons') return { kind: 'icons' };
  if (hash.startsWith(SCENARIO_HASH_PREFIX)) {
    const scenarioId = hash.slice(SCENARIO_HASH_PREFIX.length);
    if (idSchema.safeParse(scenarioId).success) return { kind: 'scenario', scenarioId };
  }
  return { kind: 'unknown' };
}

/** 実際に出す画面 */
export type AppScreen =
  | { kind: 'icons' }
  /** 表示できるシナリオが無い（エラー画面） */
  | { kind: 'empty' }
  /** notFound：指定されたシナリオ（または知らない形の URL）が見つからず、一覧を出している */
  | { kind: 'list'; notFound: boolean }
  /** openedByUrl：`#/scenario/<id>` で開いた（シナリオが1つだけで、一覧を飛ばして開いたときは false） */
  | { kind: 'scenario'; scenario: Scenario; openedByUrl: boolean };

/**
 * URL とシナリオの一覧から、出す画面を決める
 *
 * 規則:
 * - イラスト見本は、開いてよいとき（開発時）だけ出す
 * - シナリオが1つだけのときは、一覧を飛ばしてそのシナリオを出す。一覧を挟むと押す回数が増えるだけのため。
 *   2つ目を置いた時点で、自動で一覧が出る
 * - 見つからないシナリオ・知らない形の URL では、一覧に「見つかりませんでした」を添える
 *   （シナリオが1つだけのときは、そのシナリオを出す）
 */
export function resolveScreen(
  route: AppRoute,
  scenarios: readonly Scenario[],
  options: { allowIcons: boolean },
): AppScreen {
  if (route.kind === 'icons' && options.allowIcons) return { kind: 'icons' };
  if (scenarios.length === 0) return { kind: 'empty' };

  if (route.kind === 'scenario') {
    const scenario = scenarios.find((candidate) => candidate.id === route.scenarioId);
    if (scenario) return { kind: 'scenario', scenario, openedByUrl: true };
  }

  const [onlyScenario] = scenarios;
  if (scenarios.length === 1 && onlyScenario) return { kind: 'scenario', scenario: onlyScenario, openedByUrl: false };
  return { kind: 'list', notFound: route.kind !== 'list' };
}

/**
 * 画面を見分ける名前。これが変わったときだけ「画面が切り替わった」とみなし、見出しへフォーカスを移す
 * （シナリオが1つだけのとき、`#/` と `#/scenario/<id>` は同じ画面なので、切り替えとみなさない）
 */
export function screenKey(screen: AppScreen): string {
  return screen.kind === 'scenario' ? `scenario:${screen.scenario.id}` : screen.kind;
}

/**
 * タブの題名。`#/scenario/<id>` で開いた学習画面はシナリオ名にし、ブックマークや履歴でどのシナリオかが分かるようにする。
 * それ以外（一覧・一覧を飛ばしたトップ）はアプリの題名のまま
 */
export function screenTitle(screen: AppScreen): string {
  return screen.kind === 'scenario' && screen.openedByUrl ? `${screen.scenario.title}｜Seflo` : APP_TITLE;
}
