import type { StepOutcome } from '../../domain/scenarioPlayer.ts';
import { isDefendableStep, type Scenario, type ScenarioNode } from '../../schemas/scenario.ts';

/**
 * ステージの座標計算（純粋関数）
 *
 * 設計意図:
 * - 横並び（PC・タブレット）と縦並び（スマホ）で変わるのは「ノードの座標」だけにし、通信線・防御スロット・
 *   アセットの動きは同じ計算で求める（要件定義書 3.3）。描画側はここが返す % の座標を置くだけにする
 * - 通信は両端を結ぶ緩い弧（2次ベジェ曲線）で描く。直線だと、攻撃者→サーバーの通信が社員のPCの上を
 *   通り抜けて「PCを経由した」ように見えるため（ADR-009）
 * - 位置は %（ステージの幅・高さに対する割合）で持つ。ただし距離やふくらみは、ステージの縦横比を掛けた
 *   「見た目の座標（units）」で計算する。幅と高さで 1% の長さが違うため、% のままだと弧や余白が歪む
 * - ノード・アセット・スロットの大きさもステージの幅に対する割合で決める。画面幅が変わっても、
 *   重なりの計算と見た目が一致するようにするため
 */

export type StageOrientation = 'horizontal' | 'vertical';

/** ステージ上の位置（ステージの幅・高さに対する %） */
export interface StagePoint {
  readonly x: number;
  readonly y: number;
}

/** 2次ベジェ曲線の経路（すべて %） */
export interface StagePath {
  readonly start: StagePoint;
  readonly control: StagePoint;
  readonly end: StagePoint;
}

export interface StageMetrics {
  /** ステージの縦横比（幅:高さ） */
  readonly aspect: { readonly width: number; readonly height: number };
  /** 各要素の一辺の長さ（ステージの幅に対する割合 0〜1） */
  readonly nodeSize: number;
  readonly assetSize: number;
  readonly slotSize: number;
  /** しぐさの吹き出し（偽のログイン画面など）の一辺。中の入力欄が見分けられる大きさにする（ADR-013） */
  readonly gestureSize: number;
  /**
   * 距離に対する弧のふくらみ（頂点の高さ）の割合
   * 縦並びは画面の幅が狭く、ノードの名前と防御スロットが近づきやすいため、横並びより大きくふくらませる
   */
  readonly arcRatio: number;
}

const HORIZONTAL_METRICS: StageMetrics = {
  aspect: { width: 16, height: 6 },
  nodeSize: 0.1,
  assetSize: 0.06,
  slotSize: 0.065,
  gestureSize: 0.11,
  arcRatio: 0.25,
};

/** 縦並びの幅と、ノード1つあたりの高さ（幅を 4 としたときの比）。スマホの1画面にステージと下部バーが収まる高さにする */
const VERTICAL_WIDTH = 4;
const VERTICAL_ROW_HEIGHT = 1.7;
/**
 * 縦並びの高さの上限（ノード3つ分）。390×844 のスマホで、ステージと下部バーが1画面に収まることを確かめた高さ
 * 設計意図: ノードが4つ以上のときに高さを伸ばすと、下のノードが固定の下部バーに隠れ、大事な場面（本物のサービスに
 * 届く瞬間など）が見えなくなる。そこで高さは伸ばさず、段の間隔とイラスト・アセット・スロット・吹き出しの大きさを
 * 同じ割合で縮める（ノード4つなら 3/4）。伸ばしたときの配置をそのまま縮めた形になるため、重ならない関係も変わらない。
 * 画面の幅で縮まない名前の文字は、ブラウザでの確認で重ならないことを確かめる（ADR-016）
 */
const VERTICAL_MAX_ROWS = 3;
/** 弧のふくらみの上限（ステージの短い辺に対する割合）。長い通信で弧がステージの外へ出ないようにする */
const ARC_MAX_RATIO = 0.36;
/** 防御スロットとノードの間隔（ノードの半径に対する倍率）。四角いイラストの角や、スロットの名前とも重ならないようにする */
const SLOT_CLEARANCE = 1.7;
/**
 * アセットの出発・到着位置：ノードの縁から、アセットの半径の何倍だけ外に中心を置くか。
 * ノードの顔や目印を隠さないため（アセットはノードの四角い枠の角に少しかかる程度に止まる）
 */
