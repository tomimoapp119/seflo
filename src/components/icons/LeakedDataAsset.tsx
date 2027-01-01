import { FINE_STROKE_WIDTH, IconFrame, StatusBadge } from './IconFrame.tsx';
import { PALETTE } from './palette.ts';
import type { StatusIconProps } from './types.ts';

/**
 * 持ち出された情報（顧客情報の書類の束）
 *
 * 人の形の印で「人についての情報（顧客情報）」であることを示す。社内サーバーの金庫（VaultServerIcon）から
 * 持ち出される書類と同じ形にし、「金庫の中身が外へ出た」とつながって見えるようにする（ADR-013）。
 * 状態ごとの見た目:
 * - normal：白い書類と青い印
 * - danger：書類を赤みにし、危険の目印を付ける
 * - protected：灰色にして無効化を示し、防御の目印を付ける
 */
export function LeakedDataAsset({ status = 'normal', className, title }: StatusIconProps) {
  const sheetFill = { normal: PALETTE.paper, danger: PALETTE.danger.pale, protected: PALETTE.neutral.pale }[status];
  const mark = {
    normal: { fill: PALETTE.brand.fill, line: PALETTE.brand.line },
    danger: { fill: PALETTE.danger.fill, line: PALETTE.danger.line },
    protected: { fill: PALETTE.neutral.fill, line: PALETTE.neutral.dark },
  }[status];

  return (
    <IconFrame status={status} className={className} title={title}>
      {/* 後ろの書類（束になっていることを示す） */}
      <rect x="34" y="16" width="56" height="74" rx="6" fill={sheetFill} transform="rotate(10 62 53)" />
      {/* 前の書類 */}
      <rect x="22" y="26" width="56" height="78" rx="6" fill={sheetFill} />
      {/* 顧客情報の印（人の形） */}
      <circle cx="38" cy="47" r="7" fill={mark.fill} stroke={mark.line} strokeWidth={FINE_STROKE_WIDTH} />
      <path
        d="M27 67 C27 59.5 31.5 56.5 38 56.5 C44.5 56.5 49 59.5 49 67 Z"
        fill={mark.fill}
        stroke={mark.line}
        strokeWidth={FINE_STROKE_WIDTH}
      />
      {/* 情報の行 */}
      <path d="M55 45 H69 M55 55 H69 M31 80 H69 M31 91 H61" stroke={mark.line} strokeWidth={FINE_STROKE_WIDTH} />
      <StatusBadge status={status} />
    </IconFrame>
  );
}
