import { FINE_STROKE_WIDTH, GroundShadow, IconFrame, StatusBadge } from './IconFrame.tsx';
import { PALETTE } from './palette.ts';
import type { StatusIconProps } from './types.ts';

/**
 * 社内サーバー（重要なデータが入った金庫型のサーバー）
 *
 * 状態ごとの見た目:
 * - normal：金庫の扉が閉じている。ランプは青
 * - danger：扉が開き、書類が持ち出されている（赤い破線）。ランプは赤
 * - protected：扉が閉じたまま。ランプは緑
 */
export function VaultServerIcon({ status = 'normal', className, title }: StatusIconProps) {
  const ledFill = { normal: PALETTE.brand.fill, danger: PALETTE.danger.fill, protected: PALETTE.safe.fill }[status];

  return (
    <IconFrame status={status} className={className} title={title}>
      <GroundShadow />
      {/* 筐体 */}
      <rect x="24" y="14" width="72" height="92" rx="8" fill={PALETTE.neutral.fill} />
      {/* ラック（上段2つ） */}
      <rect x="32" y="22" width="56" height="10" rx="3" fill={PALETTE.paper} strokeWidth={FINE_STROKE_WIDTH} />
      <rect x="32" y="36" width="56" height="10" rx="3" fill={PALETTE.paper} strokeWidth={FINE_STROKE_WIDTH} />
      <path d="M38 27 H60 M38 41 H60" strokeWidth={FINE_STROKE_WIDTH} />
      <circle cx="80" cy="27" r="2.8" fill={ledFill} stroke="none" data-led={status} />
      <circle cx="80" cy="41" r="2.8" fill={ledFill} stroke="none" />
      {status === 'danger' ? <OpenVault /> : <ClosedVault />}
      <StatusBadge status={status} />
    </IconFrame>
  );
}

function ClosedVault() {
  return (
    <g data-vault="closed">
      <circle cx="60" cy="77" r="21" fill={PALETTE.neutral.pale} />
      <circle cx="60" cy="77" r="13" fill={PALETTE.paper} strokeWidth={FINE_STROKE_WIDTH} />
      <path d="M60 68 V86 M51 77 H69" strokeWidth={FINE_STROKE_WIDTH} />
      <circle cx="60" cy="77" r="3.5" fill={PALETTE.ink} stroke="none" />
      {[
        [45.5, 62.5],
        [74.5, 62.5],
        [45.5, 91.5],
        [74.5, 91.5],
      ].map(([cx, cy]) => (
        <circle key={`${cx}-${cy}`} cx={cx} cy={cy} r="1.8" fill={PALETTE.ink} stroke="none" />
      ))}
    </g>
  );
}

function OpenVault() {
  return (
    <g data-vault="open">
      {/* 空いた金庫の口 */}
      <circle cx="60" cy="77" r="21" fill={PALETTE.ink} />
      {/* 開いた扉（横から見た形） */}
      <ellipse cx="90" cy="77" rx="7" ry="21" fill={PALETTE.neutral.pale} />
      {/* 持ち出される書類 */}
      <rect x="44" y="64" width="13" height="16" rx="2" fill={PALETTE.paper} transform="rotate(-18 50.5 72)" strokeWidth={FINE_STROKE_WIDTH} />
      <rect x="58" y="70" width="13" height="16" rx="2" fill={PALETTE.paper} transform="rotate(12 64.5 78)" strokeWidth={FINE_STROKE_WIDTH} />
      <path d="M40 60 L14 48 M38 70 L10 66" stroke={PALETTE.danger.fill} strokeWidth={FINE_STROKE_WIDTH} strokeDasharray="4 5" />
    </g>
  );
}
