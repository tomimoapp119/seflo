import { describe, expect, it } from 'vitest';
import { getStageStatuses } from '../../../src/components/stage/stageStatus.ts';
import {
  createInitialPlayerState,
  scenarioPlayerReducer,
  type PlayerAction,
  type PlayerState,
} from '../../../src/domain/scenarioPlayer.ts';
import type { Scenario } from '../../../src/schemas/scenario.ts';
import { multiSlotScenario, phishingScenario } from '../../fixtures/scenarioFixtures.ts';

/**
 * イラストの状態の規則のテスト（要件定義書 4.2 改訂の表・ADR-009）
 *
 * 観点: 再生前・防御配置はすべて通常 / 攻撃中は攻撃者が危険 / 到着で被害が出る（移動中はまだ出ない）/
 *       被害は積み重なる / ブロックで守られる・阻止される / すり抜けでスロットが突破される / 複数スロット
 */

const scenario = phishingScenario();

function run(target: Scenario, actions: PlayerAction[], from: PlayerState = createInitialPlayerState()): PlayerState {
  return actions.reduce((state, action) => scenarioPlayerReducer(target, state, action), from);
}

const NEXT: PlayerAction = { type: 'next' };

function verifyAt(target: Scenario, selections: Record<string, string>, stepIndex: number): PlayerState {
  const watchAll = Array.from({ length: target.steps.length - 1 }, () => NEXT);
  const selectActions = Object.entries(selections).map(
    ([slotId, defenseId]): PlayerAction => ({ type: 'selectDefense', slotId, defenseId }),
  );
  const moves = Array.from({ length: stepIndex }, () => NEXT);
  return run(target, [...watchAll, { type: 'goToDefend' }, ...selectActions, { type: 'startVerify' }, ...moves]);
}

describe('再生前・防御配置', () => {
  it('再生前はすべて通常の状態', () => {
    const statuses = getStageStatuses(scenario, createInitialPlayerState(), 'idle');
    expect(Object.values(statuses.nodes)).toEqual(['normal', 'normal', 'normal']);
    expect(statuses.slots).toEqual({ auth_gate: 'normal' });
    expect(statuses.asset).toBe('normal');
  });

  it('防御配置フェーズでは、進み具合に関わらずすべて通常の状態', () => {
    const state = run(scenario, [NEXT, NEXT, { type: 'goToDefend' }]);
    expect(getStageStatuses(scenario, state, 'arrived').nodes).toEqual({
      attacker: 'normal',
      employee: 'normal',
      server: 'normal',
    });
  });
});

describe('攻撃フェーズ', () => {
  it('移動中は攻撃者だけが「攻撃中」で、届く前の社員はまだ通常', () => {
    const statuses = getStageStatuses(scenario, createInitialPlayerState(), 'moving');
    expect(statuses.nodes).toEqual({ attacker: 'danger', employee: 'normal', server: 'normal' });
    expect(statuses.asset).toBe('normal');
  });

  it('偽メールが届くと社員が被害の状態になる（アセットは目印を付けず、ノードの目印と重ねない）', () => {
    const statuses = getStageStatuses(scenario, createInitialPlayerState(), 'arrived');
    expect(statuses.nodes.employee).toBe('danger');
    expect(statuses.asset).toBe('normal');
  });

  it('攻撃者ではない側だけが被害を受ける（社員→攻撃者の通信でも攻撃者は被害にならない）', () => {
    const state = run(scenario, [NEXT]);
    expect(getStageStatuses(scenario, state, 'arrived').nodes).toEqual({
      attacker: 'danger',
      employee: 'danger',
      server: 'normal',
    });
  });

  it('被害は積み重なり、最後にサーバーが被害を受ける', () => {
    const state = run(scenario, [NEXT, NEXT]);
    expect(getStageStatuses(scenario, state, 'moving').nodes.server).toBe('normal');
    expect(getStageStatuses(scenario, state, 'arrived').nodes).toEqual({
      attacker: 'danger',
      employee: 'danger',
      server: 'danger',
    });
  });
});

describe('検証フェーズ', () => {
  it('正解：着くとサーバーは守られ、攻撃者は阻止され、防御パーツが作動し、鍵は無効化される', () => {
    const state = verifyAt(scenario, { auth_gate: 'mfa' }, 2);
    const statuses = getStageStatuses(scenario, state, 'arrived');
    expect(statuses.nodes).toEqual({ attacker: 'protected', employee: 'danger', server: 'protected' });
    expect(statuses.slots).toEqual({ auth_gate: 'protected' });
    expect(statuses.asset).toBe('protected');
  });

  it('正解でも、当たる前（移動中）はまだ結果を出さない', () => {
    const state = verifyAt(scenario, { auth_gate: 'mfa' }, 2);
    const statuses = getStageStatuses(scenario, state, 'moving');
    expect(statuses.nodes.server).toBe('normal');
    expect(statuses.slots.auth_gate).toBe('normal');
    expect(statuses.nodes.attacker).toBe('danger');
  });

  it('誤答：着くと防御パーツは突破され、サーバーが被害を受ける', () => {
    const state = verifyAt(scenario, { auth_gate: 'password_change' }, 2);
    const statuses = getStageStatuses(scenario, state, 'arrived');
    expect(statuses.nodes).toEqual({ attacker: 'danger', employee: 'danger', server: 'danger' });
    expect(statuses.slots).toEqual({ auth_gate: 'danger' });
    expect(statuses.asset).toBe('normal');
  });

  it('防御で止まりうるステップより前では、防御パーツは通常のまま', () => {
    const state = verifyAt(scenario, { auth_gate: 'password_change' }, 1);
    expect(getStageStatuses(scenario, state, 'arrived').slots.auth_gate).toBe('normal');
  });
});

describe('複数スロット', () => {
  const multi = multiSlotScenario();

  it('最初の防御をすり抜け、次の防御で止まると、突破と作動が両方残る', () => {
    const state = verifyAt(multi, { gate1: 'backup', gate2: 'backup' }, 2);
    const statuses = getStageStatuses(multi, state, 'arrived');
    expect(statuses.slots).toEqual({ gate1: 'danger', gate2: 'protected' });
    expect(statuses.nodes.pc).toBe('danger');
    expect(statuses.nodes.server).toBe('protected');
    expect(statuses.nodes.attacker).toBe('protected');
  });
});
