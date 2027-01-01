import { describe, expect, it } from 'vitest';
import {
  BASE_STEP_DURATION_MS,
  canEnterPhase,
  canGoNext,
  canGoPrev,
  createInitialPlayerState,
  getCaption,
  getDecisiveStepIndex,
  getDefenseExplanations,
  getFailureDetails,
  getLastPlayableIndex,
  getPlaySequence,
  getSequencePosition,
  getStepCounter,
  getStepDurationMs,
  getStepOutcome,
  getStepOutcomeAt,
  getVerifyResult,
  isSelectionCorrect,
  scenarioPlayerReducer,
  type PlaybackSpeed,
  type PlayerAction,
  type PlayerState,
} from '../../src/domain/scenarioPlayer.ts';
import { loadBundledScenarios } from '../../src/data/loadScenarios.ts';
import { isRecoveryStep, type Scenario } from '../../src/schemas/scenario.ts';
import {
  createMultiSlotInput,
  createPhishingInputWith,
  multiSlotScenario,
  phishingScenario,
  recoveryScenario,
  toScenario,
} from '../fixtures/scenarioFixtures.ts';

/**
 * ステップ再生 reducer のテスト（要件定義書 3.4 の確定値に対応）
 *
 * 観点: 再生/一時停止 / 自動再生の停止位置 / 境界値 / 割り込み / フェーズ移動の条件 /
 *       防御選択と未配置ガード / 正解・誤答の判定と解説文 / 複数スロット / 防げた理由の説明を出す条件 /
 *       防げなかった理由の詳しい説明を出す条件 /
 *       再生するステップの一覧（復旧のステップ：ADR-020。復旧のステップが無いシナリオでは今までと同じ）
 */

const scenario = phishingScenario();

/** 操作を順に適用した結果の状態 */
function run(target: Scenario, actions: PlayerAction[], from: PlayerState = createInitialPlayerState()): PlayerState {
  return actions.reduce((state, action) => scenarioPlayerReducer(target, state, action), from);
}

const NEXT: PlayerAction = { type: 'next' };
const TICK: PlayerAction = { type: 'tick' };
const select = (slotId: string, defenseId: string): PlayerAction => ({ type: 'selectDefense', slotId, defenseId });

/** 同梱シナリオの最後のステップ（情報の持ち出し。防げなかったときは、ここまで攻撃が進む） */
const LAST_INDEX = scenario.steps.length - 1;
/** 勝敗を決めるステップ（盗んだパスワードでのログイン。MFA で止まりうる） */
const DECISIVE_INDEX = 2;
/** 先頭から最後のステップまで「進む」を押す／自動再生で進める操作 */
const NEXT_TO_END: PlayerAction[] = Array.from({ length: LAST_INDEX }, () => NEXT);
const TICKS_TO_END: PlayerAction[] = Array.from({ length: LAST_INDEX }, () => TICK);

/** 攻撃フェーズを最後まで見て、防御配置フェーズへ進んだ状態 */
function atDefend(target: Scenario = scenario): PlayerState {
  const watchAll = Array.from({ length: target.steps.length - 1 }, () => NEXT);
  return run(target, [...watchAll, { type: 'goToDefend' }]);
}

/** 指定の防御を装着して検証フェーズへ進んだ状態 */
function atVerify(selections: Record<string, string>, target: Scenario = scenario): PlayerState {
  const selectActions = Object.entries(selections).map(([slotId, defenseId]) => select(slotId, defenseId));
  return run(target, [...selectActions, { type: 'startVerify' }], atDefend(target));
}

describe('初期状態', () => {
  it('攻撃フェーズの先頭ステップで停止している', () => {
    const state = createInitialPlayerState();
    expect(state).toMatchObject({ phase: 'attack', stepIndex: 0, isPlaying: false, speed: 1, hasWatchedAttack: false });
    expect(state.selections).toEqual({});
  });

  it('先頭ステップでは「戻る」が非活性、「進む」は活性', () => {
    const state = createInitialPlayerState();
    expect(canGoPrev(state)).toBe(false);
    expect(canGoNext(scenario, state)).toBe(true);
  });
});

