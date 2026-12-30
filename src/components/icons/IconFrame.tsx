import { useId, type ReactNode } from 'react';
import { PALETTE } from './palette.ts';
import type { IconStatus } from './types.ts';

/**
 * SVG イラストの共通部品
 *
 * 設計意図:
 * - viewBox・線幅・端点の丸み・輪郭色を IconFrame に集約し、各イラストで規格がぶれないようにする（要件定義書 4.2）
 * - 状態の目印（StatusBadge）を共通化し、「危険＝赤いギザギザ＋!」「防御＝緑の盾＋チェック」を全イラストで同じ形にする。
 *   色覚の多様性に配慮し、色だけでなく形で状態が分かるようにするため
 */

export const ICON_VIEWBOX = '0 0 120 120';
export const LOGO_VIEWBOX = '0 0 40 40';
/** 線幅の規格（要件定義書 4.2：2.5〜3） */
export const STROKE_WIDTH = 2.75;
/** 細部（顔のパーツ・小さな記号）に使う細めの線幅。規格の下限 */
export const FINE_STROKE_WIDTH = 2.5;
/** 太めの強調線。規格の上限 */
export const BOLD_STROKE_WIDTH = 3;

interface IconFrameProps {
  viewBox?: string;
  status?: IconStatus;
  className?: string;
  title?: string;
  children: ReactNode;
}

export function IconFrame({ viewBox = ICON_VIEWBOX, status, className, title, children }: IconFrameProps) {
  const titleId = useId();
  const a11yProps = title ? { role: 'img', 'aria-labelledby': titleId } : { 'aria-hidden': true };

  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox={viewBox}
      fill="none"
      stroke={PALETTE.ink}
      strokeWidth={STROKE_WIDTH}
      strokeLinecap="round"
      strokeLinejoin="round"
      focusable="false"
      className={className}
      data-status={status}
      {...a11yProps}
    >
      {title ? <title id={titleId}>{title}</title> : null}
      {children}
    </svg>
  );
}

/** 足元の影（ノード共通。ステージ上で同じ地面に立っているように見せる） */
export function GroundShadow() {
  return <ellipse cx="60" cy="110" rx="38" ry="5" fill={PALETTE.neutral.shadow} stroke="none" />;
}

/**
 * ギザギザの爆発形（攻撃・危険の形）の path を作る
 * @param spikes とげの数
 */
export function starburstPath(cx: number, cy: number, outerRadius: number, innerRadius: number, spikes: number): string {
  const points = Array.from({ length: spikes * 2 }, (_, index) => {
    const radius = index % 2 === 0 ? outerRadius : innerRadius;
    const angle = (Math.PI * index) / spikes - Math.PI / 2;
    return `${(cx + radius * Math.cos(angle)).toFixed(1)} ${(cy + radius * Math.sin(angle)).toFixed(1)}`;
  });
  return `M${points.join(' L')} Z`;
}

/** 盾の形の path（中心 cx, cy・幅 2w・高さ約 2.15w） */
export function shieldPath(cx: number, cy: number, halfWidth: number): string {
  const w = halfWidth;
  const top = cy - w * 1.15;
  const shoulder = cy - w * 0.75;
  const waist = cy + w * 0.1;
  const bottom = cy + w * 1.25;
  return [
    `M${cx} ${top}`,
    `L${cx + w} ${shoulder}`,
    `V${waist}`,
    `C${cx + w} ${cy + w * 0.75} ${cx + w * 0.5} ${cy + w * 1.05} ${cx} ${bottom}`,
    `C${cx - w * 0.5} ${cy + w * 1.05} ${cx - w} ${cy + w * 0.75} ${cx - w} ${waist}`,
    `V${shoulder}`,
    'Z',
  ].join(' ');
}

/**
 * 状態の目印（右上に重ねる）
 * - danger：赤いギザギザ＋「!」
 * - protected：緑の盾＋チェック
 * - normal：表示しない
 */
export function StatusBadge({ status, cx = 98, cy = 22 }: { status: IconStatus; cx?: number; cy?: number }) {
  if (status === 'danger') {
    return (
      <g data-badge="danger">
        <path d={starburstPath(cx, cy, 16, 11, 9)} fill={PALETTE.danger.fill} stroke={PALETTE.danger.line} />
        <path d={`M${cx} ${cy - 7} V${cy + 1.5}`} stroke={PALETTE.paper} strokeWidth={BOLD_STROKE_WIDTH} />
        <circle cx={cx} cy={cy + 6.5} r="2" fill={PALETTE.paper} stroke="none" />
      </g>
    );
  }
  if (status === 'protected') {
    return (
      <g data-badge="protected">
        <path d={shieldPath(cx, cy, 12)} fill={PALETTE.safe.fill} stroke={PALETTE.safe.line} />
        <path
          d={`M${cx - 6} ${cy + 1} L${cx - 1.5} ${cy + 5.5} L${cx + 6.5} ${cy - 4.5}`}
          stroke={PALETTE.paper}
          strokeWidth={BOLD_STROKE_WIDTH}
        />
      </g>
    );
  }
  return null;
}

/** ひび割れ（防御パーツが突破された・無効化された状態） */
export function CrackLine({ d }: { d: string }) {
  return <path d={d} stroke={PALETTE.danger.line} strokeWidth={BOLD_STROKE_WIDTH} data-crack="true" />;
}
