import { BOLD_STROKE_WIDTH, CrackLine, FINE_STROKE_WIDTH, IconFrame, StatusBadge } from './IconFrame.tsx';
import { PALETTE } from './palette.ts';
import type { StatusIconProps } from './types.ts';

/**
 * 鍵マークの付いた Wi-Fi を選ぶ、の防御パーツ（Wi-Fi の電波と錠前：ADR-018）
 *
 * 設計意図:
 * - スマホや PC の Wi-Fi の一覧で、名前の横に出る鍵マーク（暗号化キーが要る Wi-Fi）を、電波と錠前で示す。
 *   文字は描かない
 * - 通信の暗号化（TLS：通り道の筒と封筒と錠前）と見分けられるよう、筒や封筒は描かず、電波に錠前を添える。
 *   「Wi-Fi の鍵」と「通信の鍵」が別のものだと、形でも区別できるようにするため
 * - 防御パーツの共通の見た目に合わせる（作動中は背後が光り、突破されると灰色になってひびが入る）
 *
 * 状態ごとの見た目:
 * - normal：青い電波と青い錠前
 * - protected：背後に光（作動中）
 * - danger：電波と錠前が灰色になり、ひびが入る（突破された）
 */
export function WifiKeyIcon({ status = 'normal', className, title }: StatusIconProps) {
  const isBroken = status === 'danger';
  const waveColor = isBroken ? PALETTE.neutral.dark : PALETTE.brand.line;
  const lockFill = isBroken ? PALETTE.neutral.fill : PALETTE.brand.fill;
  const lockLine = isBroken ? PALETTE.neutral.dark : PALETTE.brand.line;

  return (
    <IconFrame status={status} className={className} title={title}>
      {status === 'protected' && <circle cx="60" cy="64" r="46" fill={PALETTE.safe.pale} stroke="none" data-glow="true" />}
      {/* 電波（左下の点から広がる3本の弧） */}
      <g stroke={waveColor} strokeWidth={BOLD_STROKE_WIDTH} data-waves="true">
        <path d="M38.1 78.1 A14 14 0 0 1 57.9 78.1" />
        <path d="M28.2 68.2 A28 28 0 0 1 67.8 68.2" />
        <path d="M18.3 58.3 A42 42 0 0 1 77.7 58.3" />
      </g>
      <circle cx="48" cy="88" r="5" fill={waveColor} stroke="none" />
      {/* 錠前（Wi-Fi の一覧で名前の横に出る鍵マーク） */}
      <g data-wifi-lock="true">
        <path d="M82 80 V72 C82 62 100 62 100 72 V80" stroke={lockLine} />
        <rect x="76" y="78" width="30" height="26" rx="5" fill={lockFill} stroke={lockLine} />
        <circle cx="91" cy="89" r="3.2" fill={PALETTE.paper} stroke="none" />
        <path d="M91 92 V98" stroke={PALETTE.paper} strokeWidth={FINE_STROKE_WIDTH} />
      </g>
      {isBroken && <CrackLine d="M64 36 L58 50 L68 60 L60 74 L66 88" />}
      <StatusBadge status={status} />
    </IconFrame>
  );
}
