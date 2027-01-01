import { describe, expect, it } from 'vitest';
import { getStageStatuses, getStepGesture, getStepImpact } from '../../../src/components/stage/stageStatus.ts';
import {
  createInitialPlayerState,
  scenarioPlayerReducer,
  type PlayerAction,
  type PlayerState,
} from '../../../src/domain/scenarioPlayer.ts';
import { loadBundledScenarios } from '../../../src/data/loadScenarios.ts';
import type { Scenario } from '../../../src/schemas/scenario.ts';
import {
  createPhishingInputWith,
  multiSlotScenario,
  phishingScenario,
  recoveryScenario,
  toScenario,
} from '../../fixtures/scenarioFixtures.ts';

/**
 * イラストの状態の規則のテスト（要件定義書 4.2 改訂の表・ADR-009）
 *
 * 観点: 再生前・防御配置はすべて通常 / 攻撃中は攻撃者が危険 / 到着で被害が出る（移動中はまだ出ない）/
 *       被害は積み重なる / ブロックで守られる・阻止される / すり抜けでスロットが突破される / 複数スロット /
 *       着いた瞬間の演出（ADR-010：出す場所・輪が必ず1つ以上あること）/ 持ち出しのステップ /
 *       ステップの初めのしぐさ（ADR-013：出すステップ・出さない場面）/
 *       攻撃する側のノード（偽サイト：攻撃者と同じ規則。ADR-016）/
 *       復旧のステップ（ADR-020：届いた先が元に戻る・緑の輪・守れたときに再生しない攻撃のステップを混ぜない）
 */

const scenario = phishingScenario();

function run(target: Scenario, actions: PlayerAction[], from: PlayerState = createInitialPlayerState()): PlayerState {
  return actions.reduce((state, action) => scenarioPlayerReducer(target, state, action), from);
}

