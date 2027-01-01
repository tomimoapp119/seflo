import { BOLD_STROKE_WIDTH, FINE_STROKE_WIDTH, IconFrame, StatusBadge } from './IconFrame.tsx';
import { PALETTE } from './palette.ts';
import type { StatusIconProps } from './types.ts';

/**
 * 写し取られた通行証（ログイン済みのしるし＝セッション：ADR-016）
 *
 * 設計意図:
 * - 「ログインが済んだ人に渡される通行証」を、首から下げる入館証の形で見せる。1つ目のシナリオの
 *   「なぜ MFA でも防げないことがあるの？」と同じ「通行証」の言葉に合わせる
 * - 後ろに破線のもう1枚を重ね、「写し取られたもの」であることを示す
 * - チェックは青にする。緑は「防御・安全」の色のため、攻撃者が持ち出すものには使わない（ADR-005）
 *
 * 状態ごとの見た目（盗まれた鍵と同じ考え方）:
 * - normal：オレンジの帯の通行証
 * - danger：帯を赤にし、危険の目印を付ける
 * - protected：通行証を灰色にして無効化を示し、防御の目印を付ける
 */
export function StolenSessionAsset({ status = 'normal', className, title }: StatusIconProps) {
  const isVoid = status === 'protected';
  const band = {
    normal: { fill: PALETTE.warning.fill, line: PALETTE.warning.line },
    danger: { fill: PALETTE.danger.fill, line: PALETTE.danger.line },
    protected: { fill: PALETTE.neutral.fill, line: PALETTE.neutral.dark },
  }[status];

  return (
    <IconFrame status={status} className={className} title={title}>
      {/* 写し（後ろの破線の1枚） */}
      <rect x="26" y="30" width="78" height="60" rx="8" strokeWidth={FINE_STROKE_WIDTH} strokeDasharray="5 5" data-copy="true" />
      {/* 通行証 */}
      <rect x="12" y="40" width="78" height="60" rx="8" fill={isVoid ? PALETTE.neutral.pale : PALETTE.paper} />
      <path d="M12 56 V48 C12 43.6 15.6 40 20 40 H82 C86.4 40 90 43.6 90 48 V56 Z" fill={band.fill} stroke={band.line} />
      {/* ひもを通す穴 */}
      <rect x="43" y="45" width="16" height="5" rx="2.5" fill={PALETTE.paper} strokeWidth={FINE_STROKE_WIDTH} />
      {/* 本人の顔と名前の線 */}
      <circle cx="31" cy="72" r="7" fill={isVoid ? PALETTE.neutral.fill : PALETTE.brand.pale} strokeWidth={FINE_STROKE_WIDTH} />
      <path d="M22 90 C22 84 26 81 31 81 C36 81 40 84 40 90" fill={isVoid ? PALETTE.neutral.fill : PALETTE.brand.pale} strokeWidth={FINE_STROKE_WIDTH} />
      <path d="M48 70 H64 M48 80 H60" strokeWidth={FINE_STROKE_WIDTH} />
      {/* ログイン済みのチェック */}
      <path
        d="M66 84 L72 90 L84 74"
        stroke={isVoid ? PALETTE.neutral.dark : PALETTE.brand.line}
        strokeWidth={BOLD_STROKE_WIDTH}
        data-session-check="true"
      />
      <StatusBadge status={status} />
    </IconFrame>
  );
}
