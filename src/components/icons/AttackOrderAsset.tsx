import { BOLD_STROKE_WIDTH, FINE_STROKE_WIDTH, IconFrame, StatusBadge } from './IconFrame.tsx';
import { PALETTE } from './palette.ts';
import type { StatusIconProps } from './types.ts';

/**
 * 攻撃者が、乗っ取った機器の群れへ送る指令（狙う先の照準：ADR-022）
 *
 * 設計意図:
 * - 札に照準（二重の丸と十字）を描き、「この的を一斉に狙え」という指令だと分かるようにする。文字は描かない
 * - 防御の色（青・緑）と見分けられるよう、ふだんは注意の色、攻撃が通ったときは赤、止められたときは灰色にする
 *
 * 状態ごとの見た目:
 * - normal：白い札と、注意の色の照準
 * - danger：札が赤みになり、照準が赤になる（脅威の強調）
 * - protected：照準が灰色になる（無効化された）
 */
export function AttackOrderAsset({ status = 'normal', className, title }: StatusIconProps) {
  const cardFill = { normal: PALETTE.paper, danger: PALETTE.danger.pale, protected: PALETTE.neutral.pale }[status];
  const mark = { normal: PALETTE.warning.line, danger: PALETTE.danger.line, protected: PALETTE.neutral.dark }[status];

  return (
    <IconFrame status={status} className={className} title={title}>
      {/* 指令の札 */}
      <rect x="12" y="20" width="96" height="84" rx="10" fill={cardFill} />
      <g stroke={mark} data-order-target={status}>
        <circle cx="58" cy="64" r="26" strokeWidth={BOLD_STROKE_WIDTH} />
        <circle cx="58" cy="64" r="13" strokeWidth={FINE_STROKE_WIDTH} />
        <circle cx="58" cy="64" r="4" fill={mark} stroke="none" />
        <path d="M58 30 V44 M58 84 V98 M24 64 H38 M78 64 H92" strokeWidth={BOLD_STROKE_WIDTH} />
      </g>
      <StatusBadge status={status} />
    </IconFrame>
  );
}
