import { FINE_STROKE_WIDTH, GroundShadow, IconFrame, StatusBadge } from './IconFrame.tsx';
import { PALETTE } from './palette.ts';
import type { IconStatus, StatusIconProps } from './types.ts';

/**
 * 社外から社内のネットワークへつなぐ入口の機器（VPN 機器：ADR-020）
 *
 * 設計意図:
 * - 横長の機器の箱（差し込み口とランプ）の上に、アーチ形の扉を乗せ、「社内へ入るための入口」だと分かるようにする。
 *   文字・実在の製品の形は描かない
 * - 被害のとき（入られた）は、扉が開いて中が暗くなり、赤い破線が扉を通って機器の中へ入り込む。
 *   「入口から中へ入られた」ことを、色だけでなく形でも示す
 * - 右上（x 72 より右・y 56 より上）は空ける。状態の目印と、防御配置の「防御スロット」の名札が重なりうる場所のため（ADR-018）
 *
 * 状態ごとの見た目:
 * - normal：扉が閉じている。ランプは青
 * - danger（入られた）：扉が開き、赤い破線が中へ入り込む。ランプは赤
 * - protected：扉が閉じたまま。ランプは緑
 */
export function VpnGatewayIcon({ status = 'normal', className, title }: StatusIconProps) {
  const ledFill = { normal: PALETTE.brand.fill, danger: PALETTE.danger.fill, protected: PALETTE.safe.fill }[status];

  return (
    <IconFrame status={status} className={className} title={title}>
      <GroundShadow />
      {/* 扉の枠（アーチ形の入口） */}
      <path d="M22 72 V40 A24 24 0 0 1 70 40 V72 Z" fill={PALETTE.neutral.fill} />
      <Door status={status} />
      {/* 機器の箱 */}
      <rect x="12" y="70" width="96" height="30" rx="6" fill={PALETTE.neutral.fill} />
      {/* 差し込み口（線をつなぐ口） */}
      {[20, 31, 42, 53].map((x) => (
        <rect key={x} x={x} y="80" width="7" height="10" rx="1.5" fill={PALETTE.paper} strokeWidth={FINE_STROKE_WIDTH} />
      ))}
      <path d="M68 85 H86" strokeWidth={FINE_STROKE_WIDTH} />
      <circle cx="97" cy="85" r="2.8" fill={ledFill} stroke="none" data-led={status} />
      <StatusBadge status={status} />
    </IconFrame>
  );
}

function Door({ status }: { status: IconStatus }) {
  if (status === 'danger') {
    return (
      <g data-door="open">
        {/* 開いた入口の奥（暗い） */}
        <path d="M31 72 V41 A15 15 0 0 1 61 41 V72 Z" fill={PALETTE.ink} />
        {/* 手前へ開いた扉 */}
        <path d="M31 41 L17 35 V77 L31 72 Z" fill={PALETTE.brand.pale} />
        {/* 入口を通って、機器の中へ入り込む破線 */}
        <path
          d="M46 30 V66"
          stroke={PALETTE.danger.fill}
          strokeWidth={FINE_STROKE_WIDTH}
          strokeDasharray="4 5"
          data-intrusion="true"
        />
      </g>
    );
  }
  return (
    <g data-door="closed">
      <path d="M31 72 V41 A15 15 0 0 1 61 41 V72 Z" fill={PALETTE.brand.pale} />
      {/* 両開きの扉の合わせ目と取っ手 */}
      <path d="M46 26 V72" strokeWidth={FINE_STROKE_WIDTH} />
      <circle cx="41.5" cy="54" r="1.8" fill={PALETTE.ink} stroke="none" />
      <circle cx="50.5" cy="54" r="1.8" fill={PALETTE.ink} stroke="none" />
    </g>
  );
}
