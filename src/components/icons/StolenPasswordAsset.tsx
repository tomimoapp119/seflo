import { FINE_STROKE_WIDTH, IconFrame, StatusBadge } from './IconFrame.tsx';
import { PALETTE } from './palette.ts';
import type { StatusIconProps } from './types.ts';

/**
 * 盗まれた鍵（パスワード）
 *
 * 伏せ字（●●●）の札で「パスワード」であることを示す。
 * 状態ごとの見た目:
 * - normal：金色の鍵とオレンジの札
 * - danger：札を赤にし、危険の目印を付ける
 * - protected：鍵と札を灰色にして無効化を示し、防御の目印を付ける
 */
export function StolenPasswordAsset({ status = 'normal', className, title }: StatusIconProps) {
  const keyFill = status === 'protected' ? PALETTE.neutral.fill : PALETTE.gold;
  const tag = {
    normal: { fill: PALETTE.warning.fill, line: PALETTE.warning.line },
    danger: { fill: PALETTE.danger.fill, line: PALETTE.danger.line },
    protected: { fill: PALETTE.neutral.fill, line: PALETTE.neutral.dark },
  }[status];

  return (
    <IconFrame status={status} className={className} title={title}>
      {/* 鍵の持ち手 */}
      <circle cx="36" cy="58" r="18" fill={keyFill} />
      <circle cx="30" cy="58" r="6" fill={PALETTE.paper} strokeWidth={FINE_STROKE_WIDTH} />
      {/* 鍵の軸と歯 */}
      <path
        d="M53 52 H101 C103.5 52 105 53.5 105 56 V60 C105 62.5 103.5 64 101 64 H93 V73 H84 V64 H77 V70 H69 V64 H53"
        fill={keyFill}
      />
      {/* パスワードの札 */}
      <path d="M28 74 L24 84" strokeWidth={FINE_STROKE_WIDTH} />
      <rect x="8" y="84" width="36" height="17" rx="4" fill={tag.fill} stroke={tag.line} />
      {[17, 26, 35].map((cx) => (
        <circle key={cx} cx={cx} cy="92.5" r="2.4" fill={PALETTE.paper} stroke="none" />
      ))}
      <StatusBadge status={status} />
    </IconFrame>
  );
}
