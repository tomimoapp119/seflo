import { CrackLine, FINE_STROKE_WIDTH, IconFrame, StatusBadge } from './IconFrame.tsx';
import { PALETTE } from './palette.ts';
import type { StatusIconProps } from './types.ts';

/**
 * 通信の暗号化（TLS）の防御パーツ（通り道の中を運ばれる封筒と、錠前：ADR-017）
 *
 * 設計意図:
 * - 「サーバーの間でメールを送る途中を、外から読めないようにする」ことを、筒（通り道）の中の封筒と錠前で示す。
 *   錠前は通り道に付け、封筒そのもの（差出人が本物か）には付けない。暗号化が守るのは途中の道だけだと、形でも示すため
 * - 送信元の認証（封筒と証明の印）と見分けられるよう、印ではなく錠前を描く
 * - 防御パーツの共通の見た目に合わせる（作動中は背後が光り、突破されると灰色になってひびが入る）
 *
 * 状態ごとの見た目:
 * - normal：水色の通り道と青い錠前
 * - protected：背後に光（作動中）
 * - danger：通り道と錠前が灰色になり、ひびが入る（突破された）
 */
export function TlsEncryptionIcon({ status = 'normal', className, title }: StatusIconProps) {
  const isBroken = status === 'danger';
  const tubeFill = isBroken ? PALETTE.neutral.pale : PALETTE.info.pale;
  const tubeLine = isBroken ? PALETTE.neutral.dark : PALETTE.info.line;
  const lockFill = isBroken ? PALETTE.neutral.fill : PALETTE.brand.fill;
  const lockLine = isBroken ? PALETTE.neutral.dark : PALETTE.brand.line;

  return (
    <IconFrame status={status} className={className} title={title}>
      {status === 'protected' && <circle cx="60" cy="64" r="44" fill={PALETTE.safe.pale} stroke="none" data-glow="true" />}
      {/* 通り道（筒） */}
      <rect x="4" y="42" width="112" height="42" rx="21" fill={tubeFill} stroke={tubeLine} data-tunnel="true" />
      {/* 運ばれる封筒 */}
      <rect x="18" y="49" width="46" height="28" rx="4" fill={PALETTE.paper} />
      <path d="M20.5 52 L41 66 L61.5 52" strokeWidth={FINE_STROKE_WIDTH} />
      {/* 錠前 */}
      <path d="M79 64 V55 C79 45 99 45 99 55 V64" stroke={lockLine} />
      <rect x="72" y="62" width="34" height="30" rx="5" fill={lockFill} stroke={lockLine} />
      <circle cx="89" cy="74" r="3.5" fill={PALETTE.paper} stroke="none" />
      <path d="M89 77 V84" stroke={PALETTE.paper} strokeWidth={FINE_STROKE_WIDTH} />
      {isBroken && <CrackLine d="M90 40 L84 52 L93 62 L85 76 L89 90" />}
      <StatusBadge status={status} />
    </IconFrame>
  );
}
