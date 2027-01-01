import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { Phase } from '../domain/scenarioPlayer.ts';
import { REDUCED_MOTION_QUERY, WIDE_SCREEN_QUERY, useMediaQuery } from '../hooks/useMediaQuery.ts';
import { usePlayerKeyboard } from '../hooks/usePlayerKeyboard.ts';
import { useScenarioPlayer } from '../hooks/useScenarioPlayer.ts';
import { useScreenEntryFocus } from '../hooks/useScreenEntryFocus.ts';
import { LIST_HASH } from '../navigation/appRoute.ts';
import type { Scenario } from '../schemas/scenario.ts';
import { ControlBar } from './controls/ControlBar.tsx';
import { DefensePicker, defenseOptionsId } from './controls/DefensePicker.tsx';
import { VerifyResultPanel } from './controls/VerifyResultPanel.tsx';
import { DefenseExplainerPanel } from './explainer/DefenseExplainerPanel.tsx';
import { ExplanationDetails } from './ui/ExplanationDetails.tsx';
import { AppFooter } from './layout/AppFooter.tsx';
import { AppHeader } from './layout/AppHeader.tsx';
import { ClearedBadge } from './layout/ClearedBadge.tsx';
import { PhaseIndicator } from './layout/PhaseIndicator.tsx';
import { LurePanel } from './lure/LurePanel.tsx';
import { Stage, type PopupTarget, type StageStep } from './stage/Stage.tsx';
import { computeStageLayout } from './stage/stageGeometry.ts';
import { getStageStatuses, getStepGesture, getStepImpact, type StepProgress } from './stage/stageStatus.ts';

/**
 * メイン学習画面（ヘッダー・ステージ・防御の選択・結果・コントロールバー）
 *
 * 設計意図:
 * - useScenarioPlayer を呼ぶのはこの画面だけにし、子の部品には表示に必要な値と操作だけを渡す
 * - 再生の状態（フェーズ・ステップ・選択）は reducer が持ち、この画面は「表示のための状態」だけを持つ（ADR-004・ADR-009）
 *   - 再生を始めたか：始める前はアセットを出発点で待たせ、最初の動きを見逃さないようにする
 *   - アセットが着いたか：イラストの状態切り替えと演出（衝撃波・揺れ）を、移動の終わりまで待たせる
 *   - 演出が終わったか：結果パネルを、着いた瞬間の演出の後に出す（ADR-010）
 *   - 手口のふりかえりを出したか：攻撃を最後まで見て、演出が終わった後に「なぜ引っかかってしまうのか」を出す（ADR-011）
 *   - 用語ポップアップを開いている対象と、開いたボタン（閉じたときにフォーカスを戻す先）
 * - クリアの記録は、結果パネルに「防御成功」を出した時点で onCleared を呼んで頼む。判定は再生ロジックの
 *   セレクター（verifyResult）の結果だけを使い、正解パーツを書き込まない（ADR-003）。記録そのもの（useProgress）は
 *   App が持つ。一覧画面と同じ記録を見せるため（ADR-010 の再評価トリガー・ADR-015）
 * - 「シナリオ一覧」へ戻るリンクは、一覧があるとき（シナリオが2つ以上）だけ出す
 * - シナリオを切り替えるときは、呼び出し側で key={scenario.id} を付けて作り直すこと
 */

/**
 * 1ステップの時間のうち、アセットの移動に使う割合（残りは着いた後の演出と表情の変化を見せる時間）
 * 基準時間 2.4 秒（等倍）で、移動に約1.3秒、着いた後に約1.1秒。1.5x でも着いた後の時間（約0.7秒）が
 * 演出（0.6秒）より長くなるようにする（ADR-010）
 */
const TRAVEL_SHARE = 0.55;

/** 再生を始める前の解説文 */
const IDLE_CAPTION = '「再生」を押すと、攻撃の流れが始まります。';

