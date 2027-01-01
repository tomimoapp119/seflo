import { BOLD_STROKE_WIDTH, IconFrame, StatusBadge } from './IconFrame.tsx';
import { PALETTE } from './palette.ts';
import type { StatusIconProps } from './types.ts';

/**
 * 記号と命令を混ぜた入力（SQLインジェクションで、攻撃者が検索欄に打つ文字：ADR-019）
 *
 * 設計意図:
 * - 入力欄の形の中に、ふつうの文字（灰色の丸）・文字の区切りを終わらせる記号（引用符の形）・後ろに書き足した命令の
 *   かけら（出っ張りのある部品）を並べ、「ふつうの文字の後ろに、別の部品がはめ込まれている」ことを形で示す
 * - 文字は描かない。本物の攻撃の文字列を見せると、そのまま試す手順になってしまうため（学ぶのは仕組みだけにする）
 * - 命令のかけらは、ふだんは注意の色、攻撃が通ったときは赤、止められたときは灰色にする
 *
 * 状態ごとの見た目:
 * - normal：白い入力欄と、注意の色の記号・かけら
 * - danger：入力欄が赤みになり、記号とかけらが赤になる（脅威の強調）
 * - protected：全体が灰色になる（無効化された）
 */
export function InjectedInputAsset({ status = 'normal', className, title }: StatusIconProps) {
  const boxFill = { normal: PALETTE.paper, danger: PALETTE.danger.pale, protected: PALETTE.neutral.pale }[status];
  const piece = {
    normal: { fill: PALETTE.warning.fill, line: PALETTE.warning.line },
    danger: { fill: PALETTE.danger.fill, line: PALETTE.danger.line },
    protected: { fill: PALETTE.neutral.fill, line: PALETTE.neutral.dark },
  }[status];
  const letterFill = status === 'protected' ? PALETTE.neutral.fill : PALETTE.neutral.dark;

  return (
    <IconFrame status={status} className={className} title={title}>
      {/* 入力欄 */}
      <rect x="10" y="40" width="100" height="44" rx="12" fill={boxFill} />
      {/* ふつうの文字（丸で表す） */}
      {[24, 34, 44].map((cx) => (
        <circle key={cx} cx={cx} cy="62" r="3.2" fill={letterFill} stroke="none" />
      ))}
      <g data-command={status}>
        {/* 文字の区切りを終わらせる記号（引用符の形） */}
        <path d="M57 52 L54.5 61 M64 52 L61.5 61" stroke={piece.line} strokeWidth={BOLD_STROKE_WIDTH} />
        {/* 書き足した命令のかけら（出っ張りのある部品） */}
        <path d="M72 56 H78 A5 5 0 0 1 88 56 H94 V74 H72 Z" fill={piece.fill} stroke={piece.line} />
      </g>
      {/* 入力中のカーソル */}
      <path d="M102 52 V72" />
      <StatusBadge status={status} />
    </IconFrame>
  );
}
