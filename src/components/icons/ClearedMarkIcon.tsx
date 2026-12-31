import { FINE_STROKE_WIDTH, IconFrame, LOGO_VIEWBOX, shieldPath } from './IconFrame.tsx';
import { PALETTE } from './palette.ts';

/**
 * クリア済みの目印（緑の盾＋チェック）
 *
 * 設計意図:
 * - ヘッダーのクリア済みバッジで、文字の横に小さく出す。小さな表示用のため、ロゴと同じ viewBox 0 0 40 40 で描く
 * - イラストの状態の目印（StatusBadge の protected）と同じ「緑の盾＋チェック」の形にし、
 *   「守れた＝クリア」を全画面で同じ形で示す（色だけに頼らない：要件定義書 4.3）
 * - 既定では装飾扱い（意味は隣の文字「クリア済み」で伝える）
 */
export function ClearedMarkIcon({ className, title }: { className?: string; title?: string }) {
  return (
    <IconFrame viewBox={LOGO_VIEWBOX} className={className} title={title}>
      <path d={shieldPath(20, 19.5, 13)} fill={PALETTE.safe.fill} stroke={PALETTE.safe.line} strokeWidth={FINE_STROKE_WIDTH} />
      <path d="M13.5 20 L18 24.5 L27 15" stroke={PALETTE.paper} />
    </IconFrame>
  );
}
