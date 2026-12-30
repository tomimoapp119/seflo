import { BOLD_STROKE_WIDTH, CrackLine, FINE_STROKE_WIDTH, IconFrame, StatusBadge, shieldPath } from './IconFrame.tsx';
import { PALETTE } from './palette.ts';
import type { StatusIconProps } from './types.ts';

/**
 * 多要素認証（MFA）の防御パーツ（スマホと盾）
 *
 * スマホ画面の「承認」ボタンと盾で、「手元のスマホで承認する防御」であることを示す。
 * 状態ごとの見た目:
 * - normal：緑の盾
 * - protected：盾の背後に光（作動中）
 * - danger：盾が灰色になり、ひびが入る（突破された）
 */
export function MfaShieldIcon({ status = 'normal', className, title }: StatusIconProps) {
  const isBroken = status === 'danger';

  return (
    <IconFrame status={status} className={className} title={title}>
      {status === 'protected' && <circle cx="82" cy="76" r="32" fill={PALETTE.safe.pale} stroke="none" data-glow="true" />}
      {/* スマホ */}
      <rect x="22" y="12" width="46" height="84" rx="9" fill={PALETTE.paper} />
      <rect x="28" y="22" width="34" height="60" rx="4" fill={PALETTE.info.pale} strokeWidth={FINE_STROKE_WIDTH} />
      <path d="M40 17 H50" strokeWidth={FINE_STROKE_WIDTH} />
      <circle cx="45" cy="89" r="2.5" strokeWidth={FINE_STROKE_WIDTH} />
      {/* 画面：本人のアイコンと「承認」ボタン */}
      <circle cx="45" cy="36" r="6" fill={PALETTE.brand.pale} strokeWidth={FINE_STROKE_WIDTH} />
      <path d="M36 51 C36 46 40 44 45 44 C50 44 54 46 54 51" strokeWidth={FINE_STROKE_WIDTH} />
      <rect x="32" y="58" width="26" height="12" rx="6" fill={PALETTE.safe.fill} stroke={PALETTE.safe.line} strokeWidth={FINE_STROKE_WIDTH} />
      <path d="M39.5 64 L43.5 67.5 L50.5 61" stroke={PALETTE.paper} strokeWidth={FINE_STROKE_WIDTH} />
      {/* 盾 */}
      <path
        d={shieldPath(82, 74, 20)}
        fill={isBroken ? PALETTE.neutral.fill : PALETTE.safe.fill}
        stroke={isBroken ? PALETTE.neutral.dark : PALETTE.safe.line}
      />
      {isBroken ? (
        <CrackLine d="M84 52 L78 64 L87 73 L79 85 L83 96" />
      ) : (
        <path d="M72 75 L79 82 L92 67" stroke={PALETTE.paper} strokeWidth={BOLD_STROKE_WIDTH} />
      )}
      <StatusBadge status={status} />
    </IconFrame>
  );
}
