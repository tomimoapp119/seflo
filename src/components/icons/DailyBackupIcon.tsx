import { BOLD_STROKE_WIDTH, CrackLine, FINE_STROKE_WIDTH, IconFrame, StatusBadge } from './IconFrame.tsx';
import { PALETTE } from './palette.ts';
import type { StatusIconProps } from './types.ts';

/**
 * 毎日のバックアップの防御パーツ（カレンダーと保存装置：ADR-020）
 *
 * 設計意図:
 * - カレンダー（今日の印）と保存装置で、「毎日、控えを取る」ことを示す。文字（曜日・数字）は描かない
 * - 線（ケーブル）は描かない。つながっているかどうかは、防げなかった理由の説明で伝え、選ぶ前の絵で答えを匂わせないため
 * - 防御パーツの共通の見た目に合わせる（作動中は背後が光り、突破されると灰色になってひびが入る）
 *
 * 状態ごとの見た目:
 * - normal：青いカレンダーと保存装置
 * - protected：背後に光（作動中）
 * - danger：灰色になり、ひびが入る（突破された）
 */
export function DailyBackupIcon({ status = 'normal', className, title }: StatusIconProps) {
  const isBroken = status === 'danger';
  const accent = isBroken ? PALETTE.neutral.fill : PALETTE.brand.fill;
  const bodyFill = isBroken ? PALETTE.neutral.fill : PALETTE.brand.pale;
  const line = isBroken ? PALETTE.neutral.dark : PALETTE.brand.line;

  return (
    <IconFrame status={status} className={className} title={title}>
      {status === 'protected' && <circle cx="60" cy="64" r="46" fill={PALETTE.safe.pale} stroke="none" data-glow="true" />}
      <g data-calendar="true">
        <rect x="10" y="20" width="54" height="50" rx="6" fill={PALETTE.paper} stroke={line} />
        <path d="M10 32 V26 A6 6 0 0 1 16 20 H58 A6 6 0 0 1 64 26 V32 Z" fill={accent} stroke={line} />
        {/* つるすための輪 */}
        <path d="M24 14 V25 M50 14 V25" stroke={line} strokeWidth={BOLD_STROKE_WIDTH} />
        {/* 日付の代わりの丸。右下の大きい丸が今日 */}
        {[
          [22, 44],
          [37, 44],
          [52, 44],
          [22, 58],
          [37, 58],
        ].map(([cx, cy]) => (
          <circle key={`${cx}-${cy}`} cx={cx} cy={cy} r="3" fill={PALETTE.neutral.fill} stroke="none" />
        ))}
        <circle cx="52" cy="58" r="5" fill={accent} stroke={line} strokeWidth={FINE_STROKE_WIDTH} />
      </g>
      {/* 保存装置（円い窓と溝） */}
      <rect x="46" y="66" width="62" height="36" rx="7" fill={bodyFill} stroke={line} />
      <path d="M54 80 H74 M54 89 H68" stroke={line} strokeWidth={FINE_STROKE_WIDTH} />
      <circle cx="91" cy="84" r="8" fill={PALETTE.paper} stroke={line} strokeWidth={FINE_STROKE_WIDTH} />
      <circle cx="91" cy="84" r="2.5" fill={line} stroke="none" />
      {isBroken && <CrackLine d="M62 16 L56 34 L66 46 L58 64 L64 84 L58 104" />}
      <StatusBadge status={status} />
    </IconFrame>
  );
}
