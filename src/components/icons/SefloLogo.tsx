import { FINE_STROKE_WIDTH, IconFrame, LOGO_VIEWBOX } from './IconFrame.tsx';
import { PALETTE } from './palette.ts';

/**
 * Seflo のブランドロゴ（丸みのある盾の中に流れるライン）
 *
 * 設計意図:
 * - 「Security（盾）＋ Flow（流れるライン）」を1つの形で表す。ロゴのみ viewBox 0 0 40 40（要件定義書 4.2）
 * - 図形の path を定数として公開し、public/favicon.svg と同じ形であることをテストで保証する
 *   （ファビコンは静的ファイルのため、コンポーネントを直接使えない）
 */
export const LOGO_SHIELD_PATH = 'M20 3.5 L33.5 8.5 V19 C33.5 28 27.5 33.8 20 36.8 C12.5 33.8 6.5 28 6.5 19 V8.5 Z';
export const LOGO_FLOW_MAIN_PATH = 'M11 19.5 C14 15.5 17 15.5 20 19.5 C23 23.5 26 23.5 29 19.5';
export const LOGO_FLOW_SUB_PATH = 'M13.5 26 C15.5 24 17.5 24 19.5 26 C21.5 28 23.5 28 25.5 26';

export function SefloLogo({ className, title }: { className?: string; title?: string }) {
  return (
    <IconFrame viewBox={LOGO_VIEWBOX} className={className} title={title}>
      <path d={LOGO_SHIELD_PATH} fill={PALETTE.brandBase} stroke={PALETTE.brandBase} strokeWidth={FINE_STROKE_WIDTH} />
      <path d={LOGO_FLOW_MAIN_PATH} stroke={PALETTE.paper} strokeWidth={FINE_STROKE_WIDTH} />
      <path d={LOGO_FLOW_SUB_PATH} stroke={PALETTE.info.fill} strokeWidth={FINE_STROKE_WIDTH} />
      <circle cx="30.5" cy="17.5" r="1.6" fill={PALETTE.paper} stroke="none" />
    </IconFrame>
  );
}
