import { useCallback, useMemo, useState } from 'react';
import type { Phase } from '../domain/scenarioPlayer.ts';
import { REDUCED_MOTION_QUERY, WIDE_SCREEN_QUERY, useMediaQuery } from '../hooks/useMediaQuery.ts';
import { usePlayerKeyboard } from '../hooks/usePlayerKeyboard.ts';
import { useScenarioPlayer } from '../hooks/useScenarioPlayer.ts';
import type { Scenario } from '../schemas/scenario.ts';
import { ControlBar } from './controls/ControlBar.tsx';
import { DefensePicker, defenseOptionsId } from './controls/DefensePicker.tsx';
import { VerifyResultPanel } from './controls/VerifyResultPanel.tsx';
import { AppHeader } from './layout/AppHeader.tsx';
import { PhaseIndicator } from './layout/PhaseIndicator.tsx';
import { Stage, type PopupTarget, type StageStep } from './stage/Stage.tsx';
import { computeStageLayout } from './stage/stageGeometry.ts';
import { getStageStatuses, type StepProgress } from './stage/stageStatus.ts';

/**
 * メイン学習画面（ヘッダー・ステージ・防御の選択・結果・コントロールバー）
 *
 * 設計意図:
 * - useScenarioPlayer を呼ぶのはこの画面だけにし、子の部品には表示に必要な値と操作だけを渡す
 * - 再生の状態（フェーズ・ステップ・選択）は reducer が持ち、この画面は「表示のための状態」だけを持つ（ADR-004・ADR-009）
 *   - 再生を始めたか：始める前はアセットを出発点で待たせ、最初の動きを見逃さないようにする
 *   - アセットが着いたか：イラストの状態切り替えと結果パネルの表示を、移動の終わりまで待たせる
 *   - 用語ポップアップを開いている対象と、開いたボタン（閉じたときにフォーカスを戻す先）
 * - シナリオを切り替えるときは、呼び出し側で key={scenario.id} を付けて作り直すこと
 */

/** 1ステップの時間のうち、アセットの移動に使う割合（残りは着いた後の様子を見せる時間） */
const TRAVEL_SHARE = 0.6;

/** 再生を始める前の解説文 */
const IDLE_CAPTION = '「再生」を押すと、攻撃の流れが始まります。';

