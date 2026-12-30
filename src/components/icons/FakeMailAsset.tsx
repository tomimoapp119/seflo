import { BOLD_STROKE_WIDTH, FINE_STROKE_WIDTH, IconFrame, StatusBadge } from './IconFrame.tsx';
import { PALETTE } from './palette.ts';
import type { StatusIconProps } from './types.ts';

/**
 * 偽メール（警告マーク付きの封筒）
 *
 * 釣り針（フィッシング）と警告の三角で、色に頼らず「危ないメール」であることを示す。
 * 状態ごとの見た目:
 * - normal：薄いオレンジの封筒
 * - danger：赤みを強め、危険の目印を付ける
 * - protected：灰色にして無効化を示し、防御の目印を付ける
 */
export function FakeMailAsset({ status = 'normal', className, title }: StatusIconProps) {
  const isNeutralized = status === 'protected';
  const envelopeFill = { normal: PALETTE.warning.pale, danger: PALETTE.danger.pale, protected: PALETTE.neutral.pale }[status];

  return (
    <IconFrame status={status} className={className} title={title}>
      {/* 釣り糸と釣り針 */}
      <path d="M54 6 V24 C54 31 46.5 32.5 44 27" />
      <path d="M44 27 L41.5 30.5" />
      {/* 封筒 */}
      <rect x="14" y="36" width="80" height="56" rx="7" fill={envelopeFill} />
      <path d="M17 40 L54 66 L91 40" />
      <path d="M17 88 L44 64 M91 88 L64 64" strokeWidth={FINE_STROKE_WIDTH} />
      {/* 警告の三角 */}
      <path
        d="M96 62 L114 94 L78 94 Z"
        fill={isNeutralized ? PALETTE.neutral.fill : PALETTE.warning.fill}
        stroke={isNeutralized ? PALETTE.neutral.dark : PALETTE.warning.line}
      />
      <path d="M96 73 V83" stroke={PALETTE.paper} strokeWidth={BOLD_STROKE_WIDTH} />
      <circle cx="96" cy="88.5" r="2" fill={PALETTE.paper} stroke="none" />
      <StatusBadge status={status} />
    </IconFrame>
  );
}
