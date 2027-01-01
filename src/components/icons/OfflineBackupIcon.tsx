import { CrackLine, FINE_STROKE_WIDTH, IconFrame, StatusBadge } from './IconFrame.tsx';
import { PALETTE } from './palette.ts';
import type { StatusIconProps } from './types.ts';

/**
 * ネットワークから切り離したバックアップの防御パーツ（線を抜いた保存装置：ADR-020）
 *
 * 設計意図:
 * - 保存装置の線の差し込み（プラグ）が、壁の差し込み口から離れている形にし、「つながっていない」ことを示す。
 *   離れていることが小さな絵でも見えるよう、プラグと差し込み口の間を大きく空ける。文字は描かない
 * - 毎日のバックアップ（カレンダー）・クラウドと同期するフォルダ（雲と矢印）と、形で見分けられるようにする
 * - 防御パーツの共通の見た目に合わせる（作動中は背後が光り、突破されると灰色になってひびが入る）
 *
 * 状態ごとの見た目:
 * - normal：青い保存装置と、離れたプラグ
 * - protected：背後に光（作動中）
 * - danger：灰色になり、ひびが入る（突破された）
 */
export function OfflineBackupIcon({ status = 'normal', className, title }: StatusIconProps) {
  const isBroken = status === 'danger';
  const bodyFill = isBroken ? PALETTE.neutral.fill : PALETTE.brand.pale;
  const plugFill = isBroken ? PALETTE.neutral.fill : PALETTE.brand.fill;
  const line = isBroken ? PALETTE.neutral.dark : PALETTE.brand.line;

  return (
    <IconFrame status={status} className={className} title={title}>
      {status === 'protected' && <circle cx="60" cy="66" r="46" fill={PALETTE.safe.pale} stroke="none" data-glow="true" />}
      {/* 保存装置（円い窓と溝） */}
      <rect x="8" y="46" width="52" height="48" rx="8" fill={bodyFill} stroke={line} />
      <circle cx="34" cy="66" r="10" fill={PALETTE.paper} stroke={line} strokeWidth={FINE_STROKE_WIDTH} />
      <circle cx="34" cy="66" r="2.5" fill={line} stroke="none" />
      <path d="M18 85 H50" stroke={line} strokeWidth={FINE_STROKE_WIDTH} />
      <g data-unplugged="true">
        {/* 線と、抜いたプラグ */}
        <path d="M60 70 H68" stroke={line} />
        <rect x="68" y="62" width="12" height="16" rx="3" fill={plugFill} stroke={line} />
        <path d="M80 66 H86 M80 74 H86" stroke={line} strokeWidth={FINE_STROKE_WIDTH} />
        {/* 離れたままの、壁の差し込み口 */}
        <rect x="100" y="56" width="12" height="28" rx="3" fill={PALETTE.paper} stroke={line} />
        <path d="M104 66 H108 M104 74 H108" stroke={line} strokeWidth={FINE_STROKE_WIDTH} />
      </g>
      {isBroken && <CrackLine d="M36 40 L30 56 L40 66 L32 82 L38 98" />}
      <StatusBadge status={status} />
    </IconFrame>
  );
}