export function MainScreen({
  scenario,
  cleared,
  onCleared,
  showBackToList,
  focusHeadingOnMount,
}: {
  scenario: Scenario;
  /** このシナリオをクリア済みか（ヘッダーのバッジ） */
  cleared: boolean;
  /** 防御に成功したときに呼ぶ（同じシナリオで何度呼んでもよい） */
  onCleared: (scenarioId: string) => void;
  /** 「シナリオ一覧」へ戻るリンクを出すか */
  showBackToList: boolean;
  /** 画面が切り替わって開いたか（開いたときに見出しへフォーカスを移す） */
  focusHeadingOnMount: boolean;
}) {
  const { state, derived, actions } = useScenarioPlayer(scenario);
  const headingRef = useScreenEntryFocus<HTMLHeadingElement>(focusHeadingOnMount);
  const isWide = useMediaQuery(WIDE_SCREEN_QUERY);
  const reducedMotion = useMediaQuery(REDUCED_MOTION_QUERY);
  const orientation = isWide ? 'horizontal' : 'vertical';
  const layout = useMemo(() => computeStageLayout(scenario, orientation), [scenario, orientation]);

  // 再生を始めたか（一度でも状態が変わったら始めたとみなし、戻らない）
  const [initialState] = useState(state);
  const [hasStarted, setHasStarted] = useState(false);
  if (!hasStarted && state !== initialState) setHasStarted(true);

  // アセットが着いたか・着いた瞬間の演出が終わったか。ステップ・フェーズ・やり直しのたびに「未着」へ戻す
  // （描画中に前の値を捨てる React の定石）
  const stepKey = `${state.runId}:${state.phase}:${state.stepIndex}`;
  const [arrival, setArrival] = useState({ key: stepKey, arrived: false, impactEnded: false });
  if (arrival.key !== stepKey) setArrival({ key: stepKey, arrived: false, impactEnded: false });
  const isCurrentArrival = arrival.key === stepKey;
  const hasArrived = isCurrentArrival && arrival.arrived;
  const markArrived = useCallback((key: string) => {
    // 前のステップのアニメーションが遅れて終わっても、今のステップを「着いた」にしない
    setArrival((previous) => (previous.key === key && !previous.arrived ? { ...previous, arrived: true } : previous));
  }, []);
  const markImpactEnded = useCallback((key: string) => {
    // 輪が複数あっても、最初の1つが消えた時点で終わったとみなす（同じ長さのため）
    setArrival((previous) => (previous.key === key && !previous.impactEnded ? { ...previous, impactEnded: true } : previous));
  }, []);

  let progress: StepProgress = 'moving';
  if (state.phase === 'defend' || !hasStarted) progress = 'idle';
  else if (hasArrived) progress = 'arrived';
  const statuses = getStageStatuses(scenario, state, progress);
  const impact = getStepImpact(scenario, state, progress);
  const gesture = getStepGesture(scenario, state, progress);
  // 着いた後の様子が落ち着いたか（演出のないステップは着いた時点で落ち着いたとみなす）
  const hasSettled = hasArrived && (impact === null || (isCurrentArrival && arrival.impactEnded));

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

  // 手口のふりかえり（scenario.lure）。攻撃フェーズの最後のステップの演出が終わった時点で初めて出し、
  // 以降は攻撃フェーズにいる間ずっと出す（見直すたびに出たり消えたりさせない）。防御配置・検証では出さない。
  // 最後のステップは、攻撃フェーズで再生できる最後のステップ（復旧のステップを除いた攻撃の流れの最後：ADR-020）
  const [hasRevealedLure, setHasRevealedLure] = useState(false);
  const isLureMoment = state.phase === 'attack' && state.stepIndex === derived.lastPlayableIndex && hasSettled;
  if (!hasRevealedLure && isLureMoment) setHasRevealedLure(true);
  const showLure = scenario.lure !== undefined && state.phase === 'attack' && hasRevealedLure;

  // 初めて出たときだけ、パネルを画面に入れる。スマホではステージの下に出るため、スクロールしないと気付けない。
  // 攻撃を見直しに戻ったときは動かさない（ステージが画面の外へ押し出されないように）
  const lurePanelRef = useRef<HTMLElement>(null);
  const hasScrolledToLure = useRef(false);
  useEffect(() => {
    if (!hasRevealedLure || hasScrolledToLure.current) return;
    const panel = lurePanelRef.current;
    if (!panel) return;
    hasScrolledToLure.current = true;
    // jsdom など scrollIntoView の無い環境でも止めない
    if (typeof panel.scrollIntoView === 'function') {
      panel.scrollIntoView({ behavior: reducedMotion ? 'auto' : 'smooth', block: 'nearest' });
    }
  }, [hasRevealedLure, reducedMotion]);

  const showResult = derived.verifyResult !== null && hasSettled;
  const hasClearedNow = showResult && derived.verifyResult?.outcome === 'protected';
  useEffect(() => {
    if (hasClearedNow) onCleared(scenario.id);
  }, [hasClearedNow, onCleared, scenario.id]);

  return (
    <div className="flex min-h-screen flex-col">
      <AppHeader badge={cleared ? <ClearedBadge /> : null}>
        <PhaseIndicator
          current={state.phase}
          availability={derived.phaseAvailability}
          onSelect={(phase) => phaseActions[phase]()}
        />
      </AppHeader>

      <main className="mx-auto flex w-full max-w-5xl flex-1 flex-col gap-3 px-4 py-3 md:gap-4 md:py-4">
        <div>
          {showBackToList && (
            <a
              href={LIST_HASH}
              className="mb-1 inline-flex items-center gap-1 text-xs font-bold text-blue-800 underline focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-blue-700 md:text-sm"
            >
              <span aria-hidden="true">←</span>
              シナリオ一覧
            </a>
          )}
          <h2 ref={headingRef} tabIndex={-1} className="text-base font-bold text-slate-900 outline-none md:text-xl">
            {scenario.title}
          </h2>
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
          impact={impact}
          onImpactEnd={markImpactEnded}
          gesture={gesture}
          popup={popup}
          popupTrigger={popupTrigger}
          onTogglePopup={togglePopup}
          onClosePopup={closePopup}
          onPickSlot={focusSlotOptions}
        />

        {showLure && scenario.lure && <LurePanel ref={lurePanelRef} lure={scenario.lure} />}

        {showResult && derived.verifyResult && (
          <VerifyResultPanel
            result={derived.verifyResult}
            onRetry={actions.retry}
            onReplayAttack={actions.goToAttack}
            reducedMotion={reducedMotion}
          />
        )}

        {/*
          防げなかった理由の詳しい説明は、失敗の結果パネルのすぐ下に、はじめは閉じた欄で出す（失敗したときだけ中身がある：ADR-016）。
          結果パネル（role="status"）の中に置くと、欄を開け閉めするたびにパネル全体が読み上げ直されうるため、外に置く
        */}
        {showResult &&
          derived.failureDetails.map((entry) => (
            <ExplanationDetails
              key={entry.option.id}
              detail={entry.detail}
              tone="danger"
              listLabel="攻撃が通った流れ"
              data-failure-detail={entry.option.id}
            />
          ))}

        {/* 防げた理由の詳しい説明は、結果パネルと同時に出す（成功したときだけ中身がある：ADR-012） */}
        {showResult &&
          derived.defenseExplanations.map((explanation) => (
            <DefenseExplainerPanel key={explanation.option.id} explanation={explanation} />
          ))}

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

      <AppFooter />

      {state.phase !== 'defend' && (
        <ControlBar
          caption={hasStarted ? (derived.caption ?? '') : IDLE_CAPTION}
          stepNumber={derived.stepNumber}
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