describe('再生・一時停止', () => {
  it('play で再生し、pause で止まる', () => {
    const playing = run(scenario, [{ type: 'play' }]);
    expect(playing.isPlaying).toBe(true);
    expect(run(scenario, [{ type: 'pause' }], playing).isPlaying).toBe(false);
  });

  it('togglePlay で再生と停止が切り替わる', () => {
    const once = run(scenario, [{ type: 'togglePlay' }]);
    expect(once.isPlaying).toBe(true);
    expect(run(scenario, [{ type: 'togglePlay' }], once).isPlaying).toBe(false);
  });

  it('停止中の pause は同じ状態を返す（無駄な再描画をしない）', () => {
    const state = createInitialPlayerState();
    expect(scenarioPlayerReducer(scenario, state, { type: 'pause' })).toBe(state);
  });

  it('停止中の tick は何もしない', () => {
    const state = createInitialPlayerState();
    expect(scenarioPlayerReducer(scenario, state, TICK)).toBe(state);
  });

  it('tick で1ステップずつ進み、最終ステップで自動的に止まる', () => {
    const first = run(scenario, [{ type: 'play' }, TICK]);
    expect(first).toMatchObject({ stepIndex: 1, isPlaying: true });
    const beforeLast = run(scenario, TICKS_TO_END.slice(2), first);
    expect(beforeLast).toMatchObject({ stepIndex: LAST_INDEX - 1, isPlaying: true });
    const last = run(scenario, [TICK], beforeLast);
    expect(last).toMatchObject({ stepIndex: LAST_INDEX, isPlaying: false });
  });

  it('最終ステップで play を押すと先頭から再生し直し、runId が増える', () => {
    const atEnd = run(scenario, NEXT_TO_END);
    const replay = run(scenario, [{ type: 'play' }], atEnd);
    expect(replay).toMatchObject({ stepIndex: 0, isPlaying: true, runId: atEnd.runId + 1 });
  });

  it('reset は先頭から再生し直す（リセット＝最初から再生）', () => {
    const middle = run(scenario, [NEXT]);
    const reset = run(scenario, [{ type: 'reset' }], middle);
    expect(reset).toMatchObject({ stepIndex: 0, isPlaying: true, runId: middle.runId + 1 });
  });
});

describe('ステップ移動の境界値と割り込み', () => {
  it('先頭で prev を押しても先頭のまま', () => {
    const state = createInitialPlayerState();
    expect(scenarioPlayerReducer(scenario, state, { type: 'prev' })).toBe(state);
  });

  it('最終ステップで next を押しても最終ステップのまま（「進む」は非活性）', () => {
    const atEnd = run(scenario, NEXT_TO_END);
    expect(atEnd.stepIndex).toBe(LAST_INDEX);
    expect(canGoNext(scenario, atEnd)).toBe(false);
    expect(canGoPrev(atEnd)).toBe(true);
    expect(run(scenario, [NEXT], atEnd)).toBe(atEnd);
  });

  it('自動再生中に next を押すと一時停止して1つ進む', () => {
    const state = run(scenario, [{ type: 'play' }, NEXT]);
    expect(state).toMatchObject({ stepIndex: 1, isPlaying: false });
  });

  it('自動再生中に prev を押すと一時停止して1つ戻る', () => {
    const state = run(scenario, [{ type: 'play' }, TICK, { type: 'prev' }]);
    expect(state).toMatchObject({ stepIndex: 0, isPlaying: false });
  });

  it('自動再生中に先頭で prev を押すと、位置は変えずに一時停止する', () => {
    const state = run(scenario, [{ type: 'play' }, { type: 'prev' }]);
    expect(state).toMatchObject({ stepIndex: 0, isPlaying: false });
  });

  it('割り込みで止めた後の tick では進まない（タイマーの取り残し対策）', () => {
    const paused = run(scenario, [{ type: 'play' }, NEXT]);
    expect(run(scenario, [TICK], paused)).toBe(paused);
  });
});

describe('再生速度', () => {
  it.each([
    [0.5, 4800],
    [1, 2400],
    [1.5, 1600],
  ] as const)('%sx の1ステップは %i ミリ秒', (speed, expected) => {
    expect(getStepDurationMs(speed)).toBe(expected);
  });

  it('基準時間は2.4秒（Step 4 の演出調整で決めた値：ADR-010）', () => {
    expect(BASE_STEP_DURATION_MS).toBe(2400);
  });

  it('速度を変えても再生状態と位置は変わらない', () => {
    const playing = run(scenario, [{ type: 'play' }, TICK]);
    const changed = run(scenario, [{ type: 'setSpeed', speed: 1.5 }], playing);
    expect(changed).toMatchObject({ speed: 1.5, isPlaying: true, stepIndex: 1 });
  });

  it('対応していない速度は無視する', () => {
    const state = createInitialPlayerState();
    const invalid = { type: 'setSpeed', speed: 2 as PlaybackSpeed } as const;
    expect(scenarioPlayerReducer(scenario, state, invalid)).toBe(state);
  });
});