const ASSET_DOCK = 0.8;
/** ブロックされたアセットが当たる位置（スロットの中心からの距離。アセットの半径に対する倍率＋スロットの半径） */
const ASSET_HIT = 0.6;
/** 弾き返される距離（アセットの半径に対する倍率） */
const ASSET_BOUNCE = 2.5;
/** ブロック時のアニメーションのうち、スロットへ向かう部分の割合（残りが弾き返し） */
const BLOCK_TRAVEL_SHARE = 0.75;
/** アセットの移動に使うキーフレームの数 */
const ASSET_KEYFRAMES = 12;
/** t（曲線上の位置 0〜1）を探すときの刻み */
const T_STEP = 0.005;
/**
 * しぐさのあるステップで、アセットが出発点で待つ割合（移動のアニメーション全体に対する割合）
 * 設計意図: しぐさ（入力など）を見せてから出発させ、「入力したから盗まれた」の順に見せる。
 * 待つ時間は移動の時間の中から取り、着いた後の演出の時間（ADR-010）は削らない（ADR-013）
 */
export const GESTURE_PRELUDE_SHARE = 0.45;
/**
 * しぐさの吹き出しとノードの縁の間隔（ノードの半径に対する倍率）
 * ノードの下の名前は、イラストより少し広くなりうる（「社内サーバー」など）。横に置いたときも名前にかからない幅にする
 */
const GESTURE_GAP = 0.25;
/** ノードの下の名前の高さ（ノードの半径に対する倍率）。吹き出しをノードの下に置くときに避ける */
const LABEL_CLEARANCE = 0.55;

const CENTER: StagePoint = { x: 50, y: 50 };

export function getStageMetrics(orientation: StageOrientation, nodeCount: number): StageMetrics {
  if (orientation === 'horizontal') return HORIZONTAL_METRICS;
  const rows = Math.max(nodeCount, 2);
  const shownRows = Math.min(rows, VERTICAL_MAX_ROWS);
  // 段を詰める割合（ノードが3つ以下なら 1 で、今までと同じ）
  const scale = shownRows / rows;
  return {
    aspect: { width: VERTICAL_WIDTH, height: shownRows * VERTICAL_ROW_HEIGHT },
    nodeSize: 0.22 * scale,
    assetSize: 0.14 * scale,
    slotSize: 0.15 * scale,
    gestureSize: 0.3 * scale,
    arcRatio: 0.35,
  };
}

/**
 * ノードの座標
 * - 横並び：シナリオ JSON の x, y（%）をそのまま使う
 * - 縦並び：x の小さい順（同じ x は nodes の順）に、上から等間隔に並べる（要件定義書 3.3 改訂）
 */
export function computeNodePositions(
  nodes: readonly ScenarioNode[],
  orientation: StageOrientation,
): Record<string, StagePoint> {
  if (orientation === 'horizontal') {
    return Object.fromEntries(nodes.map((node) => [node.id, { x: node.x, y: node.y }]));
  }
  // Array.prototype.sort は安定ソートのため、同じ x のノードは nodes の順のまま残る
  const ordered = [...nodes].sort((a, b) => a.x - b.x);
  return Object.fromEntries(
    ordered.map((node, rank) => [node.id, { x: 50, y: ((rank + 0.5) / ordered.length) * 100 }]),
  );
}

function toUnits(point: StagePoint, metrics: StageMetrics): StagePoint {
  return { x: point.x * metrics.aspect.width, y: point.y * metrics.aspect.height };
}

function fromUnits(point: StagePoint, metrics: StageMetrics): StagePoint {
  return { x: point.x / metrics.aspect.width, y: point.y / metrics.aspect.height };
}

