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

/**
 * 防御配置フェーズで、スロットの横に出す「防御スロット」の名札の置き場所（スロットから見た向き：ADR-020）
 * - below / above：スロットの下・上の中央 ／ below-right・above-right：下・上に置き、左端をスロットの左端にそろえて右へ伸ばす
 * - below-left・above-left：右端をスロットの右端にそろえて左へ伸ばす ／ right / left：スロットの右・左の中央
 */
export type SlotTagPlacement =
  | 'below'
  | 'below-right'
  | 'below-left'
  | 'above'
  | 'above-right'
  | 'above-left'
  | 'right'
  | 'left';

export interface SlotLayout {
  /** スロットの中心 */
  readonly point: StagePoint;
  /** スロットが守る通信の経路（防御配置フェーズで「攻撃がここを通る」目安として薄く描く） */
  readonly guide: StagePath;
  /** 「防御スロット」の名札の置き場所（ADR-020） */
  readonly tag: SlotTagPlacement;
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
 * 画面の幅で縮まない文字（名札・ノードの名前）の見積もり（px。2027-01-01 にブラウザで測った値：ADR-020）
 *
 * 設計意図:
 * - ノード・スロットはステージの幅に対する割合で大きさが決まるが、文字は px のまま。ステージが狭いほど、文字が相対的に大きくなる
 * - そこで、一番狭いステージ（縦並び：360px の画面で 310px、横並び：768px の画面で 702px）で見積もる。
 *   広いステージでは、名札はスロットの同じ縁から、より小さく伸びるだけなので、狭い幅で重ならなければ広い幅でも重ならない
 * - ステージの余白や文字の大きさ（DefenseSlot・StageNode のクラス）を変えたら、この値もブラウザで測り直す
 */
export const TEXT_ESTIMATES = {
  /** 一番狭いステージの幅 */
  narrowestStagePx: { vertical: 310, horizontal: 702 },
  /** 「防御スロット」の名札（text-xs の6文字＋左右の余白 px-1.5）と、スロットとの間（mt-2 など） */
  slotTag: { width: 84, height: 16, gap: 8 },
  /** ノードの名前の文字の大きさ（text-xs・md:text-sm）と行の高さ。横並びは md 以上の幅だけで使う */
  labelFontPx: { vertical: 12, horizontal: 14 },
  labelLineHeightPx: { vertical: 16, horizontal: 20 },
  /** ノードの名前の余白（左右 px-2・上下 py-0.5）、絵との間（mt-0.5）、1行の幅の上限（max-w-40） */
  labelPaddingPx: { x: 16, y: 4 },
  labelGapPx: 2,
  labelMaxWidthPx: 160,
  /** 名札と、ほかの要素との間に最低限あける幅 */
  clearancePx: 2,
  /** 防御配置フェーズのスロットの光の縁（-inset-2）。ほかのスロットの名札がかからないようにする */
  slotGlowPx: 8,
} as const;

/** 見た目の座標の四角形（左上と右下） */
export interface UnitBox {
  readonly left: number;
  readonly top: number;
  readonly right: number;
  readonly bottom: number;
}

/** 一番狭いステージで、1px が見た目の座標でいくつになるか */
function unitsPerPx(layoutMetrics: StageMetrics, orientation: StageOrientation): number {
  return (100 * layoutMetrics.aspect.width) / TEXT_ESTIMATES.narrowestStagePx[orientation];
}

/** 文字列のおおよその幅（文字の大きさに対する倍率）。全角は 1、半角（英数字・記号・空白）は 0.65 で見積もる */
function estimateTextEm(text: string): number {
  return [...text].reduce((sum, char) => sum + (/[\x20-\x7e]/.test(char) ? 0.65 : 1), 0);
}

/**
 * ノードの下の名前の四角形（一番狭いステージでの見積もり：見た目の座標）
 * 1行の幅の上限を超える名前は折り返すため、行を増やして見積もる
 */
export function estimateNodeLabelBox(
  point: StagePoint,
  label: string,
  metrics: StageMetrics,
  orientation: StageOrientation,
): UnitBox {
  const k = unitsPerPx(metrics, orientation);
  const fontPx = TEXT_ESTIMATES.labelFontPx[orientation];
  const textPx = estimateTextEm(label) * fontPx;
  const lines = Math.max(1, Math.ceil(textPx / (TEXT_ESTIMATES.labelMaxWidthPx - TEXT_ESTIMATES.labelPaddingPx.x)));
  const widthPx = Math.min(textPx + TEXT_ESTIMATES.labelPaddingPx.x, TEXT_ESTIMATES.labelMaxWidthPx);
  const heightPx = lines * TEXT_ESTIMATES.labelLineHeightPx[orientation] + TEXT_ESTIMATES.labelPaddingPx.y;
  const center = toUnits(point, metrics);
  const top = center.y + radiusInUnits(metrics.nodeSize, metrics) + TEXT_ESTIMATES.labelGapPx * k;
  return {
    left: center.x - (widthPx * k) / 2,
    top,
    right: center.x + (widthPx * k) / 2,
    bottom: top + heightPx * k,
  };
}

/** 指定の置き場所に出したときの、名札の四角形（一番狭いステージでの見積もり：見た目の座標） */
export function getSlotTagBox(
  slotPoint: StagePoint,
  placement: SlotTagPlacement,
  metrics: StageMetrics,
  orientation: StageOrientation,
): UnitBox {
  const k = unitsPerPx(metrics, orientation);
  const width = TEXT_ESTIMATES.slotTag.width * k;
  const height = TEXT_ESTIMATES.slotTag.height * k;
  const gap = TEXT_ESTIMATES.slotTag.gap * k;
  const half = radiusInUnits(metrics.slotSize, metrics);
  const { x, y } = toUnits(slotPoint, metrics);
  const [side, align] = placement.split('-') as [string, string | undefined];
  const boxAt = (left: number, top: number): UnitBox => ({ left, top, right: left + width, bottom: top + height });
  if (side === 'right') return boxAt(x + half + gap, y - height / 2);
  if (side === 'left') return boxAt(x - half - gap - width, y - height / 2);
  const top = side === 'below' ? y + half + gap : y - half - gap - height;
  if (align === 'right') return boxAt(x - half, top);
  if (align === 'left') return boxAt(x + half - width, top);
  return boxAt(x - width / 2, top);
}

function boxesOverlap(a: UnitBox, b: UnitBox, margin: number): boolean {
  return a.left < b.right + margin && b.left < a.right + margin && a.top < b.bottom + margin && b.top < a.bottom + margin;
}

/**
 * 「防御スロット」の名札の置き場所を選ぶ（ADR-020）
 *
 * 設計意図:
 * - ノードが4つ以上の縦並びなどで、スロットの下に置いた名札が、スロットが守るノードの絵に重なっていた（ADR-018 の再評価トリガー）。
 *   候補を順に試し、どのノードの絵の枠・名前、ほかのスロット（光の縁まで）にも重ならず、ステージに収まる最初の場所を選ぶ
 * - はじめの候補は、今までと同じ「下の中央」。次は、スロットが守るノードから離れる向き（ノードより右にあるスロットなら右）を先に試す
 * - どれも重なる場合は「下の中央」にする（同梱のシナリオでは起きないことを、テストで確かめる）
 */
function chooseSlotTag(
  slotId: string,
  slotPoint: StagePoint,
  targetPoint: StagePoint,
  scenario: Scenario,
  nodes: Readonly<Record<string, StagePoint>>,
  slotPoints: Readonly<Record<string, StagePoint>>,
  metrics: StageMetrics,
  orientation: StageOrientation,
): SlotTagPlacement {
  const k = unitsPerPx(metrics, orientation);
  const nodeHalf = radiusInUnits(metrics.nodeSize, metrics);
  const slotHalf = radiusInUnits(metrics.slotSize, metrics) + TEXT_ESTIMATES.slotGlowPx * k;
  const obstacles: UnitBox[] = [];
  for (const node of scenario.nodes) {
    const point = nodes[node.id];
    if (!point) continue;
    const center = toUnits(point, metrics);
    obstacles.push({ left: center.x - nodeHalf, top: center.y - nodeHalf, right: center.x + nodeHalf, bottom: center.y + nodeHalf });
    obstacles.push(estimateNodeLabelBox(point, node.label, metrics, orientation));
  }
  for (const [otherId, point] of Object.entries(slotPoints)) {
    if (otherId === slotId) continue;
    const center = toUnits(point, metrics);
    obstacles.push({ left: center.x - slotHalf, top: center.y - slotHalf, right: center.x + slotHalf, bottom: center.y + slotHalf });
  }

  const width = 100 * metrics.aspect.width;
  const height = 100 * metrics.aspect.height;
  const margin = TEXT_ESTIMATES.clearancePx * k;
  const away = slotPoint.x >= targetPoint.x ? 'right' : 'left';
  const toward = away === 'right' ? 'left' : 'right';
  const candidates: readonly SlotTagPlacement[] = [
    'below',
    `below-${away}`,
    away,
    'above',
    `above-${away}`,
    `below-${toward}`,
    toward,
    `above-${toward}`,
  ];
  const fits = (box: UnitBox) =>
    box.left >= 0 &&
    box.right <= width &&
    box.top >= 0 &&
    box.bottom <= height &&
    obstacles.every((obstacle) => !boxesOverlap(box, obstacle, margin));
  return candidates.find((candidate) => fits(getSlotTagBox(slotPoint, candidate, metrics, orientation))) ?? 'below';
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
  const slotPlaces: Record<string, { point: StagePoint; guide: StagePath }> = {};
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
    slotPlaces[slot.id] = { point: pointOnPath(guide, t), guide };
  }