describe('フェーズ移動', () => {
  it('攻撃を最後まで見るまでは防御配置へ進めない', () => {
    const state = run(scenario, [NEXT]);
    expect(state.hasWatchedAttack).toBe(false);
    expect(run(scenario, [{ type: 'goToDefend' }], state)).toBe(state);
  });

  it('手動で最終ステップに着くと「攻撃を見た」になる', () => {
    // 勝敗を決めるステップで止めても、持ち出しのステップを見るまでは「見た」にしない
    expect(run(scenario, NEXT_TO_END.slice(1)).hasWatchedAttack).toBe(false);
    expect(run(scenario, NEXT_TO_END).hasWatchedAttack).toBe(true);
  });

  it('自動再生で最終ステップに着いても「攻撃を見た」になる', () => {
    expect(run(scenario, [{ type: 'play' }, ...TICKS_TO_END]).hasWatchedAttack).toBe(true);
  });

  it('防御配置へ移ると再生が止まる', () => {
    const watched = run(scenario, [...NEXT_TO_END, { type: 'play' }]);
    expect(watched.isPlaying).toBe(true);
    expect(run(scenario, [{ type: 'goToDefend' }], watched)).toMatchObject({ phase: 'defend', isPlaying: false });
  });

  it('攻撃フェーズから直接検証へは進めない', () => {
    const watched = run(scenario, NEXT_TO_END);
    expect(run(scenario, [{ type: 'startVerify' }], watched)).toBe(watched);
  });

  it('攻撃フェーズで goToAttack を押すと、位置は変えずに再生だけ止める', () => {
    const playing = run(scenario, [{ type: 'play' }, TICK]);
    expect(run(scenario, [{ type: 'goToAttack' }], playing)).toMatchObject({
      phase: 'attack',
      stepIndex: 1,
      isPlaying: false,
    });
  });

  it('検証中に goToAttack で攻撃フェーズの先頭へ戻り、再生が止まる（選択は残す）', () => {
    const verifying = atVerify({ auth_gate: 'mfa' });
    expect(verifying.isPlaying).toBe(true);
    const back = run(scenario, [{ type: 'goToAttack' }], verifying);
    expect(back).toMatchObject({ phase: 'attack', stepIndex: 0, isPlaying: false });
    expect(back.selections).toEqual({ auth_gate: 'mfa' });
  });

  it('防御配置フェーズでは再生・ステップ移動の操作を受け付けない', () => {
    const defend = atDefend();
    for (const action of [{ type: 'play' }, NEXT, { type: 'prev' }, { type: 'reset' }] as PlayerAction[]) {
      expect(scenarioPlayerReducer(scenario, defend, action)).toBe(defend);
    }
    expect(canGoPrev(defend)).toBe(false);
    expect(canGoNext(scenario, defend)).toBe(false);
  });
});

describe('防御の選択と未配置ガード', () => {
  it('防御配置フェーズで防御パーツを選べる', () => {
    expect(run(scenario, [select('auth_gate', 'mfa')], atDefend()).selections).toEqual({ auth_gate: 'mfa' });
  });

  it('選び直すと上書きされる', () => {
    const state = run(scenario, [select('auth_gate', 'mfa'), select('auth_gate', 'password_change')], atDefend());
    expect(state.selections).toEqual({ auth_gate: 'password_change' });
  });

  it('存在しないスロット・防御パーツは無視する', () => {
    const defend = atDefend();
    expect(run(scenario, [select('unknown_gate', 'mfa')], defend)).toBe(defend);
    expect(run(scenario, [select('auth_gate', 'vpn')], defend)).toBe(defend);
  });

  it('防御配置フェーズ以外では選べない', () => {
    const state = createInitialPlayerState();
    expect(run(scenario, [select('auth_gate', 'mfa')], state)).toBe(state);
  });

  it('未選択のまま検証しようとするとガードが出て、防御配置フェーズに留まる', () => {
    const state = run(scenario, [{ type: 'startVerify' }], atDefend());
    expect(state).toMatchObject({ phase: 'defend', defendGuard: 'missing_selection' });
  });

  it('ガードが出た後に防御パーツを選ぶとガードが消える', () => {
    const state = run(scenario, [{ type: 'startVerify' }, select('auth_gate', 'mfa')], atDefend());
    expect(state.defendGuard).toBeNull();
  });

  it('選択して検証を始めると、検証フェーズの先頭から自動再生する', () => {
    expect(atVerify({ auth_gate: 'mfa' })).toMatchObject({
      phase: 'verify',
      stepIndex: 0,
      isPlaying: true,
      defendGuard: null,
    });
  });
});

