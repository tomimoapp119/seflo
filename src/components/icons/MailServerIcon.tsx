import { FINE_STROKE_WIDTH, GroundShadow, IconFrame, StatusBadge } from './IconFrame.tsx';
import { PALETTE } from './palette.ts';
import type { IconStatus, StatusIconProps } from './types.ts';

/**
 * 会社のメールサーバー（外から届くメールを受け取り、社員の受信箱へ配る：ADR-017）
 *
 * 設計意図:
 * - 社内サーバー（VaultServerIcon）と同じ筐体にして「会社の機器」であることをそろえ、前面を金庫ではなく
 *   大きな封筒にして「メールを扱う機器」だと見分けられるようにする
 * - 偽メールを受け入れてしまったときは、封筒を赤みにし、受信箱へ送り出す赤い破線を出す。
 *   「このサーバーが偽メールを通してしまった」ことを、色だけでなく線の形でも示す
 *
 * 状態ごとの見た目:
 * - normal：青い封筒。ランプは青
 * - danger（偽メールを通してしまった）：封筒が赤みになり、右へ送り出す破線が伸びる。ランプは赤
 * - protected（偽メールを受け取らなかった）：封筒が空の白になる。ランプは緑
 */
export function MailServerIcon({ status = 'normal', className, title }: StatusIconProps) {
  const ledFill = { normal: PALETTE.brand.fill, danger: PALETTE.danger.fill, protected: PALETTE.safe.fill }[status];

  return (
    <IconFrame status={status} className={className} title={title}>
      <GroundShadow />
      {/* 筐体 */}
      <rect x="24" y="14" width="72" height="92" rx="8" fill={PALETTE.neutral.fill} />
      {/* ラック（上段2つ） */}
      <rect x="32" y="22" width="56" height="10" rx="3" fill={PALETTE.paper} strokeWidth={FINE_STROKE_WIDTH} />
      <rect x="32" y="36" width="56" height="10" rx="3" fill={PALETTE.paper} strokeWidth={FINE_STROKE_WIDTH} />
      <path d="M38 27 H60 M38 41 H60" strokeWidth={FINE_STROKE_WIDTH} />
      <circle cx="80" cy="27" r="2.8" fill={ledFill} stroke="none" data-led={status} />
      <circle cx="80" cy="41" r="2.8" fill={ledFill} stroke="none" />
      <MailSlot status={status} />
      <StatusBadge status={status} />
    </IconFrame>
  );
}

function MailSlot({ status }: { status: IconStatus }) {
  const envelopeFill = { normal: PALETTE.brand.pale, danger: PALETTE.danger.pale, protected: PALETTE.paper }[status];
  const envelopeLine = status === 'danger' ? PALETTE.danger.line : PALETTE.ink;

  return (
    <g data-mail={status}>
      {/* 前面の封筒（扱っているメール） */}
      <rect x="33" y="56" width="54" height="38" rx="4" fill={envelopeFill} stroke={envelopeLine} />
      <path d="M36 59.5 L60 77 L84 59.5" stroke={envelopeLine} strokeWidth={FINE_STROKE_WIDTH} />
      {/* 受信箱へ送り出す破線（偽メールを通してしまったときだけ） */}
      {status === 'danger' && (
        <path
          d="M90 68 L114 64 M90 82 L114 86"
          stroke={PALETTE.danger.fill}
          strokeWidth={FINE_STROKE_WIDTH}
          strokeDasharray="4 5"
          data-mail-forward="true"
        />
      )}
    </g>
  );
}
