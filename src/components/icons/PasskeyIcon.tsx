import { CrackLine, FINE_STROKE_WIDTH, IconFrame, StatusBadge } from './IconFrame.tsx';
import { PALETTE } from './palette.ts';
import type { StatusIconProps } from './types.ts';

/**
 * パスキーの防御パーツ（持ち手が指紋になった鍵）
 *
 * 設計意図:
 * - 「端末の中の鍵を、指紋・顔・PIN で端末のロックを解いて使う」ことを、指紋の持ち手と鍵の形で示す
 * - パスワードの鍵（金色：盗まれた鍵）と見分けられるよう、青い鍵にする
 * - 防御パーツの共通の見た目に合わせる（作動中は背後が光り、突破されると灰色になってひびが入る）
 *
 * 状態ごとの見た目:
 * - normal：青い鍵
 * - protected：背後に光（作動中）
 * - danger：鍵が灰色になり、ひびが入る（突破された）
 */
export function PasskeyIcon({ status = 'normal', className, title }: StatusIconProps) {
  const isBroken = status === 'danger';
  const keyFill = isBroken ? PALETTE.neutral.fill : PALETTE.brand.pale;
  const keyLine = isBroken ? PALETTE.neutral.dark : PALETTE.brand.line;

  return (
    <IconFrame status={status} className={className} title={title}>
      {status === 'protected' && <circle cx="46" cy="62" r="40" fill={PALETTE.safe.pale} stroke="none" data-glow="true" />}
      {/* 鍵の軸と歯 */}
      <path
        d="M64 55 H104 C106.5 55 108 56.5 108 59 V63 C108 65.5 106.5 67 104 67 H97 V76 H88 V67 H81 V73 H73 V67 H64"
        fill={keyFill}
        stroke={keyLine}
      />
      {/* 持ち手（指紋） */}
      <circle cx="40" cy="61" r="26" fill={keyFill} stroke={keyLine} />
      <g stroke={keyLine} strokeWidth={FINE_STROKE_WIDTH} data-fingerprint="true">
        <path d="M34 64 A6 6 0 1 1 46 64" />
        <path d="M29 67 A11 11 0 1 1 51 67" />
        <path d="M24 69 A16 16 0 1 1 56 69" />
        <path d="M40 59 V72" />
      </g>
      {isBroken && <CrackLine d="M42 36 L36 50 L45 60 L37 72 L42 86" />}
      <StatusBadge status={status} />
    </IconFrame>
  );
}
