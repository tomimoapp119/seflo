import {
  isDefendableStep,
  type DefenseExplainer,
  type DefenseOption,
  type ExplanationDetail,
  type Scenario,
  type ScenarioStep,
} from '../schemas/scenario.ts';

/**
 * シナリオ再生の状態遷移（純粋関数）
 *
 * 設計意図:
 * - タイマーを含まない reducer として実装し、境界値・割り込み・判定のテストを入力と出力だけで書けるようにする（ADR-004）
 * - 勝敗・解説文・ボタンの活性は状態に保存せず、状態とシナリオから毎回計算する（ADR-007）。
 *   検証中は防御の選択を変えられないため、保存すると同じ事実を二重に持つだけになるため
 * - 挙動の確定値は要件定義書 3.4（改訂）に従う。不正な操作は例外にせず「何もしない」で受け流す
 */

export type Phase = 'attack' | 'defend' | 'verify';

/** 学習フェーズの順番（フェーズ表示の並び） */
export const PHASES: readonly Phase[] = ['attack', 'defend', 'verify'];

export const PLAYBACK_SPEEDS = [0.5, 1, 1.5] as const;
export type PlaybackSpeed = (typeof PLAYBACK_SPEEDS)[number];

/** 1ステップの基準時間（等倍）。Step 4 の演出調整で 2.0 秒から見直した（ADR-010） */
export const BASE_STEP_DURATION_MS = 2400;

export interface PlayerState {
  readonly phase: Phase;
  /** 表示中のステップ（0 始まり）。防御配置フェーズでは使わない */
  readonly stepIndex: number;
  readonly isPlaying: boolean;
  readonly speed: PlaybackSpeed;
  /** 防御スロット ID → 装着した防御パーツ ID */
  readonly selections: Readonly<Record<string, string>>;
  /** 未配置のまま検証しようとしたときのインラインガイド */
  readonly defendGuard: 'missing_selection' | null;
  /** 攻撃フェーズを最終ステップまで見たか（「防御を配置へ」の表示条件） */
  readonly hasWatchedAttack: boolean;
  /**
   * 再生をやり直した回数
   * 設計意図: 同じステップのまま最初から再生し直したとき（リセット等）に、
   * 描画側がアニメーションを再始動するきっかけ（key）として使う
   */
  readonly runId: number;
}

export type PlayerAction =
  | { type: 'play' }
  | { type: 'pause' }
  | { type: 'togglePlay' }
  /** 自動再生のタイマーが1ステップ分経過した */
  | { type: 'tick' }
  | { type: 'next' }
  | { type: 'prev' }
  | { type: 'reset' }
  | { type: 'setSpeed'; speed: PlaybackSpeed }
  | { type: 'goToAttack' }
  | { type: 'goToDefend' }
  | { type: 'selectDefense'; slotId: string; defenseId: string }
  | { type: 'startVerify' }
  | { type: 'retry' };

/** ステップの見え方（描画側の演出の分岐に使う） */
export type StepOutcome =
  /** 通常のステップ */
  | 'normal'
  /** 防御なしで攻撃が通る（攻撃フェーズ） */
  | 'vulnerable'
  /** 正しい防御で止まる（検証フェーズ） */
  | 'blocked'
  /** 防御をすり抜けて通る（検証フェーズ・不正解の防御） */
  | 'bypassed';

export interface VerifyResult {
  outcome: 'protected' | 'breached';
  /** 装着した防御パーツ（スロット順）。結果パネルで各パーツの feedback を出す */
  selectedOptions: DefenseOption[];
}

export function createInitialPlayerState(): PlayerState {
  return {
    phase: 'attack',
    stepIndex: 0,
    isPlaying: false,
    speed: 1,
    selections: {},
    defendGuard: null,
    hasWatchedAttack: false,
    runId: 0,
  };
}

// ---------------------------------------------------------------------------
// 状態から計算する値（セレクター）
// ---------------------------------------------------------------------------

export function getStepDurationMs(speed: PlaybackSpeed): number {
  return Math.round(BASE_STEP_DURATION_MS / speed);
}

export function getCurrentStep(scenario: Scenario, state: PlayerState): ScenarioStep | null {
  if (state.phase === 'defend') return null;
  return scenario.steps[state.stepIndex] ?? null;
}