describe('検証：正解（MFA）', () => {
  const verifying = atVerify({ auth_gate: 'mfa' });

  it('正解の判定になる', () => {
    expect(isSelectionCorrect(scenario, verifying)).toBe(true);
  });

  it('防御で止まるステップで自動再生が終わり、結果は「防いだ」（持ち出しのステップは再生しない）', () => {
    const end = run(scenario, [TICK, TICK], verifying);
    expect(end).toMatchObject({ stepIndex: DECISIVE_INDEX, isPlaying: false });
    expect(getLastPlayableIndex(scenario, end)).toBe(DECISIVE_INDEX);
    expect(canGoNext(scenario, end)).toBe(false);
    expect(getStepOutcome(scenario, end)).toBe('blocked');
    expect(getCaption(scenario, end)).toBe('パスワードは合致しても、手元のスマホ承認（MFA）がなくブロック！');
    const result = getVerifyResult(scenario, end);
    expect(result?.outcome).toBe('protected');
    expect(result?.selectedOptions.map((option) => option.id)).toEqual(['mfa']);
  });

  it('再生の途中では結果を返さない', () => {
    expect(getVerifyResult(scenario, run(scenario, [TICK], verifying))).toBeNull();
  });
});

describe('検証：誤答（定期的なパスワード変更）', () => {
  const verifying = atVerify({ auth_gate: 'password_change' });

  it('不正解の判定になる', () => {
    expect(isSelectionCorrect(scenario, verifying)).toBe(false);
  });

  it('防御をすり抜け、情報の持ち出しまで進んでから、結果は「侵入された」。解説は選んだパーツの feedback', () => {
    const decisive = run(scenario, [TICK, TICK], verifying);
    expect(decisive).toMatchObject({ stepIndex: DECISIVE_INDEX, isPlaying: true });
    expect(getStepOutcome(scenario, decisive)).toBe('bypassed');
    expect(getCaption(scenario, decisive)).toBe('定期変更していても、今盗まれたパスワードはそのまま使われてしまいます！');
    // すり抜けた後にも被害のステップ（持ち出し）があるため、結果はまだ出さない（ADR-007）
    expect(getVerifyResult(scenario, decisive)).toBeNull();

    const end = run(scenario, [TICK], decisive);
    expect(end).toMatchObject({ stepIndex: LAST_INDEX, isPlaying: false });
    expect(getStepOutcome(scenario, end)).toBe('normal');
    expect(getCaption(scenario, end)).toBe('入り込んだ攻撃者が、サーバーの顧客情報を外へ持ち出します。');
    const result = getVerifyResult(scenario, end);
    expect(result?.outcome).toBe('breached');
    expect(result?.selectedOptions[0]?.feedback).toContain('定期変更だけでは防げません');
  });

  it('再挑戦すると防御配置へ戻り、選択が解除される', () => {
    const retried = run(scenario, [TICK, TICK, { type: 'retry' }], verifying);
    expect(retried).toMatchObject({ phase: 'defend', isPlaying: false, defendGuard: null });
    expect(retried.selections).toEqual({});
  });

  it('検証フェーズ以外では再挑戦できない', () => {
    const defend = atDefend();
    expect(run(scenario, [{ type: 'retry' }], defend)).toBe(defend);
  });
});

describe('解説文の切り替え', () => {
  it('通常ステップは caption を出す', () => {
    expect(getCaption(scenario, createInitialPlayerState())).toBe('「本日中に再設定を」と急がせる、本物そっくりの偽メールが社員に届きます。');
    expect(getStepOutcome(scenario, createInitialPlayerState())).toBe('normal');
  });

  it('攻撃フェーズの防御で止まりうるステップは captionVulnerable を出す', () => {
    const decisive = run(scenario, [NEXT, NEXT]);
    expect(decisive.stepIndex).toBe(DECISIVE_INDEX);
    expect(getStepOutcome(scenario, decisive)).toBe('vulnerable');
    expect(getCaption(scenario, decisive)).toBe('盗んだパスワードだけで、社内サーバーに入り込まれてしまいます！');
  });

  it('攻撃フェーズの最後（持ち出し）は通常ステップの caption を出す', () => {
    const atEnd = run(scenario, NEXT_TO_END);
    expect(getStepOutcome(scenario, atEnd)).toBe('normal');
    expect(getCaption(scenario, atEnd)).toBe('入り込んだ攻撃者が、サーバーの顧客情報を外へ持ち出します。');
  });

  it('防御配置フェーズでは解説文を出さない', () => {
    expect(getCaption(scenario, atDefend())).toBeNull();
    expect(getStepOutcome(scenario, atDefend())).toBeNull();
  });
});

