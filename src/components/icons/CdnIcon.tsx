import { CrackLine, FINE_STROKE_WIDTH, IconFrame, StatusBadge } from './IconFrame.tsx';
import { PALETTE } from './palette.ts';
import type { StatusIconProps } from './types.ts';

/**
 * CDN の防御パーツ（地球と、まわりに散らばったサーバー：ADR-022）
 *
 * 設計意図:
 * - 地球のまわりに小さなサーバーを3つ置き、地球と線で結ぶ。「各地にあるたくさんのサーバーが、代わりに受け取る」ことを示す。
 *   文字・実在のサービスのロゴは描かない
 * - ファイアウォール（れんがの壁）・サーバーの増強（サーバーと上向きの矢印）と、形で見分けられるようにする
 * - 防御パーツの共通の見た目に合わせる（作動中は背後が光り、突破されると灰色になってひびが入る）
 *
 * 状態ごとの見た目:
 * - normal：青い地球と、まわりのサーバー
 * - protected：背後に光（作動中）
 * - danger：灰色になり、ひびが入る（突破された）
 */
export function CdnIcon({ status = 'normal', className, title }: StatusIconProps) {
  const isBroken = status === 'danger';
  const globeFill = isBroken ? PALETTE.neutral.fill : PALETTE.brand.pale;
  const serverFill = isBroken ? PALETTE.neutral.fill : PALETTE.brand.fill;
  const line = isBroken ? PALETTE.neutral.dark : PALETTE.brand.line;

  return (
    <IconFrame status={status} className={className} title={title}>
      {status === 'protected' && <circle cx="60" cy="66" r="46" fill={PALETTE.safe.pale} stroke="none" data-glow="true" />}
      {/* 地球とサーバーを結ぶ線 */}
      <path d="M60 30 V40 M28 90 L41 81 M92 90 L79 81" stroke={line} strokeWidth={FINE_STROKE_WIDTH} />
      <g data-globe="true">
        <circle cx="60" cy="64" r="24" fill={globeFill} stroke={line} />
        <ellipse cx="60" cy="64" rx="10" ry="24" stroke={line} strokeWidth={FINE_STROKE_WIDTH} />
        <path d="M36 64 H84 M40 52 H80 M40 76 H80" stroke={line} strokeWidth={FINE_STROKE_WIDTH} />
      </g>
      {/* 各地のサーバー（上・左下・右下） */}
      <g data-edge-servers="true">
        {[
          { x: 50, y: 14 },
          { x: 8, y: 88 },
          { x: 92, y: 88 },
        ].map(({ x, y }) => (
          <g key={`${x}-${y}`}>
            <rect x={x} y={y} width="20" height="16" rx="3" fill={serverFill} stroke={line} />
            <path d={`M${x + 5} ${y + 8} H${x + 12}`} stroke={PALETTE.paper} strokeWidth={FINE_STROKE_WIDTH} />
          </g>
        ))}
      </g>
      {isBroken && <CrackLine d="M58 38 L52 54 L62 64 L54 78 L60 90" />}
      <StatusBadge status={status} />
    </IconFrame>
  );
}