/** 要素の半径（見た目の座標）。size はステージの幅に対する割合 */
export function radiusInUnits(size: number, metrics: StageMetrics): number {
  return (size * 100 * metrics.aspect.width) / 2;
}

/** 2点間の見た目の距離 */
export function distanceInUnits(a: StagePoint, b: StagePoint, metrics: StageMetrics): number {
  const pa = toUnits(a, metrics);
  const pb = toUnits(b, metrics);
  return Math.hypot(pb.x - pa.x, pb.y - pa.y);
}

/**
 * 2つのノードを結ぶ弧
 * - 進行方向の左側へふくらませる。往路と復路が別の弧になり、流れの向きが分かりやすくなる
 * - 頂点がステージの外（アセットが見切れる位置）に出る場合は反対側へ曲げ、どちらも出る場合は直線にする
 */
export function computeArc(from: StagePoint, to: StagePoint, metrics: StageMetrics): StagePath {
  const straight: StagePath = { start: from, control: { x: (from.x + to.x) / 2, y: (from.y + to.y) / 2 }, end: to };
  const p0 = toUnits(from, metrics);
  const p2 = toUnits(to, metrics);
  const dx = p2.x - p0.x;
  const dy = p2.y - p0.y;
  const distance = Math.hypot(dx, dy);
  if (distance === 0) return straight;

  const width = 100 * metrics.aspect.width;
  const height = 100 * metrics.aspect.height;
  // 画面座標（y は下向き）で、進行方向の左側を指す単位ベクトル
  const normal = { x: dy / distance, y: -dx / distance };
  const bulge = Math.min(distance * metrics.arcRatio, Math.min(width, height) * ARC_MAX_RATIO);
  const margin = radiusInUnits(metrics.assetSize, metrics);
  const mid = { x: (p0.x + p2.x) / 2, y: (p0.y + p2.y) / 2 };

  for (const sign of [1, -1]) {
    const peak = { x: mid.x + normal.x * bulge * sign, y: mid.y + normal.y * bulge * sign };
    const fits = peak.x >= margin && peak.x <= width - margin && peak.y >= margin && peak.y <= height - margin;
    if (fits) {
      // 2次ベジェ曲線の頂点（t=0.5）は、中点から制御点までの距離のちょうど半分の位置にくる
      const control = { x: mid.x + normal.x * bulge * 2 * sign, y: mid.y + normal.y * bulge * 2 * sign };
      return { start: from, control: fromUnits(control, metrics), end: to };
    }
  }
  return straight;
}

/** 曲線上の点（t：0＝出発点、1＝到着点）。% のままでも見た目の座標と同じ曲線になる（拡大縮小は曲線を保つ） */
export function pointOnPath(path: StagePath, t: number): StagePoint {
  const u = 1 - t;
  return {
    x: u * u * path.start.x + 2 * u * t * path.control.x + t * t * path.end.x,
    y: u * u * path.start.y + 2 * u * t * path.control.y + t * t * path.end.y,
  };
}

/** 曲線の 0〜t の部分（ド・カステリョの分割） */
export function subPath(path: StagePath, t: number): StagePath {
  return {
    start: path.start,
    control: {
      x: path.start.x + (path.control.x - path.start.x) * t,
      y: path.start.y + (path.control.y - path.start.y) * t,
    },
    end: pointOnPath(path, t),
  };
}

/**
 * t を startT から endT へ動かし、anchor からの見た目の距離が minDistance 以上になる最初の t
 * （見つからなければ endT）
 */
export function findTAwayFrom(
  path: StagePath,
  anchor: StagePoint,
  minDistance: number,
  metrics: StageMetrics,
  startT: number,
  endT: number,
): number {
  const direction = endT >= startT ? 1 : -1;
  const count = Math.ceil(Math.abs(endT - startT) / T_STEP);
  for (let index = 0; index <= count; index += 1) {
    const t = index === count ? endT : startT + direction * index * T_STEP;
    if (distanceInUnits(pointOnPath(path, t), anchor, metrics) >= minDistance) return t;
  }
  return endT;
}

