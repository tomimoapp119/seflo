import { motion } from 'motion/react';
import type { StagePoint } from './stageGeometry.ts';

/**
 * アセットが着いた瞬間に1回だけ広がって消える輪（衝撃波・警告）
 *
 * 設計意図:
 * - ブロック（kind="blocked"）は緑の実線、被害（kind="damaged"）は赤の破線で描く。防御＝実線・攻撃＝破線の
 *   使い分け（要件定義書 4.3）に合わせ、色だけに頼らない
 * - 元に戻った（kind="restored"：復旧のステップ。ADR-020）は、守れた結果なのでブロックと同じ緑の実線にする。
 *   輪が出る場所（スロットかノードか）と、ノードの守られた目印（緑の盾）で、防いだ場面と見分けられる
 * - 輪が消えたら onEnd で知らせる。結果パネルはこの合図を待って出す（衝撃波を見る前に、結果パネルへの
 *   フォーカス移動でステージが画面外へスクロールしないようにするため：ADR-010）
 * - OS で「動きを減らす」が有効なら、輪を広げずにその場でフェードアウトだけさせる（要件定義書 4.3）
 * - 中が空いた輪なので、ノードの表情や目印を隠さない。装飾扱い（読み上げ対象外）。何が起きたかは解説文で伝える
 */

/** 輪が広がって消えるまでの時間（秒）。1.5x でもステップの残り時間（約0.7秒）に収まる長さにする */
export const IMPACT_DURATION_S = 0.6;

interface ImpactRingProps {
  kind: 'blocked' | 'damaged' | 'restored';
  point: StagePoint;
  /** 輪の最初の直径（ステージの幅に対する割合）。対象のノード・スロットと同じ大きさを渡す */
  size: number;
  reducedMotion: boolean;
  onEnd: () => void;
}

export function ImpactRing({ kind, point, size, reducedMotion, onEnd }: ImpactRingProps) {
  const lineClass = kind === 'damaged' ? 'border-dashed border-red-500' : 'border-solid border-emerald-500';
  return (
    <motion.span
      aria-hidden="true"
      className={`pointer-events-none absolute z-[15] aspect-square -translate-x-1/2 -translate-y-1/2 rounded-full border-4 ${lineClass}`}
      style={{ left: `${point.x}%`, top: `${point.y}%`, width: `${size * 100}%` }}
      initial={{ scale: reducedMotion ? 1.3 : 0.7, opacity: 0.95 }}
      animate={{ scale: reducedMotion ? 1.3 : 1.9, opacity: 0 }}
      transition={{ duration: IMPACT_DURATION_S, ease: 'easeOut' }}
      onAnimationComplete={onEnd}
      data-impact={kind}
    />
  );
}
