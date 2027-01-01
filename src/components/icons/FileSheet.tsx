import { FINE_STROKE_WIDTH } from './IconFrame.tsx';
import { PALETTE } from './palette.ts';

/**
 * 共有のファイル（書類1枚）。ファイルサーバーとバックアップの絵で共通に使う（ADR-020）
 *
 * 設計意図:
 * - ランサムウェアの被害（ファイルが暗号化されて開けない）を、ファイルサーバーとバックアップで同じ形で見せる。
 *   「バックアップも同じように開けなくなった」ことが、絵を見比べるだけで分かるようにするため
 * - 暗号化されたファイルは、文字の行をばらばらの切れ端にし、赤い錠前をかける。文字は描かない
 * - 大きさは 40×48 で固定し、置く場所（x, y：左上の角）だけを受け取る。絵ごとに形がぶれないようにするため
 */
interface FileSheetProps {
  x: number;
  y: number;
  /** 暗号化されて開けない姿にするか */
  encrypted: boolean;
}

export function FileSheet({ x, y, encrypted }: FileSheetProps) {
  if (encrypted) {
    return (
      <g transform={`translate(${x} ${y})`} data-file="encrypted">
        <rect width="40" height="48" rx="4" fill={PALETTE.danger.pale} stroke={PALETTE.danger.line} />
        {/* ばらばらになった文字の行（読めない） */}
        <path
          d="M7 8 H12 M16 8 H22 M26 8 H33 M7 42 H14 M19 42 H25 M29 42 H33"
          stroke={PALETTE.danger.line}
          strokeWidth={FINE_STROKE_WIDTH}
        />
        {/* 開けなくする錠前 */}
        <path d="M15 23 V19 C15 13 25 13 25 19 V23" stroke={PALETTE.danger.line} strokeWidth={FINE_STROKE_WIDTH} />
        <rect x="12" y="22" width="16" height="13" rx="3" fill={PALETTE.danger.fill} stroke={PALETTE.danger.line} />
        <circle cx="20" cy="28" r="2" fill={PALETTE.paper} stroke="none" />
      </g>
    );
  }
  return (
    <g transform={`translate(${x} ${y})`} data-file="readable">
      <rect width="40" height="48" rx="4" fill={PALETTE.paper} />
      {/* 文字の行（文字そのものは描かない） */}
      <path d="M7 10 H33 M7 19 H33 M7 28 H25 M7 37 H29" stroke={PALETTE.neutral.dark} strokeWidth={FINE_STROKE_WIDTH} />
    </g>
  );
}
