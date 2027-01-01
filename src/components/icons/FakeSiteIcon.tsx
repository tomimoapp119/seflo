import { FINE_STROKE_WIDTH, GroundShadow, IconFrame, StatusBadge } from './IconFrame.tsx';
import { PALETTE } from './palette.ts';
import type { IconStatus, StatusIconProps } from './types.ts';

/**
 * 偽サイト（攻撃者が用意した、本物そっくりのログイン画面。攻撃する側のノード：ADR-016）
 *
 * 設計意図:
 * - 文字・実在のロゴ・アドレスは描かない（ADR-013 の偽のログイン画面と同じ決まり）。入力欄とボタンの形だけで
 *   「ログイン画面」と分かるようにする
 * - 上から垂れる釣り針で「フィッシング（釣り）」の道具であることを、アドレスの欄の赤で「本物ではない」ことを示す
 *   （色だけに頼らず、形でも攻撃する側だと分かるようにする）
 *
 * 状態ごとの見た目:
 * - normal：本物そっくりのログイン画面
 * - danger（攻撃中）：入力欄に盗んだ伏せ字（●）が入り、右へ写し取る赤い破線が伸びる
 * - protected（阻止された）：画面が灰色になり、入力欄が空のまま（何も盗めていない）
 */
export function FakeSiteIcon({ status = 'normal', className, title }: StatusIconProps) {
  const isBlocked = status === 'protected';
  const screenFill = isBlocked ? PALETTE.neutral.pale : PALETTE.paper;
  const buttonFill = isBlocked ? PALETTE.neutral.fill : PALETTE.brand.fill;
  const buttonLine = isBlocked ? PALETTE.neutral.dark : PALETTE.brand.line;

  return (
    <IconFrame status={status} className={className} title={title}>
      <GroundShadow />
      {/* 釣り針（糸と針） */}
      <path d="M32 4 V20" strokeWidth={FINE_STROKE_WIDTH} />
      <path d="M32 20 V27 C32 33 40 33 40 27 L37 29" strokeWidth={FINE_STROKE_WIDTH} />
      {/* 窓 */}
      <rect x="14" y="30" width="80" height="70" rx="7" fill={screenFill} />
      {/* アドレスの欄（赤：本物ではないサイト） */}
      <rect
        x="20"
        y="35"
        width="68"
        height="10"
        rx="5"
        fill={isBlocked ? PALETTE.neutral.fill : PALETTE.danger.pale}
        stroke={isBlocked ? PALETTE.neutral.dark : PALETTE.danger.line}
        strokeWidth={FINE_STROKE_WIDTH}
      />
      <path d="M14 50 H94" strokeWidth={FINE_STROKE_WIDTH} />
      {/* 入力欄（ID・パスワード）とログインのボタン */}
      <rect x="24" y="56" width="60" height="11" rx="3.5" fill={PALETTE.neutral.pale} strokeWidth={FINE_STROKE_WIDTH} />
      <rect x="24" y="71" width="60" height="11" rx="3.5" fill={PALETTE.neutral.pale} strokeWidth={FINE_STROKE_WIDTH} />
      <rect x="36" y="86" width="36" height="9" rx="4.5" fill={buttonFill} stroke={buttonLine} strokeWidth={FINE_STROKE_WIDTH} />
      <SiteState status={status} />
      <StatusBadge status={status} />
    </IconFrame>
  );
}

function SiteState({ status }: { status: IconStatus }) {
  if (status === 'danger') {
    return (
      <g data-site="danger">
        {/* 盗んだ ID とパスワード（伏せ字） */}
        <path d="M30 61.5 H56" stroke={PALETTE.danger.line} strokeWidth={FINE_STROKE_WIDTH} />
        {[32, 41, 50].map((cx) => (
          <circle key={cx} cx={cx} cy="76.5" r="2.6" fill={PALETTE.danger.fill} stroke="none" />
        ))}
        {/* 写し取って送る破線 */}
        <path d="M88 62 L112 56 M88 77 L112 80" stroke={PALETTE.danger.fill} strokeWidth={FINE_STROKE_WIDTH} strokeDasharray="4 5" />
      </g>
    );
  }
  // 通常と阻止されたときは、入力欄を空のままにする（阻止されたときは何も盗めていない）
  return <g data-site={status} />;
}