describe('複数スロット（Phase 2 を見越した確認）', () => {
  const multi = multiSlotScenario();

  it('すべてのスロットに装着するまで検証へ進めない', () => {
    const state = run(multi, [select('gate1', 'mfa'), { type: 'startVerify' }], atDefend(multi));
    expect(state).toMatchObject({ phase: 'defend', defendGuard: 'missing_selection' });
  });

  it('両方正解なら、最初の防御で止まって「防いだ」', () => {
    const verifying = atVerify({ gate1: 'mfa', gate2: 'backup' }, multi);
    expect(getLastPlayableIndex(multi, verifying)).toBe(1);
    const end = run(multi, [TICK, TICK, TICK], verifying);
    expect(end.stepIndex).toBe(1);
    expect(getVerifyResult(multi, end)?.outcome).toBe('protected');
  });

  it('最初の防御をすり抜け、次の防御で止まった場合は「侵入された」（演出と結果を一致させる）', () => {
    const verifying = atVerify({ gate1: 'password_change', gate2: 'backup' }, multi);
    expect(getLastPlayableIndex(multi, verifying)).toBe(2);
    const end = run(multi, [TICK, TICK, TICK], verifying);
    expect(end.stepIndex).toBe(2);
    expect(getStepOutcome(multi, end)).toBe('blocked');
    const result = getVerifyResult(multi, end);
    expect(result?.outcome).toBe('breached');
    expect(result?.selectedOptions.map((option) => option.id)).toEqual(['password_change', 'backup']);
  });

  it('両方誤答なら最後のステップまで再生して「侵入された」', () => {
    const verifying = atVerify({ gate1: 'password_change', gate2: 'password_change' }, multi);
    const end = run(multi, [TICK, TICK, TICK, TICK], verifying);
    expect(end).toMatchObject({ stepIndex: 3, isPlaying: false });
    expect(getVerifyResult(multi, end)?.outcome).toBe('breached');
  });
});

describe('防げた理由の説明（getDefenseExplanations）', () => {
  it('正解で防いだら、再生の終わりに MFA の説明を返す', () => {
    const end = run(scenario, [TICK, TICK], atVerify({ auth_gate: 'mfa' }));
    const explanations = getDefenseExplanations(scenario, end);
    expect(explanations.map((entry) => entry.option.id)).toEqual(['mfa']);
    expect(explanations[0]?.explainer.gates.map((gate) => gate.label)).toEqual(['IDとパスワード', 'スマホでの承認']);
  });

  it('攻撃フェーズ・検証の途中・誤答では返さない（答えが分かってしまうため）', () => {
    expect(getDefenseExplanations(scenario, createInitialPlayerState())).toEqual([]);
    expect(getDefenseExplanations(scenario, run(scenario, [TICK], atVerify({ auth_gate: 'mfa' })))).toEqual([]);
    const breached = run(scenario, TICKS_TO_END, atVerify({ auth_gate: 'password_change' }));
    expect(getVerifyResult(scenario, breached)?.outcome).toBe('breached');
    expect(getDefenseExplanations(scenario, breached)).toEqual([]);
  });

  it('説明の無い正解パーツでは返さない', () => {
    const plain = toScenario(
      createPhishingInputWith((draft) => {
        delete draft.defenseOptions[0].explainer;
      }),
    );
    const end = run(plain, [TICK, TICK], atVerify({ auth_gate: 'mfa' }, plain));
    expect(getVerifyResult(plain, end)?.outcome).toBe('protected');
    expect(getDefenseExplanations(plain, end)).toEqual([]);
  });

  it('複数スロットでは、正解のスロットに装着したパーツだけをスロット順に返す', () => {
    const input = createMultiSlotInput();
    const explainerOf = (label: string) => ({ gates: [{ label, text: `${label}で止まる。` }], points: [{ label: '理由', text: '説明。' }] });
    input.defenseOptions[0].explainer = explainerOf('MFA');
    input.defenseOptions[1].explainer = explainerOf('バックアップ');
    const multi = toScenario(input);

    const bothCorrect = run(multi, [TICK, TICK, TICK], atVerify({ gate1: 'mfa', gate2: 'backup' }, multi));
    expect(getDefenseExplanations(multi, bothCorrect).map((entry) => entry.option.id)).toEqual(['mfa', 'backup']);

    // 勝敗を決める最初の防御（gate1）は正解のため「防いだ」になるが、gate2 の誤ったパーツの説明は出さない
    const secondWrong = run(multi, [TICK, TICK, TICK], atVerify({ gate1: 'mfa', gate2: 'password_change' }, multi));
    expect(getVerifyResult(multi, secondWrong)?.outcome).toBe('protected');
    expect(getDefenseExplanations(multi, secondWrong).map((entry) => entry.option.id)).toEqual(['mfa']);
  });
});