/** 曲線上で anchor に最も近い点の t */
export function nearestT(path: StagePath, anchor: StagePoint, metrics: StageMetrics): number {
  let bestT = 0;
  let bestDistance = Number.POSITIVE_INFINITY;
  const count = Math.round(1 / T_STEP);
  for (let index = 0; index <= count; index += 1) {
    const t = index / count;
    const distance = distanceInUnits(pointOnPath(path, t), anchor, metrics);
    if (distance < bestDistance) {
      bestDistance = distance;
      bestT = t;
    }
  }
  return bestT;
}

export interface SlotLayout {
  /** スロットの中心 */
  readonly point: StagePoint;
  /** スロットが守る通信の経路（防御配置フェーズで「攻撃がここを通る」目安として薄く描く） */
  readonly guide: StagePath;
}

export interface StageLayout {
  readonly orientation: StageOrientation;
  readonly metrics: StageMetrics;
  readonly nodes: Readonly<Record<string, StagePoint>>;
  /** ステップごとの通信の経路（steps と同じ順） */
  readonly paths: readonly StagePath[];
  readonly slots: Readonly<Record<string, SlotLayout>>;
}

/**
 * ステージ全体の配置
 * - 防御スロットは、そのスロットの正解で止まるステップの経路上で、targetNode の手前に置く（要件定義書 3.2 B 改訂）。
 *   位置を決めるためだけに correctDefenseId を使い、どのパーツが正解かは画面に出さない
 */
export function computeStageLayout(scenario: Scenario, orientation: StageOrientation): StageLayout {
  const metrics = getStageMetrics(orientation, scenario.nodes.length);
  const nodes = computeNodePositions(scenario.nodes, orientation);
  const positionOf = (id: string) => nodes[id] ?? CENTER;
  const paths = scenario.steps.map((step) => computeArc(positionOf(step.from), positionOf(step.to), metrics));

  const nodeRadius = radiusInUnits(metrics.nodeSize, metrics);
  const slotRadius = radiusInUnits(metrics.slotSize, metrics);
  const slots: Record<string, SlotLayout> = {};
  for (const slot of scenario.defenseSlots) {
    const stepIndex = scenario.steps.findIndex(
      (step) => isDefendableStep(step) && step.blockedBy === slot.correctDefenseId,
    );
    const step = scenario.steps[stepIndex];
    const target = positionOf(slot.targetNode);
    const stepPath = paths[stepIndex];
    // 止めるステップの到着先が targetNode でない（データ上ありうる）場合は、そのステップの出発点から targetNode への弧を使う
    const guide =
      step && stepPath && step.to === slot.targetNode
        ? stepPath
        : computeArc(step ? positionOf(step.from) : CENTER, target, metrics);
    const t = findTAwayFrom(guide, target, nodeRadius * SLOT_CLEARANCE + slotRadius, metrics, 1, 0.5);
    slots[slot.id] = { point: pointOnPath(guide, t), guide };
  }

  return { orientation, metrics, nodes, paths, slots };
}

/** なめらかに加速・減速する（0〜1 → 0〜1） */
function easeInOut(progress: number): number {
  return (1 - Math.cos(Math.PI * progress)) / 2;
}

function samplePath(path: StagePath, startT: number, endT: number, count: number): StagePoint[] {
  return Array.from({ length: count }, (_, index) =>
    pointOnPath(path, startT + (endT - startT) * easeInOut(index / (count - 1))),
  );
}

export interface AssetMotion {
  /** アセットが通る点（最後の点で止まる） */
  readonly points: readonly StagePoint[];
  /** 各点に着く時刻（0〜1。Motion の times にそのまま渡す） */
  readonly times: readonly number[];
  /** 通信線として描く経路（ブロックされた場合は当たった位置まで） */
  readonly trail: StagePath;
}

