import { BOLD_STROKE_WIDTH, FINE_STROKE_WIDTH, GroundShadow, IconFrame, StatusBadge } from './IconFrame.tsx';
import { PALETTE } from './palette.ts';
import type { IconStatus, StatusIconProps } from './types.ts';

/**
 * 社員のPC（デスクでPCに向かう社員）
 *
 * 状態ごとの表情と画面:
 * - normal：笑顔。画面は文書の行
 * - danger：不安顔と冷や汗。画面に警告の三角
 * - protected：安心した笑顔。画面にチェック
 */
export function EmployeePcIcon({ status = 'normal', className, title }: StatusIconProps) {
  const screenFill = { normal: PALETTE.brand.pale, danger: PALETTE.danger.pale, protected: PALETTE.safe.pale }[status];

  return (
    <IconFrame status={status} className={className} title={title}>
      <GroundShadow />
      {/* 机 */}
      <path d="M18 94 V108 M102 94 V108" />
      <rect x="10" y="86" width="100" height="8" rx="3" fill={PALETTE.neutral.fill} />
      {/* モニター */}
      <path d="M79 74 V86 M70 86 H88" />
      <rect x="56" y="38" width="46" height="36" rx="5" fill={PALETTE.paper} />
      <rect x="61" y="43" width="36" height="26" rx="2" fill={screenFill} strokeWidth={FINE_STROKE_WIDTH} />
      <ScreenSymbol status={status} />
      {/* キーボード */}
      <rect x="40" y="80" width="24" height="5" rx="2" fill={PALETTE.neutral.pale} strokeWidth={FINE_STROKE_WIDTH} />
      {/* 社員 */}
      <path d="M14 86 C14 70 21 62 33 62 C45 62 52 70 52 86 Z" fill={PALETTE.brand.fill} />
      <circle cx="33" cy="44" r="13" fill={PALETTE.skin} />
      <path d="M20.5 41 C21 33.5 27 30.5 33 30.5 C40 30.5 45 34 46 40 C38 37 28 37 20.5 41 Z" fill={PALETTE.brandBase} />
      <EmployeeFace status={status} />
      {/* キーボードへ伸ばした腕 */}
      <path d="M44 70 C48 74 51 78 52 81" />
      <circle cx="53" cy="81.5" r="3" fill={PALETTE.skin} strokeWidth={FINE_STROKE_WIDTH} />
      <StatusBadge status={status} />
    </IconFrame>
  );
}

function ScreenSymbol({ status }: { status: IconStatus }) {
  if (status === 'danger') {
    return (
      <g>
        <path d="M79 46.5 L89 64 L69 64 Z" fill={PALETTE.warning.fill} stroke={PALETTE.warning.line} strokeWidth={FINE_STROKE_WIDTH} />
        <path d="M79 52 V57.5" stroke={PALETTE.paper} strokeWidth={FINE_STROKE_WIDTH} />
        <circle cx="79" cy="60.8" r="1.4" fill={PALETTE.paper} stroke="none" />
      </g>
    );
  }
  if (status === 'protected') {
    return <path d="M70 56 L76.5 62 L88 49.5" stroke={PALETTE.safe.line} strokeWidth={BOLD_STROKE_WIDTH} />;
  }
  return <path d="M66 50 H91 M66 56 H86 M66 62 H80" stroke={PALETTE.brand.line} strokeWidth={FINE_STROKE_WIDTH} />;
}

function EmployeeFace({ status }: { status: IconStatus }) {
  if (status === 'danger') {
    return (
      <g data-face="danger">
        <path d="M36.5 40.5 L42 38.5" strokeWidth={FINE_STROKE_WIDTH} />
        <circle cx="39.5" cy="45" r="1.9" fill={PALETTE.ink} stroke="none" />
        <path d="M36.5 53 Q39.5 50 42.5 53" strokeWidth={FINE_STROKE_WIDTH} />
        {/* 冷や汗 */}
        <path
          d="M16 30 C16 30 11.5 36 11.5 39 C11.5 41.5 13.5 43.5 16 43.5 C18.5 43.5 20.5 41.5 20.5 39 C20.5 36 16 30 16 30 Z"
          fill={PALETTE.info.fill}
          stroke={PALETTE.info.line}
          strokeWidth={FINE_STROKE_WIDTH}
        />
      </g>
    );
  }
  if (status === 'protected') {
    return (
      <g data-face="protected">
        <path d="M37 45.5 Q39.5 42.5 42 45.5" strokeWidth={FINE_STROKE_WIDTH} />
        <path d="M35 50 Q39 55.5 43.5 50" strokeWidth={FINE_STROKE_WIDTH} />
      </g>
    );
  }
  return (
    <g data-face="normal">
      <circle cx="39.5" cy="45" r="1.9" fill={PALETTE.ink} stroke="none" />
      <path d="M36 51 Q39.5 54 43 51" strokeWidth={FINE_STROKE_WIDTH} />
    </g>
  );
}
