import { FINE_STROKE_WIDTH, IconFrame, StatusBadge } from './IconFrame.tsx';
import { PALETTE } from './palette.ts';
import type { StatusIconProps } from './types.ts';

/**
 * 身代金を求める脅迫文（ランサムウェアの最後に、攻撃者が残す知らせ：ADR-020）
 *
 * 設計意図:
 * - 紙に、文字の代わりの行と、お金の硬貨を描き、「お金を払えと求める紙」だと分かるようにする。
 *   本物の脅迫文の文面は描かない（文字は描かない）。振込のお金（PaymentAsset）と見分けられるよう、お札は描かない
 * - 攻撃者から届くものなので、安全の色（緑）は使わない
 *
 * 状態ごとの見た目:
 * - normal：白い紙と金色の硬貨
 * - danger：紙が赤みになる（脅威の強調）
 * - protected：全体が灰色になる（無効化された）
 */
export function RansomNoteAsset({ status = 'normal', className, title }: StatusIconProps) {
  const paperFill = { normal: PALETTE.paper, danger: PALETTE.danger.pale, protected: PALETTE.neutral.pale }[status];
  const lineColor = { normal: PALETTE.ink, danger: PALETTE.danger.line, protected: PALETTE.neutral.dark }[status];
  const coinFill = status === 'protected' ? PALETTE.neutral.fill : PALETTE.gold;

  return (
    <IconFrame status={status} className={className} title={title}>
      {/* 少し傾いた紙 */}
      <g transform="rotate(-6 56 62)" data-note={status}>
        <rect x="18" y="18" width="70" height="88" rx="6" fill={paperFill} stroke={lineColor} />
        {/* 文面の代わりの行 */}
        <path d="M28 34 H76 M28 45 H76 M28 56 H64" stroke={lineColor} strokeWidth={FINE_STROKE_WIDTH} />
        {/* 求めるお金（硬貨） */}
        <circle cx="52" cy="82" r="13" fill={coinFill} stroke={lineColor} />
        <circle cx="52" cy="82" r="7" stroke={lineColor} strokeWidth={FINE_STROKE_WIDTH} />
      </g>
      <StatusBadge status={status} />
    </IconFrame>
  );
}
