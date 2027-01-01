import { FileSheet } from './FileSheet.tsx';
import { FINE_STROKE_WIDTH, GroundShadow, IconFrame, StatusBadge } from './IconFrame.tsx';
import { PALETTE } from './palette.ts';
import type { StatusIconProps } from './types.ts';

/**
 * 社員が共有するファイルを置くサーバー（ファイルサーバー：ADR-020）
 *
 * 設計意図:
 * - 縦長のサーバーの筐体の手前に、共有のファイル（書類）を重ねて置き、「ファイルを置いておく場所」だと分かるようにする。
 *   筐体は、社内サーバー（VaultServerIcon）・メールサーバーと同じ灰色にそろえ、金庫の扉は描かない（別の機器だと分かるように）
 * - 被害のときは、手前のファイルが暗号化されて開けない姿（ばらばらの行と赤い錠前）になる（FileSheet）
 * - 右上（x 72 より右・y 56 より上）は空ける（状態の目印と、防御配置の名札の場所：ADR-018）
 *
 * 状態ごとの見た目:
 * - normal：読めるファイル。ランプは青
 * - danger（ファイルを暗号化された）：ファイルが開けない姿になる。ランプは赤
 * - protected（元に戻った）：読めるファイル。ランプは緑
 */
export function FileServerIcon({ status = 'normal', className, title }: StatusIconProps) {
  const ledFill = { normal: PALETTE.brand.fill, danger: PALETTE.danger.fill, protected: PALETTE.safe.fill }[status];
  const isEncrypted = status === 'danger';

  return (
    <IconFrame status={status} className={className} title={title}>
      <GroundShadow />
      {/* 筐体 */}
      <rect x="14" y="14" width="56" height="92" rx="8" fill={PALETTE.neutral.fill} />
      {/* ラック（上段2つ） */}
      <rect x="21" y="22" width="42" height="10" rx="3" fill={PALETTE.paper} strokeWidth={FINE_STROKE_WIDTH} />
      <rect x="21" y="36" width="42" height="10" rx="3" fill={PALETTE.paper} strokeWidth={FINE_STROKE_WIDTH} />
      <path d="M27 27 H44 M27 41 H44" strokeWidth={FINE_STROKE_WIDTH} />
      <circle cx="55" cy="27" r="2.8" fill={ledFill} stroke="none" data-led={status} />
      <circle cx="55" cy="41" r="2.8" fill={ledFill} stroke="none" />
      {/* 通気口 */}
      <path d="M22 88 H40 M22 96 H40" strokeWidth={FINE_STROKE_WIDTH} />
      {/* 共有のファイル（後ろの1枚と、手前の1枚） */}
      <rect
        x="60"
        y="54"
        width="40"
        height="48"
        rx="4"
        fill={isEncrypted ? PALETTE.danger.pale : PALETTE.paper}
        stroke={isEncrypted ? PALETTE.danger.line : PALETTE.ink}
        transform="rotate(8 80 78)"
      />
      <FileSheet x={48} y={58} encrypted={isEncrypted} />
      <StatusBadge status={status} />
    </IconFrame>
  );
}
