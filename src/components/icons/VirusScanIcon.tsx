import { BOLD_STROKE_WIDTH, CrackLine, FINE_STROKE_WIDTH, IconFrame, StatusBadge } from './IconFrame.tsx';
import { PALETTE } from './palette.ts';
import type { StatusIconProps } from './types.ts';

/**
 * 添付ファイルのウイルス検査の防御パーツ（クリップで留めた書類と、虫眼鏡の中の虫：ADR-017）
 *
 * 設計意図:
 * - 「メールに付いたファイルの中に、悪いプログラム（ウイルス）がないかを探す」ことを、添付の書類と虫眼鏡で示す。
 *   虫はウイルスのたとえとしてよく使われる形
 * - 防御パーツの共通の見た目に合わせる（作動中は背後が光り、突破されると灰色になってひびが入る）
 *
 * 状態ごとの見た目:
 * - normal：水色のレンズと赤い虫
 * - protected：背後に光（作動中）
 * - danger：レンズと虫が灰色になり、ひびが入る（突破された）
 */
export function VirusScanIcon({ status = 'normal', className, title }: StatusIconProps) {
  const isBroken = status === 'danger';
  const lensFill = isBroken ? PALETTE.neutral.fill : PALETTE.info.pale;
  const lensLine = isBroken ? PALETTE.neutral.dark : PALETTE.info.line;
  const bug = isBroken
    ? { fill: PALETTE.neutral.dark, line: PALETTE.neutral.dark }
    : { fill: PALETTE.danger.fill, line: PALETTE.danger.line };

  return (
    <IconFrame status={status} className={className} title={title}>
      {status === 'protected' && <circle cx="62" cy="60" r="44" fill={PALETTE.safe.pale} stroke="none" data-glow="true" />}
      {/* 添付の書類とクリップ */}
      <rect x="14" y="16" width="54" height="70" rx="6" fill={PALETTE.paper} />
      <path d="M24 34 H58 M24 44 H58 M24 54 H44" strokeWidth={FINE_STROKE_WIDTH} />
      <path d="M26 8 V26 C26 31 34 31 34 26 V12" strokeWidth={FINE_STROKE_WIDTH} />
      {/* 虫眼鏡 */}
      <path d="M87 83 L106 102" strokeWidth={BOLD_STROKE_WIDTH} />
      <circle cx="70" cy="66" r="24" fill={lensFill} stroke={lensLine} />
      {/* レンズの中の虫（ウイルス） */}
      <g data-virus="true">
        <path
          d="M63 62 L57 59 M63 68 L56 68 M63 74 L57 77 M77 62 L83 59 M77 68 L84 68 M77 74 L83 77"
          stroke={bug.line}
          strokeWidth={FINE_STROKE_WIDTH}
        />
        <circle cx="70" cy="56" r="3.5" fill={bug.fill} stroke={bug.line} strokeWidth={FINE_STROKE_WIDTH} />
        <ellipse cx="70" cy="68" rx="7" ry="9" fill={bug.fill} stroke={bug.line} strokeWidth={FINE_STROKE_WIDTH} />
      </g>
      {isBroken && <CrackLine d="M72 44 L66 56 L75 65 L67 77 L71 88" />}
      <StatusBadge status={status} />
    </IconFrame>
  );
}