/**
 * 表示中のステップでアセットがどう動くか
 * - 出発・到着はノードの中心ではなく縁に置き、ノードのイラスト（表情・金庫）を隠さない
 * - ブロック：スロットの手前で当たって弾き返される
 * - それ以外（通常・防御なし・すり抜け）：到着先まで進む。すり抜けはスロットの上を通過する
 * - しぐさのあるステップ（steps[].gesture）：初めの GESTURE_PRELUDE_SHARE の間は出発点で待ち、残りの時間で同じ経路を動く。
 *   アニメーション全体の長さと終わる位置は変えないため、着いた合図（onAnimationComplete）と着いた後の時間はそのまま
 */
export function getAssetMotion(
  scenario: Scenario,
  layout: StageLayout,
  stepIndex: number,
  outcome: StepOutcome | null,
): AssetMotion | null {
  const motion = computeTravel(scenario, layout, stepIndex, outcome);
  if (!motion || !scenario.steps[stepIndex]?.gesture) return motion;
  const first = motion.points[0];
  if (!first) return motion;
  return {
    points: [first, ...motion.points],
    times: [0, ...motion.times.map((time) => GESTURE_PRELUDE_SHARE + (1 - GESTURE_PRELUDE_SHARE) * time)],
    trail: motion.trail,
  };
}

/** 待つ区間を含めない、出発から到着（または弾き返し）までの動き */
function computeTravel(
  scenario: Scenario,
  layout: StageLayout,
  stepIndex: number,
  outcome: StepOutcome | null,
): AssetMotion | null {
  const path = layout.paths[stepIndex];
  const step = scenario.steps[stepIndex];
  if (!path || !step) return null;

  const { metrics } = layout;
  const nodeRadius = radiusInUnits(metrics.nodeSize, metrics);
  const assetRadius = radiusInUnits(metrics.assetSize, metrics);
  const dockDistance = nodeRadius + assetRadius * ASSET_DOCK;
  const startT = findTAwayFrom(path, path.start, dockDistance, metrics, 0, 0.5);

  if (outcome === 'blocked' && isDefendableStep(step)) {
    const guardingSlot = scenario.defenseSlots.find((slot) => slot.correctDefenseId === step.blockedBy);
    const slotPoint = guardingSlot ? layout.slots[guardingSlot.id]?.point : undefined;
    if (slotPoint) {
      const slotRadius = radiusInUnits(metrics.slotSize, metrics);
      const slotT = nearestT(path, slotPoint, metrics);
      const hitT = findTAwayFrom(path, slotPoint, slotRadius + assetRadius * ASSET_HIT, metrics, slotT, startT);
      const hitPoint = pointOnPath(path, hitT);
      const bounceT = findTAwayFrom(path, hitPoint, assetRadius * ASSET_BOUNCE, metrics, hitT, startT);
      const travel = samplePath(path, startT, hitT, ASSET_KEYFRAMES);
      return {
        points: [...travel, pointOnPath(path, bounceT)],
        times: [...travel.map((_, index) => (BLOCK_TRAVEL_SHARE * index) / (travel.length - 1)), 1],
        trail: subPath(path, hitT),
      };
    }
  }

  const endT = findTAwayFrom(path, path.end, dockDistance, metrics, 1, 0.5);
  const points = samplePath(path, startT, endT, ASSET_KEYFRAMES);
  return { points, times: points.map((_, index) => index / (points.length - 1)), trail: path };
}

/** しぐさの吹き出しを、ノードのどちら側に出すか */
export type GestureSide = 'above' | 'below' | 'left' | 'right';

export interface GesturePlacement {
  /** 吹き出しの中心（%） */
  readonly center: StagePoint;
  /** ノードから見た吹き出しの向き（吹き出しの「しっぽ」は反対側、つまりノードへ向ける） */
  readonly side: GestureSide;
}

/** 吹き出しを置く向き（見た目の座標での単位ベクトル） */
const SIDE_DIRECTIONS: Record<GestureSide, StagePoint> = {
  above: { x: 0, y: -1 },
  below: { x: 0, y: 1 },
  left: { x: -1, y: 0 },
  right: { x: 1, y: 0 },
};

