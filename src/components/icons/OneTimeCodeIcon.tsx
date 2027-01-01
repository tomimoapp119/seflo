import { CrackLine, FINE_STROKE_WIDTH, IconFrame, StatusBadge } from './IconFrame.tsx';
import { PALETTE } from './palette.ts';
import type { StatusIconProps } from './types.ts';

/**
 * 確認コードの防御パーツ（スマホと、届いたコードの吹き出し）
 *
 * 設計意図:
 * - 「SMS などで届く数字を入力する」ことを、スマホと吹き出しで示す。数字は文字を使わず、3つずつ並べた丸で表す
 *   （SVG に文字を描くと、端末の文字の形で崩れるため）
 * - スマホでの承認（盾とスマホ）と見分けられるよう、盾を描かず、吹き出しを大きく描く
 * - 防御パーツの共通の見た目に合わせる（作動中は背後が光り、突破されると灰色になってひびが入る）
 *
 * 状態ごとの見た目:
 * - normal：青い吹き出し
 * - protected：背後に光（作動中）
 * - danger：吹き出しが灰色になり、ひびが入る（突破された）
 */
export function OneTimeCodeIcon({ status = 'normal', className, title }: StatusIconProps) {
  const isBroken = status === 'danger';
  const bubbleFill = isBroken ? PALETTE.neutral.fill : PALETTE.info.pale;
  const bubbleLine = isBroken ? PALETTE.neutral.dark : PALETTE.info.line;

  return (
    <IconFrame status={status} className={className} title={title}>
      {status === 'protected' && <circle cx="68" cy="66" r="38" fill={PALETTE.safe.pale} stroke="none" data-glow="true" />}
      {/* スマホ */}
      <rect x="14" y="20" width="40" height="78" rx="8" fill={PALETTE.paper} />
      <rect x="19" y="29" width="30" height="56" rx="3.5" fill={PALETTE.neutral.pale} strokeWidth={FINE_STROKE_WIDTH} />
      <path d="M30 24.5 H38" strokeWidth={FINE_STROKE_WIDTH} />
      <circle cx="34" cy="91.5" r="2.3" strokeWidth={FINE_STROKE_WIDTH} />
      {/* 届いたコードの吹き出し（しっぽはスマホへ向ける） */}
      <path
        d="M52 46 C52 41.6 55.6 38 60 38 H100 C104.4 38 108 41.6 108 46 V74 C108 78.4 104.4 82 100 82 H66 L54 92 L58 82 C54.7 82 52 79.3 52 76 Z"
        fill={bubbleFill}
        stroke={bubbleLine}
      />
      {/* 6桁のコード（3つずつ2組） */}
      <g data-code-digits="true">
        {[61, 69, 77, 87, 95, 103].map((cx) => (
          <circle key={cx} cx={cx} cy="60" r="3" fill={PALETTE.ink} stroke="none" />
        ))}
      </g>
      {isBroken && <CrackLine d="M82 36 L76 48 L85 58 L77 70 L81 84" />}
      <StatusBadge status={status} />
    </IconFrame>
  );
}
