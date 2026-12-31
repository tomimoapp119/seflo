import { useId } from 'react';
import type { Phase, StepOutcome } from '../../domain/scenarioPlayer.ts';
import type { Scenario } from '../../schemas/scenario.ts';
import { PALETTE } from '../icons/palette.ts';
import { DefenseSlot } from './DefenseSlot.tsx';
import { ImpactRing } from './ImpactRing.tsx';
import { MovingAsset } from './MovingAsset.tsx';
import { StageNode } from './StageNode.tsx';
import { TermPopup } from './TermPopup.tsx';
import { getAssetMotion, getPopupPlacement, toSvgPathData, type StageLayout } from './stageGeometry.ts';
import type { StageStatuses, StepImpact, StepProgress } from './stageStatus.ts';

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
 * - 攻撃の通信は赤い破線（流れる向きに動く）、防御は実線の枠と緑の目印で描き、色だけに頼らない（要件定義書 4.3）
 * - アセットが着いた瞬間の演出（衝撃波・揺れ・弾み）は、どこに出すかを stageStatus.ts の getStepImpact が決め、
 *   ここは輪を描いて、ノード・スロットへ動きを渡すだけにする（ADR-010）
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
  const showTrail = assetMotion !== null && progress !== 'idle';
  // 演出は表示中のステップに対してだけ出す（step が無ければ出さない）
  const activeImpact = step ? impact : null;
  const impactKey = step?.key ?? '';
  const endImpact = () => onImpactEnd(impactKey);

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
              stroke={PALETTE.danger.line}
              strokeWidth={2.5}
              strokeDasharray="8 8"
              strokeLinecap="round"
              vectorEffect="non-scaling-stroke"
              className="animate-flow motion-reduce:animate-none"
              data-trail={step?.outcome ?? 'normal'}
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

        {step && assetMotion && (
          <MovingAsset
            key={step.key}
            asset={step.asset}
            status={statuses.asset}
            motionPath={assetMotion}
            size={metrics.assetSize}
            mode={progress === 'idle' ? 'idle' : reducedMotion ? 'fade' : 'move'}
            durationMs={travelMs}
            onArrive={() => onArrive(step.key)}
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
