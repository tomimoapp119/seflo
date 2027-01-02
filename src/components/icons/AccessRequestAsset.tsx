import { FINE_STROKE_WIDTH, IconFrame, StatusBadge } from './IconFrame.tsx';
import { PALETTE } from './palette.ts';
import type { StatusIconProps } from './types.ts';

/**
 * Web サイトへの「ページを見せて」という要求（アクセス：ADR-022）
 *
 * 設計意図:
 * - 小さなブラウザの窓と、それを押すマウスの矢印を描き、「ページを開こうとするアクセス」だと分かるようにする。文字は描かない
 * - 押し寄せるアクセスと、お客さんのふつうのアクセスで同じ絵を使う。「届くのは、お客さんと同じ形の要求」であることを、
 *   絵でも示すため（手口のふりかえりの理由と合わせる）。そのため、ふだんの姿は危険の色にしない
 *
 * 状態ごとの見た目:
 * - normal：薄い青の窓と、白い矢印
 * - danger：窓が赤みになる（脅威の強調）
 * - protected：窓が灰色になる（無効化された）
 */
export function AccessRequestAsset({ status = 'normal', className, title }: StatusIconProps) {
  const windowFill = { normal: PALETTE.brand.pale, danger: PALETTE.danger.pale, protected: PALETTE.neutral.pale }[status];

  return (
    <IconFrame status={status} className={className} title={title}>
      {/* ブラウザの窓（上の帯と、中の行） */}
      <rect x="10" y="22" width="84" height="66" rx="8" fill={windowFill} data-request-window={status} />
      <path d="M10 36 H94" strokeWidth={FINE_STROKE_WIDTH} />
      {[19, 27, 35].map((cx) => (
        <circle key={cx} cx={cx} cy="29" r="2.4" fill={PALETTE.neutral.fill} stroke="none" />
      ))}
      <path d="M22 50 H64 M22 62 H52" stroke={PALETTE.neutral.dark} strokeWidth={FINE_STROKE_WIDTH} />
      {/* ページを開こうとする、マウスの矢印 */}
      <path d="M68 58 V100 L78 90 L86 106 L94 102 L86 86 L100 86 Z" fill={PALETTE.paper} data-pointer="true" />
      <StatusBadge status={status} />
    </IconFrame>
  );
}
