import { CrackLine, FINE_STROKE_WIDTH, IconFrame, StatusBadge } from './IconFrame.tsx';
import { PALETTE } from './palette.ts';
import type { StatusIconProps } from './types.ts';

/**
 * 定期的なパスワード変更の防御パーツ（回転する矢印と鍵）
 *
 * 設計意図: 防御配置フェーズで答えのヒントにならないよう、MFA と同じく防御系の色（青〜緑）で描く。
 * 状態ごとの見た目:
 * - normal：青い回転矢印と金色の鍵
 * - protected：背後に光（作動中）
 * - danger：矢印と鍵が灰色になり、ひびが入る（突破された）
 */

/*
 * 矢印の座標（中心 60,60・半径 38 の円周上）
 * - 上の弧：195° → 330°（時計回り）。矢じりは弧の終点から 330° の接線方向へ 13 伸ばす
 * - 下の弧：15° → 150°（時計回り）。矢じりは弧の終点から 150° の接線方向へ 13 伸ばす
 * - 矢じりの根元の幅は 11。先端までの長さを根元の幅より長くし、正三角形に見えて向きが曖昧になるのを防ぐ
 */
const UPPER_ARC = 'M23.3 50.2 A38 38 0 0 1 92.9 41';
const UPPER_ARROWHEAD = 'M97.7 38.3 L99.4 52.3 L88.1 43.8 Z';
const LOWER_ARC = 'M96.7 69.8 A38 38 0 0 1 27.1 79';
const LOWER_ARROWHEAD = 'M22.3 81.8 L20.6 67.7 L31.9 76.3 Z';

export function PasswordRefreshIcon({ status = 'normal', className, title }: StatusIconProps) {
  const isBroken = status === 'danger';
  const arrow = isBroken
    ? { fill: PALETTE.neutral.fill, line: PALETTE.neutral.dark }
    : { fill: PALETTE.info.fill, line: PALETTE.info.line };
  const keyFill = isBroken ? PALETTE.neutral.fill : PALETTE.gold;

  return (
    <IconFrame status={status} className={className} title={title}>
      {/* 下地の円。線だけの絵は他のイラストより軽く見えるため、面を足して重さを揃える */}
      {status === 'protected' ? (
        <circle cx="60" cy="60" r="46" fill={PALETTE.safe.pale} stroke="none" data-glow="true" />
      ) : (
        <circle cx="60" cy="60" r="46" fill={isBroken ? PALETTE.neutral.pale : PALETTE.info.pale} stroke="none" />
      )}
      {/* 回転する矢印 */}
      <path d={UPPER_ARC} stroke={arrow.line} />
      <path d={UPPER_ARROWHEAD} fill={arrow.fill} stroke={arrow.line} />
      <path d={LOWER_ARC} stroke={arrow.line} />
      <path d={LOWER_ARROWHEAD} fill={arrow.fill} stroke={arrow.line} />
      {/* 鍵 */}
      <circle cx="46" cy="60" r="11" fill={keyFill} />
      <circle cx="42.5" cy="60" r="3.5" fill={PALETTE.paper} strokeWidth={FINE_STROKE_WIDTH} />
      <path d="M56.5 56 H80 V64 H75 V69.5 H70 V64 H66 V67.5 H61.5 V64 H56.5" fill={keyFill} />
      {isBroken && <CrackLine d="M62 28 L56 44 L66 54 L58 72 L64 92" />}
      <StatusBadge status={status} />
    </IconFrame>
  );
}
