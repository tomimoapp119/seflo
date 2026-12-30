import { getStepOutcomeAt, type PlayerState } from '../../domain/scenarioPlayer.ts';
import { isDefendableStep, type Scenario } from '../../schemas/scenario.ts';
import type { IconStatus } from '../icons/types.ts';

/**
 * ステージ上の各イラストの状態（status Props）を決める（純粋関数）
 *
 * 設計意図:
 * - 「何が起きたか」をイラストの表情・色・目印だけで伝える（要件定義書 6：解説を隠しても因果が分かること）。
 *   状態の意味は要件定義書 4.2（改訂）の表に従う
 * - 状態はアセットが着いた時点で切り替える。鍵が飛んでいる途中でサーバーの金庫が開くと、因果が逆に見えるため
 * - 終わったステップの結果は積み重ねる。パスワードを盗まれた社員は、その後サーバーが守られても「被害」のまま残す
 * - 勝敗は再生ロジック（getStepOutcomeAt）の結果だけから決め、正解パーツを書き込まない（ADR-003）
 *
 * 規則（終わったステップごと）:
 * - ブロック：到着先のノードと攻撃者は protected（守られた／阻止された）、そのステップを守るスロットは protected（作動中）
 * - それ以外：攻撃者ではない両端のノードは danger（被害）。すり抜けなら、そのステップを守るはずのスロットは danger（突破）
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

export function getStageStatuses(scenario: Scenario, state: PlayerState, progress: StepProgress): StageStatuses {
  const nodes: Record<string, IconStatus> = Object.fromEntries(scenario.nodes.map((node) => [node.id, 'normal']));
  const slots: Record<string, IconStatus> = Object.fromEntries(scenario.defenseSlots.map((slot) => [slot.id, 'normal']));
  if (progress === 'idle' || state.phase === 'defend') {
    return { nodes, slots, asset: 'normal' };
  }

  const attackerIds = new Set(scenario.nodes.filter((node) => node.type === 'attacker').map((node) => node.id));
  const setAttackers = (status: IconStatus) => {
    for (const id of attackerIds) nodes[id] = status;
  };
  setAttackers('danger');

  const completedCount = progress === 'arrived' ? state.stepIndex + 1 : state.stepIndex;
  for (let index = 0; index < completedCount; index += 1) {
    const step = scenario.steps[index];
    const outcome = getStepOutcomeAt(scenario, state, index);
    if (!step || !outcome) break;

    const guardingSlotIds = isDefendableStep(step)
      ? scenario.defenseSlots.filter((slot) => slot.correctDefenseId === step.blockedBy).map((slot) => slot.id)
      : [];

    if (outcome === 'blocked') {
      nodes[step.to] = 'protected';
      setAttackers('protected');
      for (const id of guardingSlotIds) slots[id] = 'protected';
      continue;
    }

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
