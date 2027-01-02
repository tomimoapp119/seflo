import { BOLD_STROKE_WIDTH, CrackLine, FINE_STROKE_WIDTH, IconFrame, StatusBadge } from './IconFrame.tsx';
import { PALETTE } from './palette.ts';
import type { StatusIconProps } from './types.ts';

/**
 * サーバーを性能の高いものに替える防御パーツ（サーバーと、上向きの矢印：ADR-022）
 *
 * 設計意図:
 * - サーバーの箱の横に太い上向きの矢印を描き、「サーバーの力を上げる」ことを示す。文字・実在の製品の形は描かない
 * - 回線の太さ（会社の外とつなぐ線）は描かない。「サーバーを強くしても、回線があふれる」ことは、防げなかった理由の説明で伝え、
 *   選ぶ前の絵で答えを匂わせないようにする（ファイアウォールの絵に通り道を描かないのと同じ：ADR-019）
 * - 防御パーツの共通の見た目に合わせる（作動中は背後が光り、突破されると灰色になってひびが入る）
 *
 * 状態ごとの見た目:
 * - normal：青いサーバーと矢印
 * - protected：背後に光（作動中）
 * - danger：灰色になり、ひびが入る（突破された）
 */
export function ServerUpgradeIcon({ status = 'normal', className, title }: StatusIconProps) {
  const isBroken = status === 'danger';
  const bodyFill = isBroken ? PALETTE.neutral.fill : PALETTE.brand.pale;
  const line = isBroken ? PALETTE.neutral.dark : PALETTE.brand.line;

  return (
    <IconFrame status={status} className={className} title={title}>
      {status === 'protected' && <circle cx="60" cy="66" r="46" fill={PALETTE.safe.pale} stroke="none" data-glow="true" />}
      {/* サーバーの箱（3段） */}
      <rect x="16" y="28" width="50" height="76" rx="6" fill={bodyFill} stroke={line} />
      {[38, 62, 86].map((y) => (
        <g key={y}>
          <path d={`M24 ${y} H46`} stroke={line} strokeWidth={FINE_STROKE_WIDTH} />
          <circle cx="56" cy={y} r="2.8" fill={line} stroke="none" />
        </g>
      ))}
      <path d="M16 50 H66 M16 74 H66" stroke={line} strokeWidth={FINE_STROKE_WIDTH} />
      {/* 上向きの矢印 */}
      <path d="M88 100 V48 M76 60 L88 46 L100 60" stroke={line} strokeWidth={BOLD_STROKE_WIDTH} data-upgrade-arrow="true" />
      {isBroken && <CrackLine d="M40 24 L34 44 L46 58 L36 76 L42 98" />}
      <StatusBadge status={status} />
    </IconFrame>
  );
}
