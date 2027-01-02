import { useId } from 'react';
import type { Phase, StepOutcome } from '../../domain/scenarioPlayer.ts';
import { isRecoveryStep, type Scenario } from '../../schemas/scenario.ts';
import { PALETTE } from '../icons/palette.ts';
import { DefenseSlot } from './DefenseSlot.tsx';
import { ImpactRing } from './ImpactRing.tsx';
import { MovingAsset } from './MovingAsset.tsx';
import { StageNode } from './StageNode.tsx';
import { StepGesture } from './StepGesture.tsx';
import { TermPopup } from './TermPopup.tsx';
import {
  GESTURE_PRELUDE_SHARE,
  getAssetCopies,
  getAssetMotion,
  getGesturePlacement,
  getPopupPlacement,
  toSvgPathData,
  type StageLayout,
} from './stageGeometry.ts';
import type { StageStatuses, StepGestureView, StepImpact, StepProgress } from './stageStatus.ts';

/**
 * メインステージ（イラストとアニメーションの領域）
 *
 * 設計意図:
 * - 描画だけを受け持つ。座標は stageGeometry.ts、イラストの状態は stageStatus.ts、再生の状態は
 *   useScenarioPlayer が決め、ここはそれを並べる（要件定義書 4.4：責務の分離）
 * - 重なり順（奥から）：通信線 → 移動するアセット → ノード・スロット → 用語ポップアップ。
 *   着いたアセットがノードの目印を隠さないよう、アセットはノードより奥に置く
 * - 通信線は SVG（viewBox 0 0 100 100 を引き伸ばす）で、ノードと同じ % 座標のまま描く。
 *   線の太さと破線の間隔は vector-effect で画面上の太さに保つ
 * - 攻撃の通信は赤い破線（流れる向きに動く）、防御は実線の枠と緑の目印で描き、色だけに頼らない（要件定義書 4.3）。
 *   復旧のステップ（バックアップから元に戻す：ADR-020）の通り道は、攻撃ではないため、防御と同じ緑の実線にする
 * - アセットが着いた瞬間の演出（衝撃波・揺れ・弾み）は、どこに出すかを stageStatus.ts の getStepImpact が決め、
 *   ここは輪を描いて、ノード・スロットへ動きを渡すだけにする（ADR-010）
 * - ステップの初めのしぐさ（偽のログイン画面への入力など）は、いつ出すかを getStepGesture、どこに出すかを
 *   getGesturePlacement が決める。入力の時間は、アセットが出発点で待つ時間（GESTURE_PRELUDE_SHARE）と同じにする（ADR-013）
 * - 一斉に押し寄せるステップ（steps[].swarm：ADR-022）では、getAssetCopies が返す数だけアセットを描く。
 *   着いた合図は、最後に着く1つ（一覧の最後）だけが出す。1つのときと同じ時刻に着くため、再生の進み方は変わらない
 */

/** 用語ポップアップを開いている対象 */
export type PopupTarget = { kind: 'node'; id: string } | { kind: 'slot'; id: string };

export interface StageStep {
  index: number;
  asset: Scenario['steps'][number]['asset'];
  outcome: StepOutcome | null;
  /** アニメーションを作り直すきっかけ（ステップ・フェーズ・やり直しのたびに変わる） */
  key: string;
}

interface StageProps {
  scenario: Scenario;
  layout: StageLayout;
  phase: Phase;
  selections: Readonly<Record<string, string>>;
  statuses: StageStatuses;
  /** 表示中のステップ（防御配置フェーズでは null） */
  step: StageStep | null;
  progress: StepProgress;
  travelMs: number;
  reducedMotion: boolean;
  onArrive: (stepKey: string) => void;
  /** アセットが着いた瞬間の演出（着く前・演出のないステップでは null） */
  impact: StepImpact | null;
  /** 演出の輪が消えた（結果パネルを出してよい）ことを知らせる */
  onImpactEnd: (stepKey: string) => void;
  /** ステップの初めに見せるしぐさ（しぐさの無いステップ・再生前・防御配置フェーズでは null） */
  gesture: StepGestureView | null;
  popup: PopupTarget | null;
  popupTrigger: HTMLElement | null;
  onTogglePopup: (target: PopupTarget, trigger: HTMLElement) => void;
  onClosePopup: (options: { restoreFocus: boolean }) => void;
  onPickSlot: (slotId: string) => void;
}

