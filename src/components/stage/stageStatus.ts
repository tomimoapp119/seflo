import {
  getPlaySequence,
  getSequencePosition,
  getStepOutcomeAt,
  type PlayerState,
} from '../../domain/scenarioPlayer.ts';
import {
  ATTACKER_SIDE_NODE_TYPES,
  isDefendableStep,
  isRecoveryStep,
  type GestureType,
  type Scenario,
  type ScenarioStep,
} from '../../schemas/scenario.ts';
import type { IconStatus } from '../icons/types.ts';

/**
 * ステージ上の各イラストの状態（status Props）を決める（純粋関数）
 *
 * 設計意図:
 * - 「何が起きたか」をイラストの表情・色・目印だけで伝える（要件定義書 6：解説を隠しても因果が分かること）。
 *   状態の意味は要件定義書 4.2（改訂）の表に従う
 * - 状態はアセットが着いた時点で切り替える。鍵が飛んでいる途中でサーバーの金庫が開くと、因果が逆に見えるため
 * - 終わったステップの結果は積み重ねる。パスワードを盗まれた社員は、その後サーバーが守られても「被害」のまま残す。
 *   積み重ねるのは、再生するステップの一覧（getPlaySequence）で表示中より前のステップ。守れたときに再生しない
 *   攻撃のステップ（脅迫文が届くなど）の結果を混ぜないため（ADR-020）
 * - 勝敗は再生ロジック（getStepOutcomeAt）の結果だけから決め、正解パーツを書き込まない（ADR-003）
 *
 * 規則（終わったステップごと）:
 * - ブロック：到着先のノードと攻撃者は protected（守られた／阻止された）、そのステップを守るスロットは protected（作動中）
 * - それ以外：攻撃者ではない両端のノードは danger（被害）。すり抜けなら、そのステップを守るはずのスロットは danger（突破）
 * - （ADR-019）「届いても被害にしない」ステップ（harmOnArrival: false）では、両端の状態を変えない。
 *   攻撃の入力が Web サイトに届いただけで、まだ何も起きていないことを表すため
 * - （ADR-020）復旧のステップ（recovery: true）では、到着先のノードを protected（元に戻った）にする。出発点は変えない。
 *   入口の機器など、それより前に被害を受けたほかのノードは被害のまま残す（戻したのはデータだけで、入られた事実は消えないため）
 * - 攻撃が始まってから止められるまで、攻撃者は danger（攻撃中）
 * - アセットは、ブロックされたら protected（無効化）。それ以外は normal のまま（被害はノードの表情で示し、
 *   着いた先のノードの目印とアセットの目印が重なって見づらくならないようにする）
 */

/**
 * 表示中のステップの進み具合
 * - idle：まだ再生していない、または防御配置フェーズ（すべて通常の状態で見せる）
 * - moving：アセットが移動中
 * - arrived：アセットが着いた（または弾き返された）
 */
export type StepProgress = 'idle' | 'moving' | 'arrived';

export interface StageStatuses {
  readonly nodes: Readonly<Record<string, IconStatus>>;
  /** スロット ID → 装着した防御パーツの状態 */
  readonly slots: Readonly<Record<string, IconStatus>>;
  /** 表示中のアセットの状態 */
  readonly asset: IconStatus;
}

/**
 * 攻撃する側のノード（攻撃者と、攻撃者が用意した偽サイト）の ID
 * 以下の規則の「攻撃者」は、この ID の集まりを指す（ADR-016）
 */
function getAttackerIds(scenario: Scenario): ReadonlySet<string> {
  return new Set(
    scenario.nodes.filter((node) => ATTACKER_SIDE_NODE_TYPES.includes(node.type)).map((node) => node.id),
  );
}

/**
 * 届いても被害にしないステップか（ADR-019）
 * 書けるのは防御で止まりうるステップではない通常のステップだけなので（スキーマが検査）、ブロック・すり抜けとは重ならない
 */
function isHarmlessArrival(step: ScenarioStep): boolean {
  return 'harmOnArrival' in step && step.harmOnArrival === false;
}

