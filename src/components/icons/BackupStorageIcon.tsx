import { FileSheet } from './FileSheet.tsx';
import { FINE_STROKE_WIDTH, GroundShadow, IconFrame, StatusBadge } from './IconFrame.tsx';
import { PALETTE } from './palette.ts';
import type { StatusIconProps } from './types.ts';

/**
 * ファイルの控えを置く保存装置（バックアップ：ADR-020）
 *
 * 設計意図:
 * - 横長の保存装置（円い窓のある箱）に、ファイルの控え2枚を差し込んだ形にし、「ファイルの控えをしまっておく装置」だと分かるようにする。
 *   VPN 機器の箱（差し込み口が並ぶ）と見分けられるよう、前面は円い窓と溝にする。文字・実在の製品の形は描かない
 * - 被害のときは、差し込んだ控えが、ファイルサーバーと同じ「暗号化されて開けない姿」になる（FileSheet）。
 *   バックアップまで暗号化されると元に戻せないことを、ファイルサーバーの絵と見比べて分かるようにするため
 * - 線（ケーブル）は描かない。ネットワークにつながっているかどうかは防御パーツで選ぶため、ノードの絵で答えを匂わせない
 * - 右上（x 72 より右・y 56 より上）は空ける（状態の目印と、防御配置の名札の場所：ADR-018）
 *
 * 状態ごとの見た目:
 * - normal：読める控え。ランプは青
 * - danger（控えも暗号化された）：控えが開けない姿になる。ランプは赤
 * - protected（暗号化されずに守られた）：読める控え。ランプは緑
 */
export function BackupStorageIcon({ status = 'normal', className, title }: StatusIconProps) {
  const ledFill = { normal: PALETTE.brand.fill, danger: PALETTE.danger.fill, protected: PALETTE.safe.fill }[status];
  const isEncrypted = status === 'danger';

  return (
    <IconFrame status={status} className={className} title={title}>
      <GroundShadow />
      {/* 差し込んだファイルの控え（下の部分は箱に隠れる） */}
      <FileSheet x={14} y={22} encrypted={isEncrypted} />
      <FileSheet x={32} y={30} encrypted={isEncrypted} />
      {/* 保存装置の箱 */}
      <rect x="10" y="62" width="98" height="40" rx="8" fill={PALETTE.neutral.fill} />
      {/* 控えを差し込む口 */}
      <path d="M16 62 H78" strokeWidth={FINE_STROKE_WIDTH} />
      {/* 前面の溝と、円い窓（中の円盤） */}
      <path d="M20 78 H56 M20 88 H48" strokeWidth={FINE_STROKE_WIDTH} />
      <circle cx="80" cy="82" r="10" fill={PALETTE.neutral.pale} />
      <circle cx="80" cy="82" r="2.5" fill={PALETTE.ink} stroke="none" />
      <circle cx="99" cy="93" r="2.8" fill={ledFill} stroke="none" data-led={status} />
      <StatusBadge status={status} />
    </IconFrame>
  );
}
