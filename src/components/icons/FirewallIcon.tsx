import { CrackLine, FINE_STROKE_WIDTH, IconFrame, StatusBadge } from './IconFrame.tsx';
import { PALETTE } from './palette.ts';
import type { StatusIconProps } from './types.ts';

/**
 * ファイアウォールの防御パーツ（れんがの壁：ADR-019）
 *
 * 設計意図:
 * - 名前のとおりの「防火壁」を、れんがの壁で示す。文字は描かない
 * - 炎は描かない。赤や橙の炎は、このアプリでは危険・注意の色で、防御パーツのふだんの見た目と食い違うため
 * - 壁に通り道（門）は描かない。「Web の通り道は開けておくしかない」ことは、防げなかった理由の説明で伝え、
 *   選ぶ前の絵で答えを匂わせないようにする
 * - 防御パーツの共通の見た目に合わせる（作動中は背後が光り、突破されると灰色になってひびが入る）
 *
 * 状態ごとの見た目:
 * - normal：青いれんがの壁
 * - protected：背後に光（作動中）
 * - danger：灰色になり、ひびが入る（突破された）
 */
export function FirewallIcon({ status = 'normal', className, title }: StatusIconProps) {
  const isBroken = status === 'danger';
  const wallFill = isBroken ? PALETTE.neutral.fill : PALETTE.brand.pale;
  const line = isBroken ? PALETTE.neutral.dark : PALETTE.brand.line;

  return (
    <IconFrame status={status} className={className} title={title}>
      {status === 'protected' && <circle cx="60" cy="66" r="46" fill={PALETTE.safe.pale} stroke="none" data-glow="true" />}
      <g data-wall="true">
        <rect x="14" y="34" width="92" height="66" rx="4" fill={wallFill} stroke={line} />
        {/* れんがの段（横の目地） */}
        <path d="M14 50.5 H106 M14 67 H106 M14 83.5 H106" stroke={line} strokeWidth={FINE_STROKE_WIDTH} />
        {/* れんがの継ぎ目（段ごとに半分ずらす） */}
        <path
          d="M37 34 V50.5 M60 34 V50.5 M83 34 V50.5 M25.5 50.5 V67 M48.5 50.5 V67 M71.5 50.5 V67 M94.5 50.5 V67 M37 67 V83.5 M60 67 V83.5 M83 67 V83.5 M25.5 83.5 V100 M48.5 83.5 V100 M71.5 83.5 V100 M94.5 83.5 V100"
          stroke={line}
          strokeWidth={FINE_STROKE_WIDTH}
        />
      </g>
      {isBroken && <CrackLine d="M64 30 L56 46 L68 58 L58 74 L66 92" />}
      <StatusBadge status={status} />
    </IconFrame>
  );
}