/** そのステップを守るスロット（正解の防御パーツがそのステップの blockedBy と一致するスロット） */
function getGuardingSlotIds(scenario: Scenario, step: ScenarioStep): string[] {
  if (!isDefendableStep(step)) return [];
  return scenario.defenseSlots.filter((slot) => slot.correctDefenseId === step.blockedBy).map((slot) => slot.id);
}

export function getStageStatuses(scenario: Scenario, state: PlayerState, progress: StepProgress): StageStatuses {
  const nodes: Record<string, IconStatus> = Object.fromEntries(scenario.nodes.map((node) => [node.id, 'normal']));
  const slots: Record<string, IconStatus> = Object.fromEntries(scenario.defenseSlots.map((slot) => [slot.id, 'normal']));
  if (progress === 'idle' || state.phase === 'defend') {
    return { nodes, slots, asset: 'normal' };
  }

  const attackerIds = getAttackerIds(scenario);
  const setAttackers = (status: IconStatus) => {
    for (const id of attackerIds) nodes[id] = status;
  };
  setAttackers('danger');

  const position = getSequencePosition(scenario, state);
  const completedCount = progress === 'arrived' ? position + 1 : position;
  for (const index of getPlaySequence(scenario, state).slice(0, completedCount)) {
    const step = scenario.steps[index];
    const outcome = getStepOutcomeAt(scenario, state, index);
    if (!step || !outcome) break;

    if (isRecoveryStep(step)) {
      nodes[step.to] = 'protected';
      continue;
    }
    const guardingSlotIds = getGuardingSlotIds(scenario, step);

    if (outcome === 'blocked') {
      nodes[step.to] = 'protected';
      setAttackers('protected');
      for (const id of guardingSlotIds) slots[id] = 'protected';
      continue;
    }
    if (isHarmlessArrival(step)) continue;

    for (const id of [step.from, step.to]) {
      if (!attackerIds.has(id)) nodes[id] = 'danger';
    }
    if (outcome === 'bypassed') {
      for (const id of guardingSlotIds) slots[id] = 'danger';
    }
  }

  const isBlockedNow = progress === 'arrived' && getStepOutcomeAt(scenario, state, state.stepIndex) === 'blocked';
  return { nodes, slots, asset: isBlockedNow ? 'protected' : 'normal' };
}

/**
 * アセットが着いた瞬間に1回だけ出す演出（衝撃波・弾み・揺れ）
 *
 * 設計意図:
 * - 解説文を読まなくても「どこで・何が起きたか」が分かるよう、状態が切り替わる場所に動きを付ける（要件定義書 6）
 * - 出す場所は、イラストの状態の規則（getStageStatuses）と同じ考え方で決める。正解パーツは書き込まず、
 *   再生ロジックの結果（getStepOutcomeAt）とシナリオの blockedBy・correctDefenseId だけから決める（ADR-003）
 * - 線の種類も攻撃と防御で分ける（防御＝実線の輪、被害＝破線の輪）。色だけに頼らないため（要件定義書 4.3）
 * - 演出を返すときは、輪（rings）を必ず1つ以上含める。結果パネルは輪が消えた合図を待って出すため、
 *   輪のない演出を返すと結果パネルが出なくなる
 *
 * 規則（表示中のステップ・アセットが着いた後だけ）:
 * - ブロック：そのステップを守るスロットから緑の衝撃波（実線の輪）を出し、スロットを弾ませる
 * - それ以外：到着先が攻撃者でなければ、到着先（被害を受けたノード）を揺らし、赤い警告の輪（破線）を出す。
 *   到着先が攻撃者（盗んだ情報が攻撃者へ届く）の場合は出さない。被害を受けた側はすでに前のステップで被害の状態のため
 * - すり抜け：上に加えて、突破されたスロットも揺らす。到着先が攻撃者で警告の輪が無い場合は、スロットに警告の輪を出す
 * - （ADR-019）届いても被害にしないステップでは、何も出さない（null）。輪が無いときは、着いた時点で区切りになる
 *   （MainScreen の hasSettled）ため、再生と結果パネルの進み方は変わらない
 * - （ADR-020）復旧のステップでは、到着先（元に戻ったノード）から緑の輪（実線）を出す。揺らさない（被害ではないため）。
 *   守れたときの再生の最後のステップになりうるため、結果パネルを出す合図になる輪を必ず返す
 */