/** 検証フェーズで、指定ステップが装着した防御で止まるか */
export function isStepBlocked(scenario: Scenario, state: PlayerState, index: number): boolean {
  if (state.phase !== 'verify') return false;
  const step = scenario.steps[index];
  if (!step || !isDefendableStep(step)) return false;
  return Object.values(state.selections).includes(step.blockedBy);
}

/**
 * 今のフェーズで再生できる最後のステップ
 * - 検証フェーズで防御に止められた場合は、止められたステップで攻撃が終わる（以降は再生しない）
 */
export function getLastPlayableIndex(scenario: Scenario, state: PlayerState): number {
  const lastIndex = scenario.steps.length - 1;
  if (state.phase !== 'verify') return lastIndex;
  const blockedIndex = scenario.steps.findIndex((_, index) => isStepBlocked(scenario, state, index));
  return blockedIndex === -1 ? lastIndex : blockedIndex;
}

/** 勝敗を決めるステップ（最初の、防御で止まりうるステップ）。スキーマ上必ず1つ以上ある */
export function getDecisiveStepIndex(scenario: Scenario): number {
  return scenario.steps.findIndex(isDefendableStep);
}

/**
 * 指定ステップの見え方（防御配置フェーズ・範囲外では null）
 * 設計意図: 描画側が、表示中より前のステップの結果（被害が積み重なる様子）も同じ規則で求められるようにする
 */
export function getStepOutcomeAt(scenario: Scenario, state: PlayerState, index: number): StepOutcome | null {
  if (state.phase === 'defend') return null;
  const step = scenario.steps[index];
  if (!step) return null;
  if (!isDefendableStep(step)) return 'normal';
  if (state.phase === 'attack') return 'vulnerable';
  return isStepBlocked(scenario, state, index) ? 'blocked' : 'bypassed';
}

export function getStepOutcome(scenario: Scenario, state: PlayerState): StepOutcome | null {
  return getStepOutcomeAt(scenario, state, state.stepIndex);
}

/** 表示中のステップの解説文（防御配置フェーズでは null） */
export function getCaption(scenario: Scenario, state: PlayerState): string | null {
  const step = getCurrentStep(scenario, state);
  if (!step) return null;
  if (!isDefendableStep(step)) return step.caption;
  switch (getStepOutcome(scenario, state)) {
    case 'blocked':
      return step.captionProtected;
    case 'bypassed':
      return step.captionWrongDefense;
    default:
      return step.captionVulnerable;
  }
}

export function canGoPrev(state: PlayerState): boolean {
  return state.phase !== 'defend' && state.stepIndex > 0;
}

export function canGoNext(scenario: Scenario, state: PlayerState): boolean {
  return state.phase !== 'defend' && state.stepIndex < getLastPlayableIndex(scenario, state);
}

/**
 * フェーズの表示（ヘッダー）から、指定のフェーズへ移れるか
 *
 * 設計意図:
 * - reducer の goToAttack / goToDefend / startVerify の受け付け条件と同じにし、押しても何も起きないボタンを作らない
 * - 「1. 攻撃を見る」は常に押せる（攻撃フェーズ中に押すと再生だけ止まる：要件定義書 3.4 改訂）
 * - 「3. 防御を検証」は防御配置フェーズからだけ押せる。未選択なら押した後に reducer が未配置ガードを出す
 */
export function canEnterPhase(state: PlayerState, phase: Phase): boolean {
  switch (phase) {
    case 'attack':
      return true;
    case 'defend':
      return state.hasWatchedAttack && state.phase !== 'defend';
    case 'verify':
      return state.phase === 'defend';
  }
}

/** すべての防御スロットに防御パーツが装着されているか（検証へ進む条件） */
export function isSelectionComplete(scenario: Scenario, state: PlayerState): boolean {
  return scenario.defenseSlots.every((slot) => state.selections[slot.id] !== undefined);
}

/** すべての防御スロットに正解の防御パーツが装着されているか */
export function isSelectionCorrect(scenario: Scenario, state: PlayerState): boolean {
  return scenario.defenseSlots.every((slot) => state.selections[slot.id] === slot.correctDefenseId);
}

