import { motion } from 'motion/react';
import type { AssetType } from '../../schemas/scenario.ts';
import { ASSET_ICONS } from '../icons/registry.ts';
import type { IconStatus } from '../icons/types.ts';
import type { AssetMotion } from './stageGeometry.ts';

/**
 * ステップごとに from から to へ移動するアセット（偽メール・盗まれた鍵）
 *
 * 設計意図:
 * - 経路の点（キーフレーム）と時刻は stageGeometry.ts で計算し、ここでは Motion に渡すだけにする
 * - ステップが変わるたびに呼び出し側で key を変えて作り直し、毎回出発点からアニメーションさせる
 * - 移動が終わったら onArrive で知らせる。イラストの状態切り替えと結果パネルの表示は、この合図を待つ。
 *   一斉に押し寄せるステップ（ADR-022）で何個も描くときは、最後に着く1つにだけ渡す（合図を1回にするため）
 * - OS で「動きを減らす」が有効なら移動を省略し、止まる位置でフェードインさせる（要件定義書 4.3）
 * - 再生前（idle）は出発点で待たせる。押す前に動き出して、最初の動きを見逃さないようにするため
 * - 装飾扱い（読み上げ対象外）。何が起きたかは解説文（aria-live）で伝える
 * - ノード・スロットより奥に描く。着いたアセットがノードの目印（ギザギザ・盾）を隠さないようにするため。
 *   すり抜けのときは、防御パーツの裏を通り抜けるように見える
 */

/** 「動きを減らす」設定のときのフェードの時間（秒） */
const FADE_DURATION_S = 0.3;

interface MovingAssetProps {
  asset: AssetType;
  status: IconStatus;
  motionPath: AssetMotion;
  /** 一辺の長さ（ステージの幅に対する割合） */
  size: number;
  mode: 'idle' | 'move' | 'fade';
  durationMs: number;
  /** 着いた合図（群れの2つ目以降のように、合図を出さないアセットでは省く） */
  onArrive?: () => void;
}

export function MovingAsset({ asset, status, motionPath, size, mode, durationMs, onArrive }: MovingAssetProps) {
  const Icon = ASSET_ICONS[asset];
  const first = motionPath.points[0];
  const last = motionPath.points[motionPath.points.length - 1];
  if (!first || !last) return null;

  const className = 'pointer-events-none absolute z-[5] aspect-square -translate-x-1/2 -translate-y-1/2';
  const width = `${size * 100}%`;
  const icon = <Icon status={status} className="size-full drop-shadow-sm" />;

  if (mode === 'idle') {
    return (
      <div className={className} style={{ left: `${first.x}%`, top: `${first.y}%`, width }} data-asset={asset} data-motion="idle">
        {icon}
      </div>
    );
  }

  if (mode === 'fade') {
    return (
      <motion.div
        className={className}
        style={{ left: `${last.x}%`, top: `${last.y}%`, width }}
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ duration: FADE_DURATION_S }}
        onAnimationComplete={onArrive}
        data-asset={asset}
        data-motion="fade"
      >
        {icon}
      </motion.div>
    );
  }

  return (
    <motion.div
      className={className}
      style={{ width }}
      initial={{ left: `${first.x}%`, top: `${first.y}%` }}
      animate={{
        left: motionPath.points.map((point) => `${point.x}%`),
        top: motionPath.points.map((point) => `${point.y}%`),
      }}
      transition={{ duration: durationMs / 1000, times: [...motionPath.times], ease: 'linear' }}
      onAnimationComplete={onArrive}
      data-asset={asset}
      data-motion="move"
    >
      {icon}
    </motion.div>
  );
}
