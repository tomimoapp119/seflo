import { BOLD_STROKE_WIDTH, FINE_STROKE_WIDTH, IconFrame, StatusBadge } from './IconFrame.tsx';
import { PALETTE } from './palette.ts';
import type { StatusIconProps } from './types.ts';

/**
 * ファイルを暗号化して開けなくするプログラム（ランサムウェア：ADR-020）
 *
 * 設計意図:
 * - プログラムの窓の中に大きな錠前を描き、「ファイルに鍵をかけて開けなくするプログラム」だと分かるようにする。
 *   ステージでは小さく出るため、形は窓と錠前だけにする
 * - 防御パーツの錠前（通信の暗号化・鍵マークの Wi-Fi：青）と見分けられるよう、ふだんは注意の色、攻撃が通ったときは赤、
 *   止められたときは灰色にする。文字・実在のプログラムの画面は描かない
 *
 * 状態ごとの見た目:
 * - normal：白い窓と、注意の色の錠前
 * - danger：窓が赤みになり、錠前が赤になる（脅威の強調）
 * - protected：全体が灰色になる（無効化された）
 */
export function RansomwareAsset({ status = 'normal', className, title }: StatusIconProps) {
  const windowFill = { normal: PALETTE.paper, danger: PALETTE.danger.pale, protected: PALETTE.neutral.pale }[status];
  const lock = {
    normal: { fill: PALETTE.warning.fill, line: PALETTE.warning.line },
    danger: { fill: PALETTE.danger.fill, line: PALETTE.danger.line },
    protected: { fill: PALETTE.neutral.fill, line: PALETTE.neutral.dark },
  }[status];

  return (
    <IconFrame status={status} className={className} title={title}>
      {/* プログラムの窓 */}
      <rect x="10" y="20" width="96" height="84" rx="10" fill={windowFill} />
      <path d="M10 36 H106" strokeWidth={FINE_STROKE_WIDTH} />
      {[20, 29, 38].map((cx) => (
        <circle key={cx} cx={cx} cy="28" r="2.4" fill={PALETTE.neutral.fill} stroke="none" />
      ))}
      <g data-ransom-lock={status}>
        {/* 錠前のつる */}
        <path d="M44 66 V56 C44 42 72 42 72 56 V66" stroke={lock.line} strokeWidth={BOLD_STROKE_WIDTH} />
        {/* 錠前の本体 */}
        <rect x="36" y="64" width="44" height="32" rx="6" fill={lock.fill} stroke={lock.line} />
        <circle cx="58" cy="77" r="4" fill={PALETTE.paper} stroke="none" />
        <path d="M58 80 V88" stroke={PALETTE.paper} strokeWidth={BOLD_STROKE_WIDTH} />
      </g>
      <StatusBadge status={status} />
    </IconFrame>
  );
}