  // 名札は、すべてのスロットの位置が決まってから選ぶ（ほかのスロットに重ならないようにするため）
  const slotPoints = Object.fromEntries(Object.entries(slotPlaces).map(([id, place]) => [id, place.point]));
  const slots: Record<string, SlotLayout> = {};
  for (const slot of scenario.defenseSlots) {
    const place = slotPlaces[slot.id];
    if (!place) continue;
    const tag = chooseSlotTag(slot.id, place.point, positionOf(slot.targetNode), scenario, nodes, slotPoints, metrics, orientation);
    slots[slot.id] = { ...place, tag };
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

/**
 * 一斉に押し寄せるステップ（steps[].swarm：ADR-022）で、出発する順の列（中央を 0 とした番号）
 * - 最後に出発する1つを中央（元の経路の上）にする。通信線と同じ道を通り、着いた合図もこれが出すため
 * - 数はシナリオ JSON に書かせず、この並びで固定する。書ける値を増やすと、重ならないことを確かめる組み合わせが増えるため
 */
const SWARM_LANES: readonly number[] = [-1, 2, -2, 1, 0];
/** 一斉に押し寄せるステップで、同時に動かすアセットの数 */
export const SWARM_COPY_COUNT = SWARM_LANES.length;
/** 群れの1つ1つの大きさ（ふつうのアセットに対する倍率）。5つ並んでも、ノードと名前を覆い尽くさない大きさにする */
export const SWARM_ASSET_SCALE = 0.7;
/**
 * 最後の1つが出発するまでの時間（移動のアニメーション全体に対する割合）
 * 1つ1つは残りの時間で同じ速さで動き、最後の1つがちょうど終わりの時刻に着く
 */
export const SWARM_STAGGER_SHARE = 0.3;
/** 隣の列との間隔（群れのアセットの半径に対する倍率） */
const SWARM_LANE_GAP = 0.9;
/** 着いたときの横の広がり（出発のときの広がりに対する割合）。一点に寄り集まりつつ、何個も届いたことが見える幅を残す */
const SWARM_END_SPREAD = 0.3;

/** ステップで動かすアセット1つ分 */
export interface AssetCopy {
  readonly motion: AssetMotion;
  /** 一辺の長さ（ふつうのアセットに対する倍率） */
  readonly scale: number;
}

/**
 * 表示中のステップで動かすアセットの一覧（ADR-022）
 *
 * 設計意図:
 * - ふつうのステップは、今までどおり getAssetMotion の動き1つだけを返す（同梱の全シナリオで、今と同じになることをテストする）
 * - 一斉に押し寄せるステップ（steps[].swarm）は、同じ動きを横へずらした SWARM_COPY_COUNT 個を返す。
 *   横のずれは、出発のときに広く、着くにつれて狭くする。「あちこちから一か所へ押し寄せる」ように見せるため。
 *   狭め方は、道のりの進み具合（時刻ではなく、点の順番）の2乗で早めに狭める。止められるときは移動が短い時間に詰まるため、
 *   時刻で決めると狭め方が遅れる。弧の頂点（ステージの端に近い）や、途中のノードの名前の横を通るころには、
 *   広がりを小さくしておくため（同梱のシナリオで、ステージに収まり、ほかのノードと名前に重ならないことをテストする）
 * - 出発は SWARM_STAGGER_SHARE の間に少しずつずらし、1つ1つは残りの時間で同じ速さで動く。最後の1つ（一覧の最後）は
 *   1つのときと同じ時刻に着くため、1ステップの長さ・着いた合図・着いた後の時間は変わらない（しぐさと同じ考え方：ADR-013）
 * - 止められたときは、1つ1つがスロットの手前で弾き返される（元の動きを横へずらすだけなので、当たる位置も同じだけずれる）
 * - ずらす向きは、出発点から到着点へ向かう向きに直角（見た目の座標で計算する）
 */
export function getAssetCopies(
  scenario: Scenario,
  layout: StageLayout,
  stepIndex: number,
  motion: AssetMotion,
): readonly AssetCopy[] {
  const path = layout.paths[stepIndex];
  if (!scenario.steps[stepIndex]?.swarm || !path) return [{ motion, scale: 1 }];

  const { metrics } = layout;
  const start = toUnits(path.start, metrics);
  const end = toUnits(path.end, metrics);
  const length = Math.hypot(end.x - start.x, end.y - start.y);
  const side = length === 0 ? { x: 1, y: 0 } : { x: (end.y - start.y) / length, y: -(end.x - start.x) / length };
  const laneGap = radiusInUnits(metrics.assetSize * SWARM_ASSET_SCALE, metrics) * SWARM_LANE_GAP;
  const travelShare = 1 - SWARM_STAGGER_SHARE;

  return SWARM_LANES.map((lane, order) => {
    const delay = (SWARM_STAGGER_SHARE * order) / (SWARM_COPY_COUNT - 1);
    const lastIndex = Math.max(motion.points.length - 1, 1);
    const shifted = motion.points.map((point, index) => {
      const progress = index / lastIndex;
      const spread = lane * laneGap * (SWARM_END_SPREAD + (1 - SWARM_END_SPREAD) * (1 - progress) ** 2);
      const units = toUnits(point, metrics);
      return fromUnits({ x: units.x + side.x * spread, y: units.y + side.y * spread }, metrics);
    });
    const times = motion.times.map((time) => delay + travelShare * time);
    const first = shifted[0];
    // 出発の時刻まで、出発点で待つ（0 から始めないと、Motion が初めの区間を補って動き出してしまうため）
    const waiting = delay > 0 && first ? { points: [first, ...shifted], times: [0, ...times] } : { points: shifted, times };
    return { motion: { ...waiting, trail: motion.trail }, scale: SWARM_ASSET_SCALE };
  });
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
