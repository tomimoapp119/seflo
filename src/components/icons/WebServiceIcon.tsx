import { BOLD_STROKE_WIDTH, FINE_STROKE_WIDTH, GroundShadow, IconFrame, StatusBadge } from './IconFrame.tsx';
import { PALETTE } from './palette.ts';
import type { IconStatus, StatusIconProps } from './types.ts';

/**
 * お客さんが見に来る、会社の Web サイト（DDoS 攻撃で止められる側：ADR-022）
 *
 * 設計意図:
 * - ブラウザの窓に商品の並び（四角）を描き、右下にサーバーの箱を置いて「会社の機器が出しているサイト」だと分かるようにする。
 *   SQLインジェクションの通販サイト（WebServerIcon）は、被害の姿が「検索欄に混ざった命令」で、この場面には合わないため別の絵にする
 * - 被害のときは、窓の中身が砂時計に変わり、「いくら待っても返事が来ない（サイトが止まった）」ことを、色だけでなく形でも示す
 * - 文字・実在のロゴ・アドレスは描かない（ADR-013）
 * - 右上（x 72 より右・y 56 より上）には何も描かない。状態の目印と、防御配置の「防御スロット」の名札が来うる場所のため（ADR-018）
 *
 * 状態ごとの見た目:
 * - normal：窓に商品の並び。ランプは青
 * - danger（押し寄せたアクセスで止まった）：窓が赤みになり、中身が砂時計に変わる。ランプは赤
 * - protected：窓に商品の並びのまま。ランプは緑
 */
export function WebServiceIcon({ status = 'normal', className, title }: StatusIconProps) {
  const ledFill = { normal: PALETTE.brand.fill, danger: PALETTE.danger.fill, protected: PALETTE.safe.fill }[status];
  const windowFill = status === 'danger' ? PALETTE.danger.pale : PALETTE.paper;

  return (
    <IconFrame status={status} className={className} title={title}>
      <GroundShadow />
      {/* サーバーの箱（右下） */}
      <rect x="78" y="60" width="28" height="44" rx="5" fill={PALETTE.neutral.fill} />
      <path d="M84 70 H100 M84 79 H100" strokeWidth={FINE_STROKE_WIDTH} />
      <circle cx="92" cy="94" r="2.8" fill={ledFill} stroke="none" data-led={status} />
      {/* サーバーからブラウザの窓へ出す線 */}
      <path d="M78 74 H72" strokeWidth={FINE_STROKE_WIDTH} />
      {/* ブラウザの窓 */}
      <rect x="8" y="20" width="64" height="62" rx="7" fill={windowFill} />
      <path d="M8 33 H72" strokeWidth={FINE_STROKE_WIDTH} />
      {[17, 25, 33].map((cx) => (
        <circle key={cx} cx={cx} cy="26.5" r="2.4" fill={PALETTE.neutral.fill} stroke="none" />
      ))}
      <Page status={status} />
      <StatusBadge status={status} />
    </IconFrame>
  );
}

function Page({ status }: { status: IconStatus }) {
  if (status === 'danger') {
    return (
      <g stroke={PALETTE.danger.line} data-site-page="waiting">
        {/* 砂時計（上と下のふた・ガラスの形・下にたまった砂） */}
        <path d="M28 42 H52 M28 74 H52" strokeWidth={BOLD_STROKE_WIDTH} />
        <path d="M31 42 C31 52 40 54 40 58 C40 62 31 64 31 74 M49 42 C49 52 40 54 40 58 C40 62 49 64 49 74" />
        <path d="M34 72 C36 67 44 67 46 72 Z" fill={PALETTE.danger.fill} strokeWidth={FINE_STROKE_WIDTH} />
      </g>
    );
  }
  return (
    <g data-site-page="shown">
      {/* 商品の並び（2つずつ2段） */}
      {[
        { x: 16, y: 40 },
        { x: 44, y: 40 },
        { x: 16, y: 60 },
        { x: 44, y: 60 },
      ].map(({ x, y }) => (
        <rect
          key={`${x}-${y}`}
          x={x}
          y={y}
          width="20"
          height="14"
          rx="3"
          fill={PALETTE.brand.pale}
          stroke={PALETTE.brand.line}
          strokeWidth={FINE_STROKE_WIDTH}
        />
      ))}
    </g>
  );
}