/**
 * 検証の結果（検証フェーズで、再生できる最後のステップに着いたときだけ返す）
 *
 * - 勝敗は「勝敗を決めるステップ」で攻撃が止まったかで決める。演出（止まった／すり抜けた）と結果を必ず一致させるため
 * - 結果は再生の終わりに出す。すり抜けた後にも被害のステップがある場合、途中で結果パネルが演出を隠さないようにするため
 */
export function getVerifyResult(scenario: Scenario, state: PlayerState): VerifyResult | null {
  if (state.phase !== 'verify') return null;
  if (state.stepIndex !== getLastPlayableIndex(scenario, state)) return null;
  const decisiveIndex = getDecisiveStepIndex(scenario);
  if (decisiveIndex === -1) return null;

  const selectedOptions = scenario.defenseSlots.flatMap((slot) => {
    const option = scenario.defenseOptions.find((candidate) => candidate.id === state.selections[slot.id]);
    return option ? [option] : [];
  });
  return {
    outcome: isStepBlocked(scenario, state, decisiveIndex) ? 'protected' : 'breached',
    selectedOptions,
  };
}

/** 防げた理由の説明を出す防御パーツ1件 */
export interface DefenseExplanation {
  option: DefenseOption;
  explainer: DefenseExplainer;
}

/**
 * 防げた理由の詳しい説明を出すパーツ（検証で防御に成功したときだけ返す。スロット順・重複なし）
 *
 * 設計意図:
 * - 誤答のときに出すと答えが分かるため、成功したときだけ返す（ADR-012）
 * - 正解のスロットに装着したパーツだけを返す。正解かどうかはシナリオの correctDefenseId だけで決める（ADR-003）
 */
export function getDefenseExplanations(scenario: Scenario, state: PlayerState): DefenseExplanation[] {
  if (getVerifyResult(scenario, state)?.outcome !== 'protected') return [];
  const explanations: DefenseExplanation[] = [];
  for (const slot of scenario.defenseSlots) {
    if (state.selections[slot.id] !== slot.correctDefenseId) continue;
    const option = scenario.defenseOptions.find((candidate) => candidate.id === slot.correctDefenseId);
    if (!option?.explainer || explanations.some((entry) => entry.option.id === option.id)) continue;
    explanations.push({ option, explainer: option.explainer });
  }
  return explanations;
}

/** 防げなかった理由の詳しい説明を出す防御パーツ1件 */
export interface DefenseFailureDetail {
  option: DefenseOption;
  detail: ExplanationDetail;
}

/**
 * 防げなかった理由の詳しい説明を出すパーツ（検証で防御に失敗したときだけ返す。スロット順・重複なし）
 *
 * 設計意図:
 * - 失敗の結果と一緒に出すため、結果が「突破された」ときだけ返す（成功したときは防げた理由を出す：ADR-012）
 * - 正解ではないパーツを装着したスロットについてだけ返す。正解かどうかはシナリオの correctDefenseId だけで決める（ADR-003）
 * - 中身はパーツの failureDetail。書かれていないパーツは、今までどおり feedback だけを出す（ADR-016）
 */
export function getFailureDetails(scenario: Scenario, state: PlayerState): DefenseFailureDetail[] {
  if (getVerifyResult(scenario, state)?.outcome !== 'breached') return [];
  const details: DefenseFailureDetail[] = [];
  for (const slot of scenario.defenseSlots) {
    const selectedId = state.selections[slot.id];
    if (selectedId === undefined || selectedId === slot.correctDefenseId) continue;
    const option = scenario.defenseOptions.find((candidate) => candidate.id === selectedId);
    if (!option?.failureDetail || details.some((entry) => entry.option.id === option.id)) continue;
    details.push({ option, detail: option.failureDetail });
  }
  return details;
}

// ---------------------------------------------------------------------------
// 状態遷移
// ---------------------------------------------------------------------------

/** 攻撃フェーズで最終ステップに着いたら「攻撃を見た」ことを記録する */
function markWatched(scenario: Scenario, state: PlayerState): PlayerState {
  if (state.phase === 'attack' && !state.hasWatchedAttack && state.stepIndex >= scenario.steps.length - 1) {
    return { ...state, hasWatchedAttack: true };
  }
  return state;
}