describe('防げなかった理由の詳しい説明（getFailureDetails：ADR-016）', () => {
  const failureDetail = { summary: 'なぜ防げなかったの？', steps: [{ label: '段階', text: '攻撃者がこう動きます。' }] };
  /** 正解ではないパーツ（定期的なパスワード変更）に詳しい説明を書いたシナリオ */
  const withFailureDetail = toScenario(
    createPhishingInputWith((draft) => {
      draft.defenseOptions[1].failureDetail = structuredClone(failureDetail);
    }),
  );

  it('誤答で突破されたら、再生の終わりに、装着したパーツの説明を返す', () => {
    const breached = run(withFailureDetail, TICKS_TO_END, atVerify({ auth_gate: 'password_change' }, withFailureDetail));
    expect(getVerifyResult(withFailureDetail, breached)?.outcome).toBe('breached');
    const details = getFailureDetails(withFailureDetail, breached);
    expect(details.map((entry) => entry.option.id)).toEqual(['password_change']);
    expect(details[0]?.detail.summary).toBe('なぜ防げなかったの？');
  });

  it('攻撃フェーズ・検証の途中・成功したときは返さない', () => {
    expect(getFailureDetails(withFailureDetail, createInitialPlayerState())).toEqual([]);
    const midway = run(withFailureDetail, [TICK], atVerify({ auth_gate: 'password_change' }, withFailureDetail));
    expect(getVerifyResult(withFailureDetail, midway)).toBeNull();
    expect(getFailureDetails(withFailureDetail, midway)).toEqual([]);
    const protectedEnd = run(withFailureDetail, [TICK, TICK], atVerify({ auth_gate: 'mfa' }, withFailureDetail));
    expect(getVerifyResult(withFailureDetail, protectedEnd)?.outcome).toBe('protected');
    expect(getFailureDetails(withFailureDetail, protectedEnd)).toEqual([]);
  });

  it('説明の無いパーツでは返さない（feedback だけを出す）', () => {
    const breached = run(scenario, TICKS_TO_END, atVerify({ auth_gate: 'password_change' }));
    expect(getVerifyResult(scenario, breached)?.outcome).toBe('breached');
    expect(getFailureDetails(scenario, breached)).toEqual([]);
  });

  it('複数スロットでは、正解ではないパーツを装着したスロットの分だけを返し、同じパーツは1回にする', () => {
    const input = createMultiSlotInput();
    input.defenseOptions[2].failureDetail = structuredClone(failureDetail);
    const multi = toScenario(input);
    const ticksToEnd = Array.from({ length: multi.steps.length - 1 }, () => TICK);

    const firstWrong = run(multi, ticksToEnd, atVerify({ gate1: 'password_change', gate2: 'backup' }, multi));
    expect(getVerifyResult(multi, firstWrong)?.outcome).toBe('breached');
    expect(getFailureDetails(multi, firstWrong).map((entry) => entry.option.id)).toEqual(['password_change']);

    const bothWrong = run(multi, ticksToEnd, atVerify({ gate1: 'password_change', gate2: 'password_change' }, multi));
    expect(getFailureDetails(multi, bothWrong).map((entry) => entry.option.id)).toEqual(['password_change']);
  });

  it('複数スロットで、勝敗を決める防御が正解なら、ほかのスロットが誤りでも返さない（結果は「防いだ」のため）', () => {
    const input = createMultiSlotInput();
    input.defenseOptions[2].failureDetail = structuredClone(failureDetail);
    const multi = toScenario(input);
    const secondWrong = run(multi, [TICK, TICK, TICK], atVerify({ gate1: 'mfa', gate2: 'password_change' }, multi));
    expect(getVerifyResult(multi, secondWrong)?.outcome).toBe('protected');
    expect(getFailureDetails(multi, secondWrong)).toEqual([]);
  });
});

