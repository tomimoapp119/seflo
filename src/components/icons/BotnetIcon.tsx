import { BOLD_STROKE_WIDTH, FINE_STROKE_WIDTH, GroundShadow, IconFrame, StatusBadge } from './IconFrame.tsx';
import { PALETTE } from './palette.ts';
import type { IconStatus, StatusIconProps } from './types.ts';

/**
 * 攻撃者に乗っ取られた機器の群れ（ボットネット。攻撃する側のノード：ADR-022）
 *
 * 設計意図:
 * - ルーター・防犯カメラ・PC の3台を描き、「家や会社にある、ふつうの機器の集まり」だと分かるようにする。
 *   実在の製品の形・ロゴ・文字は描かない
 * - 3台を、中央の赤い結び目から伸びる線でつなぎ、「持ち主の知らない間に、1か所から操られている」ことを示す。
 *   偽の Wi-Fi の赤い目と同じく、ふだんの姿でも乗っ取られていることを形と色の両方で示す
 * - 右上（x 72 より右・y 56 より上）には何も描かない。状態の目印と、防御配置の「防御スロット」の名札が来うる場所のため（ADR-018）
 *
 * 状態ごとの見た目:
 * - normal：灰色の機器と、赤い破線の操り糸
 * - danger（攻撃中）：操り糸が赤い実線になり、機器のランプ・画面・レンズが赤くなる
 * - protected（阻止された）：機器が薄い灰色になり、操り糸も灰色になる（攻撃が届いていない）
 */
export function BotnetIcon({ status = 'normal', className, title }: StatusIconProps) {
  const isBlocked = status === 'protected';
  const bodyFill = isBlocked ? PALETTE.neutral.pale : PALETTE.neutral.fill;
  const signal = { normal: PALETTE.neutral.dark, danger: PALETTE.danger.fill, protected: PALETTE.neutral.fill }[status];
  const screenFill = status === 'danger' ? PALETTE.danger.pale : PALETTE.paper;

  return (
    <IconFrame status={status} className={className} title={title}>
      <GroundShadow />
      <ControlStrings status={status} />
      {/* 防犯カメラ（左上）：壁の取り付け金具と、レンズ */}
      <path d="M14 30 V46 M14 38 H22" strokeWidth={FINE_STROKE_WIDTH} />
      <rect x="22" y="30" width="30" height="16" rx="5" fill={bodyFill} />
      <circle cx="46" cy="38" r="4" fill={signal} stroke="none" data-device-signal={status} />
      {/* ルーター（左下）：2本のアンテナと、ランプの並び */}
      <path d="M18 80 L14 66 M48 80 L52 66" />
      <rect x="10" y="80" width="46" height="20" rx="5" fill={bodyFill} />
      {[20, 29, 38].map((cx) => (
        <circle key={cx} cx={cx} cy="90" r="2.4" fill={signal} stroke="none" />
      ))}
      {/* PC（右下）：画面と台 */}
      <rect x="64" y="62" width="44" height="28" rx="4" fill={bodyFill} />
      <rect x="69" y="67" width="34" height="18" rx="2" fill={screenFill} strokeWidth={FINE_STROKE_WIDTH} />
      <path d="M86 90 V98 M76 100 H96" />
      <StatusBadge status={status} />
    </IconFrame>
  );
}

/** 3台を1か所から操る糸（中央の結び目から、それぞれの機器へ） */
function ControlStrings({ status }: { status: IconStatus }) {
  const color = status === 'protected' ? PALETTE.neutral.dark : PALETTE.danger.line;
  const isAttacking = status === 'danger';
  return (
    <g
      stroke={color}
      strokeWidth={isAttacking ? BOLD_STROKE_WIDTH : FINE_STROKE_WIDTH}
      strokeDasharray={isAttacking ? undefined : '4 5'}
      data-control-strings={status}
    >
      <path d="M60 60 L40 46" />
      <path d="M60 60 L36 80" />
      <path d="M60 60 L72 62" />
      <circle cx="60" cy="60" r="4" fill={color} stroke="none" />
    </g>
  );
}