const NEXT: PlayerAction = { type: 'next' };
/** 先頭から最後のステップ（情報の持ち出し）まで「進む」を押す操作 */
const NEXT_TO_END: PlayerAction[] = Array.from({ length: scenario.steps.length - 1 }, () => NEXT);
const LAST_INDEX = scenario.steps.length - 1;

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
    const state = run(scenario, [...NEXT_TO_END, { type: 'goToDefend' }]);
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

  it('被害は積み重なり、盗んだパスワードでサーバーが被害を受ける', () => {
    const state = run(scenario, [NEXT, NEXT]);
    expect(getStageStatuses(scenario, state, 'moving').nodes.server).toBe('normal');
    expect(getStageStatuses(scenario, state, 'arrived').nodes).toEqual({
      attacker: 'danger',
      employee: 'danger',
      server: 'danger',
    });
  });

  it('情報の持ち出し（サーバー→攻撃者）でも、被害はそのまま残り、攻撃者は被害にならない', () => {
    const state = run(scenario, NEXT_TO_END);
    for (const progress of ['moving', 'arrived'] as const) {
      expect(getStageStatuses(scenario, state, progress).nodes).toEqual({
        attacker: 'danger',
        employee: 'danger',
        server: 'danger',
      });
    }
    expect(getStageStatuses(scenario, state, 'arrived').asset).toBe('normal');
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

  it('誤答：持ち出しのステップでも、防御パーツは突破されたまま残る', () => {
    const state = verifyAt(scenario, { auth_gate: 'password_change' }, LAST_INDEX);
    const statuses = getStageStatuses(scenario, state, 'arrived');
    expect(statuses.nodes).toEqual({ attacker: 'danger', employee: 'danger', server: 'danger' });
    expect(statuses.slots).toEqual({ auth_gate: 'danger' });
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

describe('着いた瞬間の演出（getStepImpact）', () => {
  it('着く前（再生前・移動中）と防御配置フェーズでは出さない', () => {
    expect(getStepImpact(scenario, createInitialPlayerState(), 'idle')).toBeNull();
    expect(getStepImpact(scenario, createInitialPlayerState(), 'moving')).toBeNull();
    expect(getStepImpact(scenario, run(scenario, [...NEXT_TO_END, { type: 'goToDefend' }]), 'arrived')).toBeNull();
  });

  it('偽メールが届くと、社員のPCが揺れて赤い警告の輪が出る', () => {
    expect(getStepImpact(scenario, createInitialPlayerState(), 'arrived')).toEqual({
      shakenNodeIds: ['employee'],
      bouncedSlotIds: [],
      shakenSlotIds: [],
      rings: [{ kind: 'damaged', target: { type: 'node', id: 'employee' } }],
    });
  });

  it('盗んだパスワードが攻撃者へ届くステップでは出さない（社員はすでに被害の状態）', () => {
    expect(getStepImpact(scenario, run(scenario, [NEXT]), 'arrived')).toBeNull();
  });

  it('持ち出した情報が攻撃者へ届くステップでは出さない（サーバーはすでに被害の状態）', () => {
    expect(getStepImpact(scenario, run(scenario, NEXT_TO_END), 'arrived')).toBeNull();
    expect(getStepImpact(scenario, verifyAt(scenario, { auth_gate: 'password_change' }, LAST_INDEX), 'arrived')).toBeNull();
  });

  it('攻撃フェーズでサーバーに侵入されると、サーバーが揺れる', () => {
    const impact = getStepImpact(scenario, run(scenario, [NEXT, NEXT]), 'arrived');
    expect(impact?.shakenNodeIds).toEqual(['server']);
    expect(impact?.shakenSlotIds).toEqual([]);
  });

  it('正解：スロットから緑の衝撃波が出て、スロットが弾む（ノードは揺らさない）', () => {
    expect(getStepImpact(scenario, verifyAt(scenario, { auth_gate: 'mfa' }, 2), 'arrived')).toEqual({
      shakenNodeIds: [],
      bouncedSlotIds: ['auth_gate'],
      shakenSlotIds: [],
      rings: [{ kind: 'blocked', target: { type: 'slot', id: 'auth_gate' } }],
    });
  });

  it('誤答：突破されたスロットと、侵入されたサーバーが揺れる', () => {
    expect(getStepImpact(scenario, verifyAt(scenario, { auth_gate: 'password_change' }, 2), 'arrived')).toEqual({
      shakenNodeIds: ['server'],
      bouncedSlotIds: [],
      shakenSlotIds: ['auth_gate'],
      rings: [{ kind: 'damaged', target: { type: 'node', id: 'server' } }],
    });
  });

  it('すり抜けた先が攻撃者の場合は、スロットに警告の輪を出す（輪が無いと結果パネルが出なくなるため）', () => {
    const toAttacker = toScenario(
      createPhishingInputWith((draft) => {
        draft.steps[2].from = 'employee';
        draft.steps[2].to = 'attacker';
        draft.defenseSlots[0].targetNode = 'attacker';
      }),
    );
    const impact = getStepImpact(toAttacker, verifyAt(toAttacker, { auth_gate: 'password_change' }, 2), 'arrived');
    expect(impact?.shakenNodeIds).toEqual([]);
    expect(impact?.rings).toEqual([{ kind: 'damaged', target: { type: 'slot', id: 'auth_gate' } }]);
  });

  it('複数スロット：すり抜けたステップでは、そのステップを守るスロットだけが揺れる', () => {
    const multi = multiSlotScenario();
    const impact = getStepImpact(multi, verifyAt(multi, { gate1: 'backup', gate2: 'backup' }, 1), 'arrived');
    expect(impact?.shakenSlotIds).toEqual(['gate1']);
    expect(impact?.shakenNodeIds).toEqual(['pc']);
  });

  it('演出を返すときは、必ず輪を1つ以上含める', () => {
    const states = [
      createInitialPlayerState(),
      run(scenario, [NEXT]),
      run(scenario, [NEXT, NEXT]),
      run(scenario, NEXT_TO_END),
      verifyAt(scenario, { auth_gate: 'mfa' }, 2),
      verifyAt(scenario, { auth_gate: 'password_change' }, 2),
      verifyAt(scenario, { auth_gate: 'password_change' }, LAST_INDEX),
    ];
    for (const state of states) {
      const impact = getStepImpact(scenario, state, 'arrived');
      if (impact) expect(impact.rings.length).toBeGreaterThan(0);
    }
  });
});

describe('攻撃する側のノード（偽サイト：ADR-016）', () => {
  /** 同梱シナリオに偽サイトを足し、パスワードの届く先を攻撃者から偽サイトへ変えたもの */
  const withFakeSite = toScenario(
    createPhishingInputWith((draft) => {
      draft.nodes.push({ id: 'fake', type: 'fake_site', label: '偽サイト', x: 50, y: 20, tooltip: '本物そっくりの偽のログイン画面。' });
      draft.steps[1].to = 'fake';
    }),
  );

  it('攻撃が始まると、偽サイトも攻撃者と同じく「攻撃中」になる（まだ関わっていないステップでも）', () => {
    const state = run(withFakeSite, [{ type: 'play' }]);
    const statuses = getStageStatuses(withFakeSite, state, 'moving');
    expect(statuses.nodes.fake).toBe('danger');
    expect(statuses.nodes.attacker).toBe('danger');
    expect(statuses.nodes.server).toBe('normal');
  });

  it('偽サイトに届いても、被害の演出（揺れ・赤い輪）を出さない', () => {
    const state = run(withFakeSite, [NEXT]);
    expect(withFakeSite.steps[state.stepIndex]?.to).toBe('fake');
    expect(getStepImpact(withFakeSite, state, 'arrived')).toBeNull();
    // 送った側の社員は被害のまま
    expect(getStageStatuses(withFakeSite, state, 'arrived').nodes.employee).toBe('danger');
  });

  it('正解で止めると、偽サイトも攻撃者と同じく「阻止された」になる', () => {
    const state = verifyAt(withFakeSite, { auth_gate: 'mfa' }, 2);
    const statuses = getStageStatuses(withFakeSite, state, 'arrived');
    expect(statuses.nodes.fake).toBe('protected');
    expect(statuses.nodes.attacker).toBe('protected');
    expect(statuses.nodes.server).toBe('protected');
  });
});

describe('防御スロットが攻撃する側のノードの手前にあるとき（偽の Wi-Fi：ADR-018）', () => {
  /**
   * 同梱の4つ目のシナリオ。勝敗を決めるステップ1は「社員のPC → 偽の Wi-Fi」で、届く先が攻撃する側のノード。
   * 規則（ブロックされたら届いた先を protected にする）と、攻撃する側の規則（阻止された）が同じ見た目になることを確かめる
   */
  const fakeWifi = (() => {
    const found = loadBundledScenarios().scenarios.find((item) => item.id === 'fake-wifi-tls');
    if (!found) throw new Error('同梱のシナリオ fake-wifi-tls がありません');
    return found;
  })();

  it('正解で止めると、偽の Wi-Fi と攻撃者は「阻止された」、送った側の社員のPCと業務システムは通常のまま', () => {
    const state = verifyAt(fakeWifi, { eavesdrop_gate: 'tls_encryption' }, 0);
    const statuses = getStageStatuses(fakeWifi, state, 'arrived');
    expect(statuses.nodes).toEqual({
      employee: 'normal',
      attacker: 'protected',
      fake_wifi: 'protected',
      business_system: 'normal',
    });
    expect(statuses.slots).toEqual({ eavesdrop_gate: 'protected' });
    expect(getStepImpact(fakeWifi, state, 'arrived')?.rings).toEqual([
      { kind: 'blocked', target: { type: 'slot', id: 'eavesdrop_gate' } },
    ]);
  });

  it('誤答ですり抜けると、送った側の社員のPCは被害になり、偽の Wi-Fi には被害の演出を出さない', () => {
    const state = verifyAt(fakeWifi, { eavesdrop_gate: 'wifi_key' }, 0);
    const statuses = getStageStatuses(fakeWifi, state, 'arrived');
    expect(statuses.nodes.employee).toBe('danger');
    expect(statuses.nodes.fake_wifi).toBe('danger');
    expect(statuses.slots).toEqual({ eavesdrop_gate: 'danger' });
    // 揺れと赤い輪は、突破されたスロットにだけ出す（偽の Wi-Fi は攻撃する側なので揺らさない）
    const impact = getStepImpact(fakeWifi, state, 'arrived');
    expect(impact?.shakenNodeIds).toEqual([]);
    expect(impact?.shakenSlotIds).toEqual(['eavesdrop_gate']);
    expect(impact?.rings).toEqual([{ kind: 'damaged', target: { type: 'slot', id: 'eavesdrop_gate' } }]);
  });
});

describe('届いても被害にしないステップ（harmOnArrival: false：ADR-019）', () => {
  /**
   * 同梱の5つ目のシナリオ。ステップ1「攻撃者 → 通販サイト」は、攻撃の入力が届いただけで、まだ何も起きていない。
   * 勝敗を決めるのはステップ2「通販サイト → データベース」。正解で止めても、通販サイトが赤いまま残らないことを確かめる
   */
  const sqlInjection = (() => {
    const found = loadBundledScenarios().scenarios.find((item) => item.id === 'sql-injection-placeholder');
    if (!found) throw new Error('同梱のシナリオ sql-injection-placeholder がありません');
    return found;
  })();

  it('届いた瞬間は、通販サイトを被害にせず、揺れと警告の輪も出さない（攻撃者は攻撃中）', () => {
    const state = createInitialPlayerState();
    const statuses = getStageStatuses(sqlInjection, state, 'arrived');
    expect(statuses.nodes).toEqual({ web_site: 'normal', attacker: 'danger', database: 'normal' });
    expect(getStepImpact(sqlInjection, state, 'arrived')).toBeNull();
  });

  it('正解で止めると、データベースと攻撃者は守られた・阻止された、通販サイトは通常のまま', () => {
    const state = verifyAt(sqlInjection, { query_gate: 'placeholder' }, 1);
    const statuses = getStageStatuses(sqlInjection, state, 'arrived');
    expect(statuses.nodes).toEqual({ web_site: 'normal', attacker: 'protected', database: 'protected' });
    expect(statuses.slots).toEqual({ query_gate: 'protected' });
    expect(getStepImpact(sqlInjection, state, 'arrived')?.rings).toEqual([
      { kind: 'blocked', target: { type: 'slot', id: 'query_gate' } },
    ]);
  });

  it('誤答ですり抜けると、次のステップで通販サイトもデータベースも被害になる（被害が隠れない）', () => {
    const state = verifyAt(sqlInjection, { query_gate: 'firewall' }, 1);
    const statuses = getStageStatuses(sqlInjection, state, 'arrived');
    expect(statuses.nodes).toEqual({ web_site: 'danger', attacker: 'danger', database: 'danger' });
    expect(statuses.slots).toEqual({ query_gate: 'danger' });
    const impact = getStepImpact(sqlInjection, state, 'arrived');
    expect(impact?.shakenNodeIds).toEqual(['database']);
    expect(impact?.shakenSlotIds).toEqual(['query_gate']);
  });

  it('どのステップで被害にしないかはデータ（steps[].harmOnArrival）だけで決まる', () => {
    const harmless = toScenario(
      createPhishingInputWith((draft) => {
        draft.steps[0].harmOnArrival = false;
      }),
    );
    const afterFirst = createInitialPlayerState();
    expect(getStageStatuses(harmless, afterFirst, 'arrived').nodes.employee).toBe('normal');
    expect(getStepImpact(harmless, afterFirst, 'arrived')).toBeNull();
    // 印の無いステップ2（社員のPC → 攻撃者）では、今までどおり社員のPCが被害になる
    expect(getStageStatuses(harmless, run(harmless, [NEXT]), 'arrived').nodes.employee).toBe('danger');
    // 印の無い元のシナリオでは、ステップ1で社員のPCが被害になる
    expect(getStageStatuses(scenario, afterFirst, 'arrived').nodes.employee).toBe('danger');
  });
});

describe('復旧のステップ（recovery：ADR-020）', () => {
  /**
   * 同梱の6つ目のシナリオ（ランサムウェア）
   * 攻撃の流れ：1 攻撃者 → VPN機器 / 2 ファイルサーバー → 攻撃者（持ち出し。届いても被害にしない）/
   * 3 攻撃者 → ファイルサーバー（暗号化）/ 4 ファイルサーバー → バックアップ（勝敗を決める）/ 5 攻撃者 → ファイルサーバー（脅迫文）
   * 守れたとき：1〜4 と 6（バックアップ → ファイルサーバー：元に戻す）
   */
  const ransomware = (() => {
    const found = loadBundledScenarios().scenarios.find((item) => item.id === 'ransomware-offline-backup');
    if (!found) throw new Error('同梱のシナリオ ransomware-offline-backup がありません');
    return found;
  })();
  const OFFLINE = { backup_gate: 'offline_backup' };

  it('攻撃フェーズ：持ち出し（2つ目）ではファイルサーバーの見た目を変えず、暗号化（3つ目）で被害になる', () => {
    expect(getStageStatuses(ransomware, createInitialPlayerState(), 'arrived').nodes).toEqual({
      attacker: 'danger',
      file_server: 'normal',
      vpn: 'danger',
      backup: 'normal',
    });
    const exfiltrated = run(ransomware, [NEXT]);
    expect(getStageStatuses(ransomware, exfiltrated, 'arrived').nodes.file_server).toBe('normal');
    expect(getStepImpact(ransomware, exfiltrated, 'arrived')).toBeNull();
    const encrypted = run(ransomware, [NEXT, NEXT]);
    expect(getStageStatuses(ransomware, encrypted, 'arrived').nodes.file_server).toBe('danger');
    expect(getStepImpact(ransomware, encrypted, 'arrived')?.rings).toEqual([
      { kind: 'damaged', target: { type: 'node', id: 'file_server' } },
    ]);
  });

  it('守れたとき：止めた場面ではファイルサーバーは被害のまま、元に戻した後は守られた。VPN機器は被害のまま残る', () => {
    const blocked = verifyAt(ransomware, OFFLINE, 3);
    expect(getStageStatuses(ransomware, blocked, 'arrived')).toEqual({
      nodes: { attacker: 'protected', file_server: 'danger', vpn: 'danger', backup: 'protected' },
      slots: { backup_gate: 'protected' },
      asset: 'protected',
    });
    const restored = verifyAt(ransomware, OFFLINE, 4);
    expect(restored.stepIndex).toBe(5);
    // 着くまでは、まだ戻っていない
    expect(getStageStatuses(ransomware, restored, 'moving').nodes.file_server).toBe('danger');
    expect(getStageStatuses(ransomware, restored, 'arrived')).toEqual({
      nodes: { attacker: 'protected', file_server: 'protected', vpn: 'danger', backup: 'protected' },
      slots: { backup_gate: 'protected' },
      asset: 'normal',
    });
  });

  it('元に戻した瞬間は、届いた先から緑の輪（元に戻った）を出し、何も揺らさない', () => {
    expect(getStepImpact(ransomware, verifyAt(ransomware, OFFLINE, 4), 'arrived')).toEqual({
      shakenNodeIds: [],
      bouncedSlotIds: [],
      shakenSlotIds: [],
      rings: [{ kind: 'restored', target: { type: 'node', id: 'file_server' } }],
    });
    expect(getStepImpact(ransomware, verifyAt(ransomware, OFFLINE, 4), 'moving')).toBeNull();
  });

  it('防げなかったとき：復旧のステップは再生せず、脅迫文（5つ目）までで、ファイルサーバーもバックアップも被害のまま', () => {
    const end = verifyAt(ransomware, { backup_gate: 'daily_backup' }, 4);
    expect(end.stepIndex).toBe(4);
    expect(getStageStatuses(ransomware, end, 'arrived')).toEqual({
      nodes: { attacker: 'danger', file_server: 'danger', vpn: 'danger', backup: 'danger' },
      slots: { backup_gate: 'danger' },
      asset: 'normal',
    });
  });

  it('どのステップで元に戻すかはデータ（steps[].recovery）だけで決まる（ほかのシナリオでも同じ規則）', () => {
    // フィッシングのシナリオに「サーバー → 社員のPC」で元に戻すステップを足したもの。社員のPCは2つ目で被害になっている
    const recovery = recoveryScenario();
    const restored = verifyAt(recovery, { auth_gate: 'mfa' }, 3);
    expect(restored.stepIndex).toBe(4);
    expect(getStageStatuses(recovery, restored, 'arrived').nodes).toEqual({
      attacker: 'protected',
      employee: 'protected',
      server: 'protected',
    });
    expect(getStepImpact(recovery, restored, 'arrived')?.rings).toEqual([
      { kind: 'restored', target: { type: 'node', id: 'employee' } },
    ]);
  });
});

describe('ステップの初めのしぐさ（getStepGesture）', () => {
  it('gesture のあるステップ（偽のログイン画面への入力）では、出発するノード（社員のPC）に出す', () => {
    const state = run(scenario, [NEXT]);
    for (const progress of ['moving', 'arrived'] as const) {
      expect(getStepGesture(scenario, state, progress)).toEqual({ type: 'enter_credentials', nodeId: 'employee' });
    }
  });

  it('検証フェーズでも、同じステップで出す（正解・誤答で変えない）', () => {
    for (const defense of ['mfa', 'password_change']) {
      expect(getStepGesture(scenario, verifyAt(scenario, { auth_gate: defense }, 1), 'moving')).toEqual({
        type: 'enter_credentials',
        nodeId: 'employee',
      });
    }
  });

  it('gesture の無いステップ・再生前・防御配置フェーズでは出さない', () => {
    expect(getStepGesture(scenario, createInitialPlayerState(), 'arrived')).toBeNull();
    expect(getStepGesture(scenario, run(scenario, [NEXT, NEXT]), 'moving')).toBeNull();
    expect(getStepGesture(scenario, run(scenario, NEXT_TO_END), 'moving')).toBeNull();
    expect(getStepGesture(scenario, run(scenario, [NEXT]), 'idle')).toBeNull();
    const defend = run(scenario, [...NEXT_TO_END, { type: 'goToDefend' }]);
    expect(defend.phase).toBe('defend');
    expect(getStepGesture(scenario, defend, 'arrived')).toBeNull();
  });

  it('どのステップで出すかはデータ（steps[].gesture）だけで決まる', () => {
    const moved = toScenario(
      createPhishingInputWith((draft) => {
        delete draft.steps[1].gesture;
        draft.steps[0].gesture = 'enter_credentials';
      }),
    );
    expect(getStepGesture(moved, createInitialPlayerState(), 'moving')).toEqual({
      type: 'enter_credentials',
      nodeId: 'attacker',
    });
    expect(getStepGesture(moved, run(moved, [NEXT]), 'moving')).toBeNull();
  });
});