function play(scenario: Scenario, state: PlayerState): PlayerState {
  if (state.phase === 'defend' || state.isPlaying) return state;
  // 最終ステップで「再生」を押した場合は先頭から再生し直す（要件定義書 3.4 改訂）
  if (state.stepIndex >= getLastPlayableIndex(scenario, state)) {
    return { ...state, stepIndex: 0, isPlaying: true, runId: state.runId + 1 };
  }
  return { ...state, isPlaying: true };
}

function tick(scenario: Scenario, state: PlayerState): PlayerState {
  if (!state.isPlaying) return state;
  const lastIndex = getLastPlayableIndex(scenario, state);
  const nextIndex = Math.min(state.stepIndex + 1, lastIndex);
  // 自動再生は再生できる最後のステップで止まる
  return markWatched(scenario, { ...state, stepIndex: nextIndex, isPlaying: nextIndex < lastIndex });
}

/** 手動のステップ移動。自動再生中なら即座に一時停止する（割り込み制御） */
function moveTo(scenario: Scenario, state: PlayerState, targetIndex: number): PlayerState {
  if (state.phase === 'defend') return state;
  const clampedIndex = Math.max(0, Math.min(targetIndex, getLastPlayableIndex(scenario, state)));
  if (clampedIndex === state.stepIndex && !state.isPlaying) return state;
  return markWatched(scenario, { ...state, stepIndex: clampedIndex, isPlaying: false });
}

function selectDefense(scenario: Scenario, state: PlayerState, slotId: string, defenseId: string): PlayerState {
  if (state.phase !== 'defend') return state;
  const slotExists = scenario.defenseSlots.some((slot) => slot.id === slotId);
  const optionExists = scenario.defenseOptions.some((option) => option.id === defenseId);
  if (!slotExists || !optionExists) return state;
  if (state.selections[slotId] === defenseId && state.defendGuard === null) return state;
  return { ...state, selections: { ...state.selections, [slotId]: defenseId }, defendGuard: null };
}

export function scenarioPlayerReducer(scenario: Scenario, state: PlayerState, action: PlayerAction): PlayerState {
  switch (action.type) {
    case 'play':
      return play(scenario, state);
    case 'pause':
      return state.isPlaying ? { ...state, isPlaying: false } : state;
    case 'togglePlay':
      return state.isPlaying ? { ...state, isPlaying: false } : play(scenario, state);
    case 'tick':
      return tick(scenario, state);
    case 'next':
      return moveTo(scenario, state, state.stepIndex + 1);
    case 'prev':
      return moveTo(scenario, state, state.stepIndex - 1);
    case 'reset':
      // リセット＝最初から再生（要件定義書 3.2 C）
      if (state.phase === 'defend') return state;
      return { ...state, stepIndex: 0, isPlaying: true, runId: state.runId + 1 };
    case 'setSpeed':
      if (!PLAYBACK_SPEEDS.includes(action.speed) || action.speed === state.speed) return state;
      return { ...state, speed: action.speed };
    case 'goToAttack':
      // すでに攻撃フェーズなら位置は変えず、再生だけ止める
      if (state.phase === 'attack') return state.isPlaying ? { ...state, isPlaying: false } : state;
      return { ...state, phase: 'attack', stepIndex: 0, isPlaying: false, defendGuard: null, runId: state.runId + 1 };
    case 'goToDefend':
      if (!state.hasWatchedAttack || state.phase === 'defend') return state;
      return { ...state, phase: 'defend', stepIndex: 0, isPlaying: false, defendGuard: null };
    case 'selectDefense':
      return selectDefense(scenario, state, action.slotId, action.defenseId);
    case 'startVerify':
      if (state.phase !== 'defend') return state;
      if (!isSelectionComplete(scenario, state)) return { ...state, defendGuard: 'missing_selection' };
      return { ...state, phase: 'verify', stepIndex: 0, isPlaying: true, defendGuard: null, runId: state.runId + 1 };
    case 'retry':
      // 再挑戦は防御配置へ戻り、選択を解除する（要件定義書 3.4 改訂）
      if (state.phase !== 'verify') return state;
      return { ...state, phase: 'defend', stepIndex: 0, isPlaying: false, selections: {}, defendGuard: null };
    default: {
      // 設計意図: 操作の種類を足したのに分岐を書き忘れた場合は型エラーにする。実行時に未知の操作が来ても状態は壊さない
      const unhandled: never = action;
      void unhandled;
      return state;
    }
  }
}
