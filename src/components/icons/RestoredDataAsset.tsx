import { BOLD_STROKE_WIDTH, FINE_STROKE_WIDTH, IconFrame, StatusBadge } from './IconFrame.tsx';
import { PALETTE } from './palette.ts';
import type { StatusIconProps } from './types.ts';

/**
 * バックアップから元に戻すファイル（復旧のステップで運ばれるもの：ADR-020）
 *
 * 設計意図:
 * - 読めるファイル（文字の行）に、ぐるりと回る矢印を添え、「控えから元に戻す」ことを示す。文字は描かない
 * - 守れたときだけ運ばれる、よい知らせのため、矢印はふだんから安全の色（緑）にする。
 *   ファイルの形は、ファイルサーバーの絵の読めるファイル（FileSheet）と同じにし、「これが元の場所に戻る」とつながって見えるようにする
 *
 * 状態ごとの見た目:
 * - normal：白いファイルと緑の矢印
 * - danger：ファイルが赤みになり、矢印が赤になる（脅威の強調。復旧のステップでは使わない）
 * - protected：全体が灰色になる（無効化された。復旧のステップでは使わない）
 */
export function RestoredDataAsset({ status = 'normal', className, title }: StatusIconProps) {
  const sheetFill = { normal: PALETTE.paper, danger: PALETTE.danger.pale, protected: PALETTE.neutral.pale }[status];
  const arrow = { normal: PALETTE.safe.line, danger: PALETTE.danger.line, protected: PALETTE.neutral.dark }[status];

  return (
    <IconFrame status={status} className={className} title={title}>
      {/* ファイル */}
      <rect x="30" y="22" width="52" height="66" rx="6" fill={sheetFill} />
      <path d="M40 36 H72 M40 47 H72 M40 58 H62" stroke={PALETTE.neutral.dark} strokeWidth={FINE_STROKE_WIDTH} />
      {/* 元に戻す、ぐるりと回る矢印 */}
      <g stroke={arrow} strokeWidth={BOLD_STROKE_WIDTH} data-restore-arrow={status}>
        {/* ファイルの下をくぐって、右上へ戻ってくる弧（中心 60,60・半径 38） */}
        <path d="M24.3 73 A38 38 0 0 0 95.7 73" />
        <path d="M86.7 79.3 L95.7 73 L98.6 83.6" />
      </g>
      <StatusBadge status={status} />
    </IconFrame>
  );
}