/**
 * しぐさの吹き出しの位置（そのステップの出発点のノードの横）
 * - 横並びはノードの上か下、縦並びは左か右に置く。ステージの長い辺の向きには、ほかのノードが並ぶため
 * - そのステップの弧がふくらむ側の反対に置く。出発するアセットと通信線に重ならないようにするため
 * - 下に置くときは、ノードの下の名前の分だけ離す。ステージからはみ出す向きは選ばない（どちらもはみ出すなら、はじめの候補）
 */
export function getGesturePlacement(layout: StageLayout, stepIndex: number): GesturePlacement | null {
  const path = layout.paths[stepIndex];
  if (!path) return null;
  const { metrics } = layout;
  const start = toUnits(path.start, metrics);
  const control = toUnits(path.control, metrics);
  const end = toUnits(path.end, metrics);
  // 弧は中点から制御点の向きへふくらむ（直線のときは 0）
  const bulge = { x: control.x - (start.x + end.x) / 2, y: control.y - (start.y + end.y) / 2 };
  const candidates: readonly GestureSide[] =
    layout.orientation === 'horizontal'
      ? bulge.y >= 0
        ? ['above', 'below']
        : ['below', 'above']
      : bulge.x >= 0
        ? ['left', 'right']
        : ['right', 'left'];

  const nodeRadius = radiusInUnits(metrics.nodeSize, metrics);
  const half = radiusInUnits(metrics.gestureSize, metrics);
  const width = 100 * metrics.aspect.width;
  const height = 100 * metrics.aspect.height;
  const placeAt = (side: GestureSide): StagePoint => {
    const direction = SIDE_DIRECTIONS[side];
    const distance = nodeRadius * (1 + GESTURE_GAP + (side === 'below' ? LABEL_CLEARANCE : 0)) + half;
    return { x: start.x + direction.x * distance, y: start.y + direction.y * distance };
  };
  const fits = (center: StagePoint) =>
    center.x - half >= 0 && center.x + half <= width && center.y - half >= 0 && center.y + half <= height;

  const side = candidates.find((candidate) => fits(placeAt(candidate))) ?? candidates[0] ?? 'above';
  return { center: fromUnits(placeAt(side), metrics), side };
}

/** SVG（viewBox 0 0 100 100）の path 属性に変換する */
export function toSvgPathData(path: StagePath): string {
  const format = (value: number) => String(Number(value.toFixed(2)));
  const { start, control, end } = path;
  return `M${format(start.x)} ${format(start.y)} Q${format(control.x)} ${format(control.y)} ${format(end.x)} ${format(end.y)}`;
}

export interface PopupPlacement {
  /** 吹き出しの横位置（中心、%） */
  readonly x: number;
  /** 吹き出しを寄せる縦位置（要素の上端または下端、%） */
  readonly edgeY: number;
  /** 要素の上下どちらに出すか */
  readonly side: 'above' | 'below';
}

/**
 * 用語ポップアップ（吹き出し）の位置
 * - 横並び：ステージの上半分にある要素は下に、それ以外は上に出す。横位置はステージの端からはみ出さないよう寄せる
 * - 縦並び：上半分の要素は下に、下半分の要素は上に出す（幅はステージいっぱい）
 * @param size 吹き出しを出す要素の一辺（ステージの幅に対する割合）
 */
export function getPopupPlacement(anchor: StagePoint, size: number, layout: StageLayout): PopupPlacement {
  // 要素の半分の高さを、ステージの高さに対する % に直す
  const halfHeight = radiusInUnits(size, layout.metrics) / layout.metrics.aspect.height;
  if (layout.orientation === 'horizontal') {
    const side = anchor.y >= 45 ? 'above' : 'below';
    return {
      x: Math.min(Math.max(anchor.x, 20), 80),
      edgeY: side === 'above' ? anchor.y - halfHeight : anchor.y + halfHeight,
      side,
    };
  }
  const side = anchor.y < 50 ? 'below' : 'above';
  return { x: 50, edgeY: side === 'above' ? anchor.y - halfHeight : anchor.y + halfHeight, side };
}