describe('フェーズの表示から移れるか（canEnterPhase）', () => {
  it('攻撃を最後まで見るまでは「1. 攻撃を見る」だけ押せる', () => {
    const state = createInitialPlayerState();
    expect(canEnterPhase(state, 'attack')).toBe(true);
    expect(canEnterPhase(state, 'defend')).toBe(false);
    expect(canEnterPhase(state, 'verify')).toBe(false);
  });

  it('攻撃を最後まで見ると「2. 防御を配置」が押せる', () => {
    const state = run(scenario, NEXT_TO_END);
    expect(canEnterPhase(state, 'defend')).toBe(true);
    expect(canEnterPhase(state, 'verify')).toBe(false);
  });

  it('防御配置フェーズでは「3. 防御を検証」が押せ、今の「2.」は押せない', () => {
    const state = atDefend();
    expect(canEnterPhase(state, 'defend')).toBe(false);
    expect(canEnterPhase(state, 'verify')).toBe(true);
  });

  it('検証フェーズからは防御配置へ戻れる（選択は残る）', () => {
    const state = atVerify({ auth_gate: 'mfa' });
    expect(canEnterPhase(state, 'defend')).toBe(true);
    expect(canEnterPhase(state, 'verify')).toBe(false);
    const back = run(scenario, [{ type: 'goToDefend' }], state);
    expect(back).toMatchObject({ phase: 'defend', selections: { auth_gate: 'mfa' } });
  });

  it('押せると判定したフェーズは、実際に reducer で移れる', () => {
    const cases: [PlayerState, PlayerAction][] = [
      [run(scenario, NEXT_TO_END), { type: 'goToDefend' }],
      [run(scenario, [select('auth_gate', 'mfa')], atDefend()), { type: 'startVerify' }],
      [atVerify({ auth_gate: 'mfa' }), { type: 'goToAttack' }],
    ];
    for (const [state, action] of cases) {
      expect(scenarioPlayerReducer(scenario, state, action).phase).not.toBe(state.phase);
    }
  });
});

describe('任意のステップの見え方（getStepOutcomeAt）', () => {
  it('攻撃フェーズでは、防御で止まりうるステップは「防御なしで通る」', () => {
    const state = createInitialPlayerState();
    expect(getStepOutcomeAt(scenario, state, 0)).toBe('normal');
    expect(getStepOutcomeAt(scenario, state, DECISIVE_INDEX)).toBe('vulnerable');
  });

  it('検証フェーズでは、表示中より先のステップの結果も同じ規則で求める', () => {
    expect(getStepOutcomeAt(scenario, atVerify({ auth_gate: 'mfa' }), DECISIVE_INDEX)).toBe('blocked');
    expect(getStepOutcomeAt(scenario, atVerify({ auth_gate: 'password_change' }), DECISIVE_INDEX)).toBe('bypassed');
  });

  it('防御配置フェーズと範囲外は null', () => {
    expect(getStepOutcomeAt(scenario, atDefend(), 0)).toBeNull();
    expect(getStepOutcomeAt(scenario, createInitialPlayerState(), scenario.steps.length)).toBeNull();
    expect(getStepOutcomeAt(scenario, createInitialPlayerState(), -1)).toBeNull();
  });
});

