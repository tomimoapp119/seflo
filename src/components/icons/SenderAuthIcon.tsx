import { BOLD_STROKE_WIDTH, CrackLine, FINE_STROKE_WIDTH, IconFrame, StatusBadge } from './IconFrame.tsx';
import { PALETTE } from './palette.ts';
import type { StatusIconProps } from './types.ts';

/**
 * 送信元の認証の防御パーツ（SPF・DKIM・DMARC：封筒と、本物の証明の印：ADR-017）
 *
 * 設計意図:
 * - 「届いたメールが、名乗ったドメインから本当に送られたかを確かめる」ことを、封筒に付いた証明の印（リボン付きの丸）で示す
 * - 暗号化（封筒と錠前）と見分けられるよう、錠前ではなく証明の印を描く
 * - 防御パーツの共通の見た目に合わせる（作動中は背後が光り、突破されると灰色になってひびが入る）
 *
 * 状態ごとの見た目:
 * - normal：青い封筒と緑の印
 * - protected：背後に光（作動中）
 * - danger：印が灰色になり、ひびが入る（突破された）
 */
export function SenderAuthIcon({ status = 'normal', className, title }: StatusIconProps) {
  const isBroken = status === 'danger';
  const sealFill = isBroken ? PALETTE.neutral.fill : PALETTE.safe.fill;
  const sealLine = isBroken ? PALETTE.neutral.dark : PALETTE.safe.line;

  return (
    <IconFrame status={status} className={className} title={title}>
      {status === 'protected' && <circle cx="58" cy="64" r="44" fill={PALETTE.safe.pale} stroke="none" data-glow="true" />}
      {/* 封筒 */}
      <rect x="10" y="28" width="76" height="54" rx="6" fill={PALETTE.brand.pale} stroke={PALETTE.brand.line} />
      <path d="M13 32 L48 57 L83 32" stroke={PALETTE.brand.line} />
      {/* 証明の印（リボンと丸） */}
      <path d="M72 92 L66 112 L75 107 L80 114 L84 96 Z" fill={sealFill} stroke={sealLine} strokeWidth={FINE_STROKE_WIDTH} />
      <path d="M92 92 L98 112 L89 107 L84 114 L80 96 Z" fill={sealFill} stroke={sealLine} strokeWidth={FINE_STROKE_WIDTH} />
      <circle cx="82" cy="80" r="20" fill={sealFill} stroke={sealLine} data-seal="true" />
      {isBroken ? (
        <CrackLine d="M84 58 L78 70 L87 79 L79 90 L83 100" />
      ) : (
        <path d="M73 80 L79.5 86.5 L92 73" stroke={PALETTE.paper} strokeWidth={BOLD_STROKE_WIDTH} />
      )}
      <StatusBadge status={status} />
    </IconFrame>
  );
}
