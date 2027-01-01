import { BOLD_STROKE_WIDTH, CrackLine, FINE_STROKE_WIDTH, IconFrame, StatusBadge } from './IconFrame.tsx';
import { PALETTE } from './palette.ts';
import type { StatusIconProps } from './types.ts';

/**
 * 命令と入力を分ける（プレースホルダ）の防御パーツ（ADR-019）
 *
 * 設計意図:
 * - 形を先に決めた命令文（上の札）に、入力をはめ込む場所を破線で空けておき、入力は下の箱（値の箱）に入れたまま、
 *   矢印でその場所へ渡す。「命令の形は変わらず、入力は値として後から入る」ことを形で示す
 * - 値の箱の中の記号（引用符の形）は灰色にする。記号が入っていても、ただの文字として扱われることを示すため
 * - 文字は描かない。通信の暗号化（通り道の筒と封筒）・送信元の認証（封筒と証明の印）と形で見分けられるようにする
 * - 防御パーツの共通の見た目に合わせる（作動中は背後が光り、突破されると灰色になってひびが入る）
 *
 * 状態ごとの見た目:
 * - normal：青い命令文の札と、白い値の箱
 * - protected：背後に光（作動中）
 * - danger：灰色になり、ひびが入る（突破された）
 */
export function PlaceholderIcon({ status = 'normal', className, title }: StatusIconProps) {
  const isBroken = status === 'danger';
  const cardFill = isBroken ? PALETTE.neutral.fill : PALETTE.brand.pale;
  const line = isBroken ? PALETTE.neutral.dark : PALETTE.brand.line;

  return (
    <IconFrame status={status} className={className} title={title}>
      {status === 'protected' && <circle cx="60" cy="62" r="46" fill={PALETTE.safe.pale} stroke="none" data-glow="true" />}
      {/* 形を先に決めた命令文の札と、入力をはめ込む場所（破線） */}
      <g data-template="true">
        <rect x="12" y="18" width="72" height="50" rx="6" fill={cardFill} stroke={line} />
        <path d="M22 31 H58 M68 48 H74" stroke={line} strokeWidth={BOLD_STROKE_WIDTH} />
        <rect
          x="22"
          y="40"
          width="40"
          height="16"
          rx="5"
          fill={PALETTE.paper}
          stroke={line}
          strokeWidth={FINE_STROKE_WIDTH}
          strokeDasharray="4 4"
        />
      </g>
      {/* 値の箱から、空けた場所へ渡す矢印 */}
      <path d="M42 78 V61 M36.5 66.5 L42 61 L47.5 66.5" stroke={line} strokeWidth={BOLD_STROKE_WIDTH} />
      {/* 値の箱（入力を入れたまま渡す。中の記号は、ただの文字として灰色） */}
      <g data-value-box="true">
        <rect x="30" y="80" width="62" height="24" rx="12" fill={PALETTE.paper} stroke={line} />
        {[44, 52].map((cx) => (
          <circle key={cx} cx={cx} cy="92" r="2.5" fill={PALETTE.neutral.dark} stroke="none" />
        ))}
        <path d="M62 87 L60.5 96 M67 87 L65.5 96" stroke={PALETTE.neutral.dark} strokeWidth={FINE_STROKE_WIDTH} />
        <circle cx="78" cy="92" r="2.5" fill={PALETTE.neutral.dark} stroke="none" />
      </g>
      {isBroken && <CrackLine d="M96 40 L88 54 L98 64 L90 78 L96 92" />}
      <StatusBadge status={status} />
    </IconFrame>
  );
}
