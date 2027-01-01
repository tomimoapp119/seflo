import { BOLD_STROKE_WIDTH, CrackLine, IconFrame, StatusBadge } from './IconFrame.tsx';
import { PALETTE } from './palette.ts';
import type { StatusIconProps } from './types.ts';

/**
 * クラウドと同期するフォルダの防御パーツ（雲とフォルダと、行き来する2本の矢印：ADR-020）
 *
 * 設計意図:
 * - 雲（クラウド）とフォルダの間を、2本の矢印が行き来する形にし、「手元のフォルダとクラウドが同じ中身にそろう」ことを示す。
 *   文字・実在のサービスのロゴは描かない
 * - 線を抜いた保存装置・カレンダーの絵と、形で見分けられるようにする
 * - 防御パーツの共通の見た目に合わせる（作動中は背後が光り、突破されると灰色になってひびが入る）
 *
 * 状態ごとの見た目:
 * - normal：青い雲とフォルダ
 * - protected：背後に光（作動中）
 * - danger：灰色になり、ひびが入る（突破された）
 */
export function CloudSyncIcon({ status = 'normal', className, title }: StatusIconProps) {
  const isBroken = status === 'danger';
  const fill = isBroken ? PALETTE.neutral.fill : PALETTE.brand.pale;
  const line = isBroken ? PALETTE.neutral.dark : PALETTE.brand.line;

  return (
    <IconFrame status={status} className={className} title={title}>
      {status === 'protected' && <circle cx="60" cy="62" r="46" fill={PALETTE.safe.pale} stroke="none" data-glow="true" />}
      {/* 雲（左の小山・上の大山・右の小山を、下の線で閉じる） */}
      <path d="M24 52 A12 12 0 0 1 22 28 A16 16 0 0 1 52 24 A13 13 0 0 1 62 52 Z" fill={fill} stroke={line} data-cloud="true" />
      {/* フォルダ（つまみの付いた形） */}
      <path d="M50 68 H66 L71 74 H104 V102 H50 Z" fill={fill} stroke={line} data-folder="true" />
      {/* 行き来する2本の矢印（雲 → フォルダ、フォルダ → 雲） */}
      <g stroke={line} strokeWidth={BOLD_STROKE_WIDTH} data-sync-arrows="true">
        <path d="M28 60 Q28 86 44 86" />
        <path d="M38 81 L44 86 L38 91" />
        <path d="M88 70 Q88 46 72 46" />
        <path d="M78 41 L72 46 L78 51" />
      </g>
      {isBroken && <CrackLine d="M64 20 L58 36 L68 50 L60 66 L70 82 L62 100" />}
      <StatusBadge status={status} />
    </IconFrame>
  );
}
