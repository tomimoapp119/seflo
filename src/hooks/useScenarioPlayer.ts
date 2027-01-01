import { useCallback, useEffect, useMemo, useReducer } from 'react';
import {
  PHASES,
  PLAYBACK_SPEEDS,
  canEnterPhase,
  canGoNext,
  canGoPrev,
  createInitialPlayerState,
  getCaption,
  getCurrentStep,
  getLastPlayableIndex,
  getStepCounter,
  getStepDurationMs,
  getStepOutcome,
  getDefenseExplanations,
  getFailureDetails,
  getVerifyResult,
  isSelectionComplete,
  scenarioPlayerReducer,
  type Phase,
  type PlaybackSpeed,
  type PlayerAction,
  type PlayerState,
} from '../domain/scenarioPlayer.ts';
import type { Scenario } from '../schemas/scenario.ts';
import { logger } from '../utils/logger.ts';

/**
 * シナリオ再生フック
 *
 * 設計意図:
 * - 状態遷移はすべて純粋な reducer（domain/scenarioPlayer.ts）に任せ、このフックは
 *   「自動再生のタイマー」と「画面が使いやすい形への詰め替え」だけを持つ（ADR-004）
 * - タイマーはステップごとに1回だけ張り直す。手動操作・フェーズ移動で isPlaying が false になると
 *   後片付けで必ず解除されるため、割り込み後に勝手に進むことがない
 * - シナリオを切り替えるときは、呼び出し側で `key={scenario.id}` を付けて作り直すこと
 *   （前のシナリオの stepIndex が残らないようにするため）
 */
export function useScenarioPlayer(scenario: Scenario) {
  const reducer = useCallback(
    (state: PlayerState, action: PlayerAction) => scenarioPlayerReducer(scenario, state, action),
    [scenario],
  );
  const [state, dispatch] = useReducer(reducer, undefined, createInitialPlayerState);
  const stepDurationMs = getStepDurationMs(state.speed);

  useEffect(() => {
    if (!state.isPlaying) return undefined;
    const timerId = window.setTimeout(() => dispatch({ type: 'tick' }), stepDurationMs);
    return () => window.clearTimeout(timerId);
  }, [state.isPlaying, state.stepIndex, state.phase, state.runId, stepDurationMs]);

  const actions = useMemo(
    () => ({
      play: () => dispatch({ type: 'play' }),
      pause: () => dispatch({ type: 'pause' }),
      togglePlay: () => dispatch({ type: 'togglePlay' }),
      next: () => dispatch({ type: 'next' }),
      prev: () => dispatch({ type: 'prev' }),
      reset: () => dispatch({ type: 'reset' }),
      goToAttack: () => dispatch({ type: 'goToAttack' }),
      goToDefend: () => dispatch({ type: 'goToDefend' }),
      startVerify: () => dispatch({ type: 'startVerify' }),
      retry: () => dispatch({ type: 'retry' }),
      setSpeed: (speed: PlaybackSpeed) => {
        // 設計意図: 型の外から不正な値が来た場合（例：select 要素の値の変換ミス）を、原因が分かるログで知らせる
        if (!PLAYBACK_SPEEDS.includes(speed)) {
          logger.warn('ScenarioPlayer', '対応していない再生速度が指定されました', { speed });
          return;
        }
        dispatch({ type: 'setSpeed', speed });
      },
      selectDefense: (slotId: string, defenseId: string) => {
        const slotExists = scenario.defenseSlots.some((slot) => slot.id === slotId);
        const optionExists = scenario.defenseOptions.some((option) => option.id === defenseId);
        if (!slotExists || !optionExists) {
          logger.warn('ScenarioPlayer', '存在しない防御スロットまたは防御パーツが指定されました', {
            scenarioId: scenario.id,
            slotId,
            defenseId,
          });
          return;
        }
        dispatch({ type: 'selectDefense', slotId, defenseId });
      },
    }),
    [scenario],
  );

  const derived = useMemo(
    () => ({
      currentStep: getCurrentStep(scenario, state),
      caption: getCaption(scenario, state),
      stepOutcome: getStepOutcome(scenario, state),
      canGoPrev: canGoPrev(state),
      canGoNext: canGoNext(scenario, state),
      canGoToDefend: state.hasWatchedAttack,
      /** フェーズの表示から各フェーズへ移れるか */
      phaseAvailability: Object.fromEntries(PHASES.map((phase) => [phase, canEnterPhase(state, phase)])) as Record<
        Phase,
        boolean
      >,
      isSelectionComplete: isSelectionComplete(scenario, state),
      lastPlayableIndex: getLastPlayableIndex(scenario, state),
      /**
       * ステップの表示（「ステップ 3 / 5」）の分子と分母。分子は再生するステップの一覧の中の位置、
       * 分母は攻撃の流れのステップ数（復旧のステップを除く：ADR-020）
       */
      ...getStepCounter(scenario, state),
      verifyResult: getVerifyResult(scenario, state),
      defenseExplanations: getDefenseExplanations(scenario, state),
      /** 防げなかった理由の詳しい説明（失敗したときだけ中身がある：ADR-016） */
      failureDetails: getFailureDetails(scenario, state),
      stepDurationMs,
    }),
    [scenario, state, stepDurationMs],
  );

  return { state, derived, actions };
}

export type ScenarioPlayer = ReturnType<typeof useScenarioPlayer>;