describe('再生するステップの一覧（復旧のステップ：ADR-020）', () => {
  const recovery = recoveryScenario();
  /** 復旧のステップ（5つ目）の位置 */
  const RECOVERY_INDEX = 4;

  it('攻撃フェーズでは、復旧のステップを除いた攻撃の流れを再生し、最後（4つ目）で「攻撃を見た」になる', () => {
    const start = createInitialPlayerState();
    expect(getPlaySequence(recovery, start)).toEqual([0, 1, 2, 3]);
    const end = run(recovery, [NEXT, NEXT, NEXT]);
    expect(end).toMatchObject({ stepIndex: 3, hasWatchedAttack: true });
    expect(canGoNext(recovery, end)).toBe(false);
    // 「進む」をさらに押しても、復旧のステップには進まない
    expect(run(recovery, [NEXT], end)).toBe(end);
    expect(getLastPlayableIndex(recovery, end)).toBe(3);
  });

  it('自動再生も攻撃の流れの最後で止まり、そこで「再生」を押すと先頭からやり直す', () => {
    const end = run(recovery, [{ type: 'play' }, TICK, TICK, TICK]);
    expect(end).toMatchObject({ stepIndex: 3, isPlaying: false, hasWatchedAttack: true });
    expect(run(recovery, [{ type: 'play' }], end)).toMatchObject({ stepIndex: 0, isPlaying: true, runId: end.runId + 1 });
  });

  it('検証で勝敗を決めるステップで止めたときは、その後に復旧のステップを再生してから結果を出す', () => {
    const verifying = atVerify({ auth_gate: 'mfa' }, recovery);
    expect(getPlaySequence(recovery, verifying)).toEqual([0, 1, 2, RECOVERY_INDEX]);
    const blocked = run(recovery, [TICK, TICK], verifying);
    expect(blocked).toMatchObject({ stepIndex: DECISIVE_INDEX, isPlaying: true });
    expect(getStepOutcome(recovery, blocked)).toBe('blocked');
    // 止めた場面ではまだ結果を出さない（元に戻す場面を見せてから出す）
    expect(getVerifyResult(recovery, blocked)).toBeNull();
    const restored = run(recovery, [TICK], blocked);
    expect(restored).toMatchObject({ stepIndex: RECOVERY_INDEX, isPlaying: false });
    expect(getStepOutcome(recovery, restored)).toBe('normal');
    expect(getCaption(recovery, restored)).toBe('控えから元に戻す。');
    expect(getVerifyResult(recovery, restored)?.outcome).toBe('protected');
    expect(getDefenseExplanations(recovery, restored).map((entry) => entry.option.id)).toEqual(['mfa']);
  });

  it('復旧のステップからは、「戻る」で勝敗を決めるステップへ戻り、「進む」は押せない', () => {
    const restored = run(recovery, [NEXT, NEXT, NEXT], atVerify({ auth_gate: 'mfa' }, recovery));
    expect(restored.stepIndex).toBe(RECOVERY_INDEX);
    expect(canGoNext(recovery, restored)).toBe(false);
    expect(canGoPrev(restored)).toBe(true);
    expect(run(recovery, [{ type: 'prev' }], restored).stepIndex).toBe(DECISIVE_INDEX);
    expect(run(recovery, [{ type: 'play' }], restored)).toMatchObject({ stepIndex: 0, isPlaying: true });
  });

  it('検証で防げなかったときは、復旧のステップを再生せず、攻撃の流れの最後で結果を出す', () => {
    const verifying = atVerify({ auth_gate: 'password_change' }, recovery);
    expect(getPlaySequence(recovery, verifying)).toEqual([0, 1, 2, 3]);
    const end = run(recovery, [TICK, TICK, TICK], verifying);
    expect(end).toMatchObject({ stepIndex: 3, isPlaying: false });
    expect(getVerifyResult(recovery, end)?.outcome).toBe('breached');
  });

  it('ステップの表示は、一覧の中の位置と、攻撃の流れのステップ数（どのフェーズでも分母は同じ）', () => {
    expect(getStepCounter(recovery, createInitialPlayerState())).toEqual({ stepNumber: 1, totalSteps: 4 });
    const restored = run(recovery, [NEXT, NEXT, NEXT], atVerify({ auth_gate: 'mfa' }, recovery));
    expect(getStepCounter(recovery, restored)).toEqual({ stepNumber: 4, totalSteps: 4 });
    const breached = run(recovery, [NEXT, NEXT, NEXT], atVerify({ auth_gate: 'password_change' }, recovery));
    expect(getStepCounter(recovery, breached)).toEqual({ stepNumber: 4, totalSteps: 4 });
  });

  it('一覧に無い位置（reducer からは作られない）は、その前で一番近いステップとして扱い、例外にしない', () => {
    const outside = { ...createInitialPlayerState(), stepIndex: RECOVERY_INDEX };
    expect(getSequencePosition(recovery, outside)).toBe(3);
    expect(getSequencePosition(recovery, { ...outside, stepIndex: -1 })).toBe(0);
  });

  it('複数スロットで、勝敗を決めるステップより後で止めたときは、止めたステップまで（復旧のステップは再生しない）', () => {
    const multiRecovery = toScenario({
      ...createMultiSlotInput(),
      steps: [
        ...createMultiSlotInput().steps,
        { step: 5, from: 'server', to: 'pc', asset: 'restored_data', recovery: true, caption: '元に戻す。' },
      ],
    });
    const laterBlock = atVerify({ gate1: 'password_change', gate2: 'backup' }, multiRecovery);
    expect(getPlaySequence(multiRecovery, laterBlock)).toEqual([0, 1, 2]);
    const decisiveBlock = atVerify({ gate1: 'mfa', gate2: 'password_change' }, multiRecovery);
    expect(getPlaySequence(multiRecovery, decisiveBlock)).toEqual([0, 1, 4]);
  });

  it.each(
    loadBundledScenarios()
      .scenarios.filter((target) => !target.steps.some(isRecoveryStep))
      .map((target) => [target.id, target] as const),
  )('%s：復旧のステップが無いシナリオでは、今までと同じ一覧（先頭から、再生できる最後まで）になる', (_id, target) => {
    const all = target.steps.map((_, index) => index);
    expect(getPlaySequence(target, createInitialPlayerState())).toEqual(all);
    expect(getStepCounter(target, createInitialPlayerState()).totalSteps).toBe(target.steps.length);
    const correct = Object.fromEntries(target.defenseSlots.map((slot) => [slot.id, slot.correctDefenseId]));
    expect(getPlaySequence(target, atVerify(correct, target))).toEqual(all.slice(0, getDecisiveStepIndex(target) + 1));
  });
});