const isSameTarget = (a: PopupTarget | null, b: PopupTarget) => a !== null && a.kind === b.kind && a.id === b.id;

export function Stage({
  scenario,
  layout,
  phase,
  selections,
  statuses,
  step,
  progress,
  travelMs,
  reducedMotion,
  onArrive,
  impact,
  onImpactEnd,
  gesture,
  popup,
  popupTrigger,
  onTogglePopup,
  onClosePopup,
  onPickSlot,
}: StageProps) {
  const popupId = useId();
  const { metrics } = layout;
  const nodeLabel = (id: string) => scenario.nodes.find((node) => node.id === id)?.label ?? id;
  const optionOf = (slotId: string) => scenario.defenseOptions.find((option) => option.id === selections[slotId]) ?? null;
  const showSlots = phase !== 'attack';
  const assetMotion = step ? getAssetMotion(scenario, layout, step.index, step.outcome) : null;
  const assetCopies = step && assetMotion ? getAssetCopies(scenario, layout, step.index, assetMotion) : [];
  const showTrail = assetMotion !== null && progress !== 'idle';
  const currentStep = step ? scenario.steps[step.index] : undefined;
  const isRecoveryTrail = currentStep !== undefined && isRecoveryStep(currentStep);
  // 演出は表示中のステップに対してだけ出す（step が無ければ出さない）
  const activeImpact = step ? impact : null;
  const impactKey = step?.key ?? '';
  const endImpact = () => onImpactEnd(impactKey);
  // しぐさも表示中のステップに対してだけ出す
  const gesturePlacement = step && gesture ? getGesturePlacement(layout, step.index) : null;

  const popupContent = (() => {
    if (!popup) return null;
    if (popup.kind === 'node') {
      const node = scenario.nodes.find((candidate) => candidate.id === popup.id);
      const point = layout.nodes[popup.id];
      return node && point ? { title: node.label, body: node.tooltip, point, size: metrics.nodeSize } : null;
    }
    const option = optionOf(popup.id);
    const slot = layout.slots[popup.id];
    return showSlots && option && slot
      ? { title: option.label, body: option.tooltip, point: slot.point, size: metrics.slotSize }
      : null;
  })();

  return (
    <section
      aria-label="ステージ（イラストを押すと用語の説明が出ます）"
      className="rounded-2xl border border-slate-200 bg-white px-2 py-2 shadow-sm md:px-4 md:py-4"
    >
      <div
        className={`relative mx-auto w-full ${layout.orientation === 'vertical' ? 'max-w-sm' : ''}`}
        style={{ aspectRatio: `${metrics.aspect.width} / ${metrics.aspect.height}` }}
        data-orientation={layout.orientation}
        // 表示中のステップの進み具合（再生前・移動中・着いた）。着いても見た目の変わらないステップ（持ち出しなど）の
        // 到着を、テストとブラウザでの確認から読み取れるようにする
        data-progress={progress}
      >
        <svg
          className="pointer-events-none absolute inset-0 size-full overflow-visible"
          viewBox="0 0 100 100"
          preserveAspectRatio="none"
          aria-hidden="true"
          focusable="false"
        >
          {phase === 'defend' &&
            Object.entries(layout.slots).map(([slotId, slot]) => (
              <path
                key={slotId}
                d={toSvgPathData(slot.guide)}
                fill="none"
                stroke={PALETTE.neutral.dark}
                strokeWidth={2.5}
                strokeDasharray="2 8"
                strokeLinecap="round"
                vectorEffect="non-scaling-stroke"
                data-guide={slotId}
              />
            ))}
          {showTrail && assetMotion && (
            <path
              key={step?.key}
              d={toSvgPathData(assetMotion.trail)}
              fill="none"
              stroke={isRecoveryTrail ? PALETTE.safe.line : PALETTE.danger.line}
              strokeWidth={2.5}
              strokeDasharray={isRecoveryTrail ? undefined : '8 8'}
              strokeLinecap="round"
              vectorEffect="non-scaling-stroke"
              className={isRecoveryTrail ? undefined : 'animate-flow motion-reduce:animate-none'}
              data-trail={isRecoveryTrail ? 'recovery' : (step?.outcome ?? 'normal')}
            />
          )}
        </svg>

        {scenario.nodes.map((node) => {
          const point = layout.nodes[node.id];
          if (!point) return null;
          const target: PopupTarget = { kind: 'node', id: node.id };
          return (
            <StageNode
              key={node.id}
              node={node}
              point={point}
              size={metrics.nodeSize}
              status={statuses.nodes[node.id] ?? 'normal'}
              shakeKey={activeImpact?.shakenNodeIds.includes(node.id) ? impactKey : null}
              reducedMotion={reducedMotion}
              isPopupOpen={isSameTarget(popup, target)}
              popupId={popupId}
              onClick={(trigger) => onTogglePopup(target, trigger)}
            />
          );
        })}

        {showSlots &&
          scenario.defenseSlots.map((slot) => {
            const slotLayout = layout.slots[slot.id];
            if (!slotLayout) return null;
            const target: PopupTarget = { kind: 'slot', id: slot.id };
            return (
              <DefenseSlot
                key={slot.id}
                slot={slot}
                targetLabel={nodeLabel(slot.targetNode)}
                option={optionOf(slot.id)}
                status={statuses.slots[slot.id] ?? 'normal'}
                point={slotLayout.point}
                size={metrics.slotSize}
                tagPlacement={slotLayout.tag}
                phase={phase}
                impact={
                  activeImpact?.bouncedSlotIds.includes(slot.id)
                    ? 'bounce'
                    : activeImpact?.shakenSlotIds.includes(slot.id)
                      ? 'shake'
                      : null
                }
                reducedMotion={reducedMotion}
                isPopupOpen={isSameTarget(popup, target)}
                popupId={popupId}
                onPick={() => onPickSlot(slot.id)}
                onOpenTerm={(trigger) => onTogglePopup(target, trigger)}
              />
            );
          })}

        {step &&
          assetCopies.map((copy, index) => (
            <MovingAsset
              // ステップが変わるたびに作り直す。群れ（ADR-022）の2つ目以降も同じように作り直すよう、番号を付ける
              key={`${step.key}:asset:${index}`}
              asset={step.asset}
              status={statuses.asset}
              motionPath={copy.motion}
              size={metrics.assetSize * copy.scale}
              mode={progress === 'idle' ? 'idle' : reducedMotion ? 'fade' : 'move'}
              durationMs={travelMs}
              onArrive={index === assetCopies.length - 1 ? () => onArrive(step.key) : undefined}
            />
          ))}

        {step && gesture && gesturePlacement && (
          <StepGesture
            // 同じ親の下のアセットと key が重なると、React が前のステップの要素を消し損ねるため、頭に目印を付ける
            key={`gesture:${step.key}`}
            type={gesture.type}
            nodeId={gesture.nodeId}
            placement={gesturePlacement}
            size={metrics.gestureSize}
            typingDurationMs={travelMs * GESTURE_PRELUDE_SHARE}
            reducedMotion={reducedMotion}
          />
        )}

        {activeImpact?.rings.map(({ kind, target }) => {
          // スロットの位置はスロットを出すフェーズ（防御配置・検証）でだけ使う
          const point = target.type === 'node' ? layout.nodes[target.id] : showSlots ? layout.slots[target.id]?.point : undefined;
          if (!point) return null;
          return (
            <ImpactRing
              key={`${impactKey}:${target.type}:${target.id}`}
              kind={kind}
              point={point}
              size={target.type === 'node' ? metrics.nodeSize : metrics.slotSize}
              reducedMotion={reducedMotion}
              onEnd={endImpact}
            />
          );
        })}

        {popupContent && (
          <TermPopup
            id={popupId}
            title={popupContent.title}
            body={popupContent.body}
            placement={getPopupPlacement(popupContent.point, popupContent.size, layout)}
            trigger={popupTrigger}
            onClose={onClosePopup}
          />
        )}
      </div>
    </section>
  );
}