export function MainScreen({ scenario }: { scenario: Scenario }) {
  const { state, derived, actions } = useScenarioPlayer(scenario);
  const isWide = useMediaQuery(WIDE_SCREEN_QUERY);
  const reducedMotion = useMediaQuery(REDUCED_MOTION_QUERY);
  const orientation = isWide ? 'horizontal' : 'vertical';
  const layout = useMemo(() => computeStageLayout(scenario, orientation), [scenario, orientation]);

  // 再生を始めたか（一度でも状態が変わったら始めたとみなし、戻らない）
  const [initialState] = useState(state);
  const [hasStarted, setHasStarted] = useState(false);
  if (!hasStarted && state !== initialState) setHasStarted(true);

  // アセットが着いたか。ステップ・フェーズ・やり直しのたびに「未着」へ戻す（描画中に前の値を捨てる React の定石）
  const stepKey = `${state.runId}:${state.phase}:${state.stepIndex}`;
  const [arrival, setArrival] = useState({ key: stepKey, arrived: false });
  if (arrival.key !== stepKey) setArrival({ key: stepKey, arrived: false });
  const hasArrived = arrival.key === stepKey && arrival.arrived;
  const markArrived = useCallback((key: string) => {
    // 前のステップのアニメーションが遅れて終わっても、今のステップを「着いた」にしない
    setArrival((previous) => (previous.key === key ? { key, arrived: true } : previous));
  }, []);

  let progress: StepProgress = 'moving';
  if (state.phase === 'defend' || !hasStarted) progress = 'idle';
  else if (hasArrived) progress = 'arrived';
  const statuses = getStageStatuses(scenario, state, progress);

  const stageStep: StageStep | null = derived.currentStep
    ? { index: state.stepIndex, asset: derived.currentStep.asset, outcome: derived.stepOutcome, key: stepKey }
    : null;

  // 用語ポップアップ
  const [popup, setPopup] = useState<PopupTarget | null>(null);
  const [popupTrigger, setPopupTrigger] = useState<HTMLElement | null>(null);
  const togglePopup = useCallback((target: PopupTarget, trigger: HTMLElement) => {
    setPopup((previous) => (previous?.kind === target.kind && previous.id === target.id ? null : target));
    setPopupTrigger(trigger);
  }, []);
  const closePopup = useCallback(
    ({ restoreFocus }: { restoreFocus: boolean }) => {
      setPopup(null);
      if (restoreFocus) popupTrigger?.focus();
    },
    [popupTrigger],
  );

  // ステージの空きスロットを押したら、そのスロットの選択肢へフォーカスを移す
  const focusSlotOptions = useCallback((slotId: string) => {
    const group = document.getElementById(defenseOptionsId(slotId));
    const radio = group?.querySelector<HTMLInputElement>('input:checked') ?? group?.querySelector<HTMLInputElement>('input');
    radio?.focus();
  }, []);

  usePlayerKeyboard(state.phase !== 'defend', {
    togglePlay: actions.togglePlay,
    prev: actions.prev,
    next: actions.next,
  });

  const phaseActions: Record<Phase, () => void> = {
    attack: actions.goToAttack,
    defend: actions.goToDefend,
    verify: actions.startVerify,
  };

  const showResult = derived.verifyResult !== null && hasArrived;

  return (
    <div className="flex min-h-screen flex-col">
      <AppHeader>
        <PhaseIndicator
          current={state.phase}
          availability={derived.phaseAvailability}
          onSelect={(phase) => phaseActions[phase]()}
        />
      </AppHeader>

      <main className="mx-auto flex w-full max-w-5xl flex-1 flex-col gap-3 px-4 py-3 md:gap-4 md:py-4">
        <div>
          <h2 className="text-base font-bold text-slate-900 md:text-xl">{scenario.title}</h2>
          <p className="mt-0.5 text-xs text-slate-700 md:text-sm">{scenario.description}</p>
        </div>

        <Stage
          scenario={scenario}
          layout={layout}
          phase={state.phase}
          selections={state.selections}
          statuses={statuses}
          step={stageStep}
          progress={progress}
          travelMs={Math.round(derived.stepDurationMs * TRAVEL_SHARE)}
          reducedMotion={reducedMotion}
          onArrive={markArrived}
          popup={popup}
          popupTrigger={popupTrigger}
          onTogglePopup={togglePopup}
          onClosePopup={closePopup}
          onPickSlot={focusSlotOptions}
        />

        {showResult && derived.verifyResult && (
          <VerifyResultPanel result={derived.verifyResult} onRetry={actions.retry} onReplayAttack={actions.goToAttack} />
        )}

        {state.phase === 'defend' && (
          <DefensePicker
            scenario={scenario}
            selections={state.selections}
            showGuard={state.defendGuard === 'missing_selection'}
            onSelect={actions.selectDefense}
            onStartVerify={actions.startVerify}
            onBackToAttack={actions.goToAttack}
          />
        )}
      </main>

      {state.phase !== 'defend' && (
        <ControlBar
          caption={hasStarted ? (derived.caption ?? '') : IDLE_CAPTION}
          stepNumber={state.stepIndex + 1}
          totalSteps={derived.totalSteps}
          isPlaying={state.isPlaying}
          speed={state.speed}
          canGoPrev={derived.canGoPrev}
          canGoNext={derived.canGoNext}
          showGoToDefend={state.phase === 'attack' && derived.canGoToDefend}
          isIdle={!hasStarted}
          onPrev={actions.prev}
          onTogglePlay={actions.togglePlay}
          onNext={actions.next}
          onReset={actions.reset}
          onSpeedChange={actions.setSpeed}
          onGoToDefend={actions.goToDefend}
        />
      )}
    </div>
  );
}
