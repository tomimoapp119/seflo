import { FINE_STROKE_WIDTH, GroundShadow, IconFrame, StatusBadge } from './IconFrame.tsx';
import { PALETTE } from './palette.ts';
import type { IconStatus, StatusIconProps } from './types.ts';

/**
 * 攻撃者（フードを被った怪しい人物）
 *
 * 状態ごとの表情:
 * - normal：細目でニヤリと笑う
 * - danger：赤く光る目とギザギザの口（攻撃中）
 * - protected：困り眉・への字口・冷や汗（攻撃を阻止された）
 * 胸のドクロ紋章で、色に頼らず攻撃側であることを示す
 */
export function AttackerIcon({ status = 'normal', className, title }: StatusIconProps) {
  return (
    <IconFrame status={status} className={className} title={title}>
      <GroundShadow />
      {/* マント */}
      <path d="M22 108 C22 86 36 76 60 76 C84 76 98 86 98 108 Z" fill={PALETTE.neutral.dark} />
      {/* フード */}
      <path
        d="M30 64 C30 34 44 16 60 16 C76 16 90 34 90 64 C90 78 78 86 60 86 C42 86 30 78 30 64 Z"
        fill={PALETTE.neutral.dark}
      />
      {/* フードの中の暗がり */}
      <ellipse cx="60" cy="58" rx="19" ry="21" fill={PALETTE.ink} />
      <AttackerFace status={status} />
      <Skull />
      <StatusBadge status={status} />
    </IconFrame>
  );
}

function AttackerFace({ status }: { status: IconStatus }) {
  if (status === 'danger') {
    return (
      <g data-face="danger">
        <path d="M46 52 L57 56.5 L47 60 Z" fill={PALETTE.danger.fill} stroke={PALETTE.danger.fill} strokeWidth={FINE_STROKE_WIDTH} />
        <path d="M74 52 L63 56.5 L73 60 Z" fill={PALETTE.danger.fill} stroke={PALETTE.danger.fill} strokeWidth={FINE_STROKE_WIDTH} />
        <path d="M49 68 L53 71.5 L57 68 L61 71.5 L65 68 L69 71.5" stroke={PALETTE.danger.fill} strokeWidth={FINE_STROKE_WIDTH} />
      </g>
    );
  }
  if (status === 'protected') {
    return (
      <g data-face="protected">
        <path d="M47 49 L56 47" stroke={PALETTE.paper} strokeWidth={FINE_STROKE_WIDTH} />
        <path d="M73 49 L64 47" stroke={PALETTE.paper} strokeWidth={FINE_STROKE_WIDTH} />
        <circle cx="52" cy="56" r="2.6" fill={PALETTE.paper} stroke="none" />
        <circle cx="68" cy="56" r="2.6" fill={PALETTE.paper} stroke="none" />
        <path d="M51 71 Q60 64 69 71" stroke={PALETTE.paper} strokeWidth={FINE_STROKE_WIDTH} />
        {/* 冷や汗 */}
        <path
          d="M22 34 C22 34 16 42 16 46 C16 49.5 18.7 52 22 52 C25.3 52 28 49.5 28 46 C28 42 22 34 22 34 Z"
          fill={PALETTE.info.fill}
          stroke={PALETTE.info.line}
          strokeWidth={FINE_STROKE_WIDTH}
        />
      </g>
    );
  }
  return (
    <g data-face="normal">
      <ellipse cx="52" cy="56" rx="3.8" ry="2.2" fill={PALETTE.paper} stroke="none" />
      <ellipse cx="68" cy="56" rx="3.8" ry="2.2" fill={PALETTE.paper} stroke="none" />
      {/* 片側だけ上がった「ニヤリ」。親しげな笑顔に見えないようにする */}
      <path d="M52 68 Q58 70.5 63 68.5 Q66.5 67 68.5 63.5" stroke={PALETTE.paper} strokeWidth={FINE_STROKE_WIDTH} />
    </g>
  );
}

/** 胸のドクロ紋章 */
function Skull() {
  return (
    <g>
      <path
        d="M51 96 C51 90 55 87 60 87 C65 87 69 90 69 96 C69 99 67.5 100.5 66 101.5 V105 H54 V101.5 C52.5 100.5 51 99 51 96 Z"
        fill={PALETTE.paper}
        strokeWidth={FINE_STROKE_WIDTH}
      />
      <circle cx="56.5" cy="95.5" r="2" fill={PALETTE.ink} stroke="none" />
      <circle cx="63.5" cy="95.5" r="2" fill={PALETTE.ink} stroke="none" />
      <path d="M58 105 V102.5 M62 105 V102.5" strokeWidth={FINE_STROKE_WIDTH} />
    </g>
  );
}
