import { FINE_STROKE_WIDTH, IconFrame, StatusBadge } from './IconFrame.tsx';
import { PALETTE } from './palette.ts';
import type { StatusIconProps } from './types.ts';

/**
 * 振込のお金（偽の振込先へ送られてしまうお金：ADR-017）
 *
 * 設計意図:
 * - お札2枚と硬貨で「お金」と分かる形にする。金額や通貨の記号などの文字は描かない
 *   （SVG に文字を描くと、端末の文字の形で崩れるため。確認コードの丸と同じ考え方）
 * - お札に緑は使わない。緑は「防御・安全」の色のため、攻撃者へ渡ってしまうものには使わない（ADR-005）
 *
 * 状態ごとの見た目（盗まれた鍵・通行証と同じ考え方）:
 * - normal：薄いオレンジのお札と金色の硬貨
 * - danger：お札を赤みにし、危険の目印を付ける
 * - protected：灰色にして無効化を示し、防御の目印を付ける
 */
export function PaymentAsset({ status = 'normal', className, title }: StatusIconProps) {
  const isVoid = status === 'protected';
  const note = {
    normal: { fill: PALETTE.warning.pale, line: PALETTE.warning.line },
    danger: { fill: PALETTE.danger.pale, line: PALETTE.danger.line },
    protected: { fill: PALETTE.neutral.pale, line: PALETTE.neutral.dark },
  }[status];

  return (
    <IconFrame status={status} className={className} title={title}>
      {/* 後ろのお札（束になっていることを示す） */}
      <rect x="28" y="24" width="80" height="46" rx="6" fill={note.fill} transform="rotate(-8 68 47)" />
      {/* 前のお札 */}
      <rect x="12" y="40" width="82" height="48" rx="6" fill={note.fill} data-banknote="true" />
      <rect x="18" y="46" width="70" height="36" rx="3" stroke={note.line} strokeWidth={FINE_STROKE_WIDTH} />
      <circle cx="53" cy="64" r="10" stroke={note.line} strokeWidth={FINE_STROKE_WIDTH} />
      {/* 硬貨 */}
      <circle cx="90" cy="92" r="16" fill={isVoid ? PALETTE.neutral.fill : PALETTE.gold} data-coin="true" />
      <circle cx="90" cy="92" r="9.5" strokeWidth={FINE_STROKE_WIDTH} />
      <StatusBadge status={status} />
    </IconFrame>
  );
}