export interface ImpactRingTarget {
  /** blocked：防いだ／damaged：被害を受けた／restored：元に戻った（ADR-020） */
  readonly kind: 'blocked' | 'damaged' | 'restored';
  readonly target: { readonly type: 'node' | 'slot'; readonly id: string };
}

export interface StepImpact {
  /** 揺らすノード */
  readonly shakenNodeIds: readonly string[];
  /** 弾むスロット（ブロックした） */
  readonly bouncedSlotIds: readonly string[];
  /** 揺らすスロット（すり抜けられた） */
  readonly shakenSlotIds: readonly string[];
  /** 広がって消える輪（1つ以上） */
  readonly rings: readonly ImpactRingTarget[];
}

export function getStepImpact(scenario: Scenario, state: PlayerState, progress: StepProgress): StepImpact | null {
  if (progress !== 'arrived') return null;
  const step = scenario.steps[state.stepIndex];
  const outcome = getStepOutcomeAt(scenario, state, state.stepIndex);
  if (!step || !outcome) return null;

  if (isRecoveryStep(step)) {
    return {
      shakenNodeIds: [],
      bouncedSlotIds: [],
      shakenSlotIds: [],
      rings: [{ kind: 'restored', target: { type: 'node', id: step.to } }],
    };
  }

  const guardingSlotIds = getGuardingSlotIds(scenario, step);
  if (outcome === 'blocked') {
    if (guardingSlotIds.length === 0) return null;
    return {
      shakenNodeIds: [],
      bouncedSlotIds: guardingSlotIds,
      shakenSlotIds: [],
      rings: guardingSlotIds.map((id) => ({ kind: 'blocked', target: { type: 'slot', id } })),
    };
  }

  if (isHarmlessArrival(step)) return null;

  const shakenNodeIds = getAttackerIds(scenario).has(step.to) ? [] : [step.to];
  const shakenSlotIds = outcome === 'bypassed' ? guardingSlotIds : [];
  const rings: ImpactRingTarget[] =
    shakenNodeIds.length > 0
      ? shakenNodeIds.map((id) => ({ kind: 'damaged', target: { type: 'node', id } }))
      : shakenSlotIds.map((id) => ({ kind: 'damaged', target: { type: 'slot', id } }));
  if (rings.length === 0) return null;
  return { shakenNodeIds, bouncedSlotIds: [], shakenSlotIds, rings };
}

/**
 * 表示中のステップで見せるしぐさ（偽のログイン画面への入力など：ADR-013）
 *
 * 設計意図:
 * - どのステップで見せるかはシナリオの steps[].gesture だけで決め、コードに書き込まない（ADR-003）
 * - 出発するノード（from）の横に出す。「入力した → だから盗まれた」の順に見せるため、アセットはしぐさの間だけ
 *   出発点で待つ（stageGeometry.ts の getAssetMotion）
 * - 再生前（最初の動きを見逃さないよう待っている間）と防御配置フェーズでは出さない。
 *   着いた後も、そのステップの間は出したままにする（解説文を読む間も、何を入力したかが見えるように）
 */
export interface StepGestureView {
  readonly type: GestureType;
  /** 吹き出しを出すノード（そのステップの from） */
  readonly nodeId: string;
}

export function getStepGesture(scenario: Scenario, state: PlayerState, progress: StepProgress): StepGestureView | null {
  if (progress === 'idle' || state.phase === 'defend') return null;
  const step = scenario.steps[state.stepIndex];
  if (!step?.gesture) return null;
  return { type: step.gesture, nodeId: step.from };
}
