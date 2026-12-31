import { motion } from 'motion/react';
import type { ScenarioNode } from '../../schemas/scenario.ts';
import { NODE_ICONS } from '../icons/registry.ts';
import type { IconStatus } from '../icons/types.ts';
import type { StagePoint } from './stageGeometry.ts';

/**
 * ステージ上のノード（攻撃者・社員のPC・社内サーバー等）
 *
 * 設計意図:
 * - ノードは button 要素にし、押すと用語ポップアップを開く（要件定義書 3.2 B・4.3 改訂）。
 *   読み上げ用の名前は、画面に見えている名前（label）と同じにする
 * - 位置はステージの % 座標、大きさはステージの幅に対する割合で決める（stageGeometry.ts と同じ前提）
 * - イラストの中心をノードの座標に合わせ、名前はイラストの下に置く。通信線がイラストの中心へ向かうようにするため
 * - 被害を受けた瞬間（shakeKey が渡されたとき）はイラストを小さく左右に揺らす（ADR-010）。揺れはイラストだけに付け、
 *   名前の文字は揺らさない（読みにくくなるため）。OS で「動きを減らす」が有効なら揺らさない
 */

/** 揺れの幅（イラストの幅に対する %）。往復しながら小さくして止める */
const SHAKE_X = ['0%', '-7%', '7%', '-5%', '5%', '-2%', '0%'];
const SHAKE_DURATION_S = 0.5;

interface StageNodeProps {
  node: ScenarioNode;
  point: StagePoint;
  /** 一辺の長さ（ステージの幅に対する割合） */
  size: number;
  status: IconStatus;
  /** 揺らすきっかけ（ステップの key）。揺らさないときは null */
  shakeKey: string | null;
  reducedMotion: boolean;
  isPopupOpen: boolean;
  popupId: string;
  onClick: (trigger: HTMLElement) => void;
}

export function StageNode({
  node,
  point,
  size,
  status,
  shakeKey,
  reducedMotion,
  isPopupOpen,
  popupId,
  onClick,
}: StageNodeProps) {
  const Icon = NODE_ICONS[node.type];
  const shouldShake = shakeKey !== null && !reducedMotion;

  return (
    <button
      type="button"
      className="group absolute z-10 aspect-square -translate-x-1/2 -translate-y-1/2 rounded-2xl focus-visible:outline-3 focus-visible:outline-offset-4 focus-visible:outline-blue-700"
      style={{ left: `${point.x}%`, top: `${point.y}%`, width: `${size * 100}%` }}
      aria-haspopup="dialog"
      aria-expanded={isPopupOpen}
      aria-controls={isPopupOpen ? popupId : undefined}
      data-node={node.id}
      data-status={status}
      onClick={(event) => onClick(event.currentTarget)}
    >
      <motion.span
        key={shouldShake ? shakeKey : 'still'}
        className="block size-full"
        animate={shouldShake ? { x: SHAKE_X } : undefined}
        transition={{ duration: SHAKE_DURATION_S, ease: 'easeOut' }}
        data-shake={shouldShake ? 'true' : undefined}
      >
        <Icon
          status={status}
          className="size-full transition-transform duration-200 group-hover:scale-105 motion-reduce:transition-none"
        />
      </motion.span>
      <span className="absolute top-full left-1/2 mt-0.5 w-max max-w-40 -translate-x-1/2 rounded-md bg-white/90 px-2 py-0.5 text-center text-xs font-bold text-slate-900 group-hover:underline md:text-sm">
        {node.label}
      </span>
    </button>
  );
}
