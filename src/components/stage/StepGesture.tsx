import { motion } from 'motion/react';
import type { GestureType } from '../../schemas/scenario.ts';
import { GESTURE_VISUALS } from '../icons/registry.ts';
import type { GestureTail } from '../icons/types.ts';
import type { GesturePlacement, GestureSide } from './stageGeometry.ts';

/**
 * ステップの初めに、出発するノードの横で見せるしぐさの吹き出し（偽のログイン画面への入力など：ADR-013）
 *
 * 設計意図:
 * - どこに出すかは stageGeometry.ts の getGesturePlacement、いつ出すかは stageStatus.ts の getStepGesture が決め、
 *   ここは置いて動かすだけにする（ADR-009 の責務の分け方に合わせる）
 * - 吹き出しのしっぽは、しぐさをしているノードへ向ける
 * - ふわっと拡大して出し、中の入力のしぐさは typingDurationMs の間に終える。アセットはこの間だけ出発点で待つ
 * - OS で「動きを減らす」が有効なら、拡大も入力の動きもせず、入力し終えた姿をフェードだけで出す（要件定義書 4.3）
 * - 装飾扱い（読み上げ対象外）・押せない。何が起きたかは解説文（aria-live）で伝える
 * - ノード（z-10）・着いた瞬間の輪（z-15）より手前、用語ポップアップ（z-30）より奥に置く
 */

/** 吹き出しが現れるまでの時間（秒） */
const POP_DURATION_S = 0.15;

const TAIL_OF_SIDE: Record<GestureSide, GestureTail> = {
  above: 'bottom',
  below: 'top',
  left: 'right',
  right: 'left',
};

interface StepGestureProps {
  type: GestureType;
  nodeId: string;
  placement: GesturePlacement;
  /** 一辺の長さ（ステージの幅に対する割合） */
  size: number;
  /** 入力のしぐさに使える時間（ミリ秒）。アセットが出発点で待つ時間と同じ */
  typingDurationMs: number;
  reducedMotion: boolean;
}

export function StepGesture({ type, nodeId, placement, size, typingDurationMs, reducedMotion }: StepGestureProps) {
  const Visual = GESTURE_VISUALS[type];
  // 入力のしぐさは、吹き出しが現れる時間を差し引いた残りに収め、アセットが出発する前に終える
  const playDurationS = Math.max(typingDurationMs / 1000 - POP_DURATION_S, 0);

  return (
    <motion.div
      className="pointer-events-none absolute z-20 aspect-square -translate-x-1/2 -translate-y-1/2"
      style={{ left: `${placement.center.x}%`, top: `${placement.center.y}%`, width: `${size * 100}%` }}
      initial={reducedMotion ? { opacity: 0 } : { opacity: 0, scale: 0.6 }}
      animate={reducedMotion ? { opacity: 1 } : { opacity: 1, scale: 1 }}
      transition={{ duration: POP_DURATION_S, ease: 'easeOut' }}
      data-step-gesture={type}
      data-gesture-node={nodeId}
      data-side={placement.side}
    >
      <Visual
        tail={TAIL_OF_SIDE[placement.side]}
        playDurationS={reducedMotion ? null : playDurationS}
        className="size-full drop-shadow-sm"
      />
    </motion.div>
  );
}
