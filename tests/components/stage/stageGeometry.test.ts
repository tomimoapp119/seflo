import { describe, expect, it } from 'vitest';
import {
  GESTURE_PRELUDE_SHARE,
  computeArc,
  computeNodePositions,
  computeStageLayout,
  distanceInUnits,
  estimateNodeLabelBox,
  findTAwayFrom,
  getAssetCopies,
  getAssetMotion,
  getGesturePlacement,
  getPopupPlacement,
  getSlotTagBox,
  getStageMetrics,
  pointOnPath,
  radiusInUnits,
  subPath,
  SWARM_ASSET_SCALE,
  SWARM_COPY_COUNT,
  SWARM_STAGGER_SHARE,
  toSvgPathData,
  TEXT_ESTIMATES,
  type StageLayout,
  type StagePoint,
  type UnitBox,
} from '../../../src/components/stage/stageGeometry.ts';
import { loadBundledScenarios } from '../../../src/data/loadScenarios.ts';
import { createPhishingInputWith, multiSlotScenario, phishingScenario, toScenario } from '../../fixtures/scenarioFixtures.ts';

/**
 * ステージの座標計算のテスト
 *
 * 観点: 横並びは JSON の座標どおり / 縦並びは x の順に等間隔 / 弧の向きとステージ内に収まること /
 *       スロットはノードと重ならず経路上にある / アセットは出発・到着でノードの顔を隠さない /
 *       ブロックはスロットの手前で当たって戻る / 吹き出しの位置 /
 *       しぐさ（ADR-013：出発点で待ってから同じ経路を動く・吹き出しはノード・名前・経路と重ならずステージに収まる）/
 *       持ち出しの弧が社員のPCと名前に重ならない /
 *       同梱のすべてのシナリオで、スロット・吹き出し・アセットの通り道がノードと名前に重ならない（ADR-016）/
 *       防御配置の「防御スロット」の名札の置き場所（ADR-020：一番狭いステージで、ノードの絵の枠・名前・ほかのスロットに重ならない）/
 *       一斉に押し寄せるステップ（ADR-022：ふつうのステップは今までどおり1つ・群れは出発をずらして最後の1つが同じ時刻に着く・
 *       出発で広がり着くと寄り集まる・止められると全部スロットの手前で戻る・ステージに収まり、ほかのノードと名前に重ならない）
 */

const scenario = phishingScenario();

/** 2つの円（中心と半径）が重ならないか */
function isApart(a: StagePoint, radiusA: number, b: StagePoint, radiusB: number, layout: StageLayout): boolean {
  return distanceInUnits(a, b, layout.metrics) >= radiusA + radiusB;
}

function within(point: StagePoint, min = 0, max = 100) {
  return point.x >= min && point.x <= max && point.y >= min && point.y <= max;
}

describe('ノードの配置', () => {
  it('横並びでは JSON の x, y をそのまま使う', () => {
    expect(computeNodePositions(scenario.nodes, 'horizontal')).toEqual({
      attacker: { x: 15, y: 50 },
      employee: { x: 50, y: 50 },
      server: { x: 85, y: 50 },
    });
  });

  it('縦並びでは x の小さい順に、上から等間隔に並べる', () => {
    const reversed = [...scenario.nodes].reverse();
    const positions = computeNodePositions(reversed, 'vertical');
    expect(positions.attacker).toEqual({ x: 50, y: (0.5 / 3) * 100 });
    expect(positions.employee).toEqual({ x: 50, y: 50 });
    expect(positions.server).toEqual({ x: 50, y: (2.5 / 3) * 100 });
  });

  it('縦並びで x が同じノードは nodes の順に並べる', () => {
    const tied = scenario.nodes.map((node) => ({ ...node, x: 40 }));
    const positions = computeNodePositions(tied, 'vertical');
    expect(positions.attacker?.y).toBeLessThan(positions.employee?.y ?? 0);
    expect(positions.employee?.y).toBeLessThan(positions.server?.y ?? 0);
  });

  it('縦並びのステージはノード3つまで縦に伸び、それより多いときは高さを保って段とイラストを縮める（ADR-016）', () => {
    expect(getStageMetrics('vertical', 2).aspect.height).toBeCloseTo(3.4);
    expect(getStageMetrics('vertical', 3).aspect.height).toBeCloseTo(5.1);
    // 4つ以上でも、スマホの1画面に下部バーと収まる高さ（ノード3つ分）を超えない
    expect(getStageMetrics('vertical', 4).aspect.height).toBeCloseTo(5.1);
    expect(getStageMetrics('vertical', 5).aspect.height).toBeCloseTo(5.1);
    expect(getStageMetrics('vertical', 5).aspect.width).toBe(4);
    // 3つまでは大きさを変えない。4つなら 3/4、5つなら 3/5 に縮める（段の間隔と同じ割合）
    const three = getStageMetrics('vertical', 3);
    expect(three).toMatchObject({ nodeSize: 0.22, assetSize: 0.14, slotSize: 0.15, gestureSize: 0.3, arcRatio: 0.35 });
    const four = getStageMetrics('vertical', 4);
    expect(four.nodeSize).toBeCloseTo(0.22 * 0.75);
    expect(four.assetSize).toBeCloseTo(0.14 * 0.75);
    expect(four.slotSize).toBeCloseTo(0.15 * 0.75);
    expect(four.gestureSize).toBeCloseTo(0.3 * 0.75);
    expect(getStageMetrics('vertical', 5).nodeSize).toBeCloseTo(0.22 * 0.6);
    expect(getStageMetrics('horizontal', 5).aspect).toEqual({ width: 16, height: 6 });
    expect(getStageMetrics('horizontal', 5).nodeSize).toBe(0.1);
  });
});

describe('通信の弧', () => {
  const metrics = getStageMetrics('horizontal', 3);

  it('両端はノードの座標と一致する', () => {
    const path = computeArc({ x: 15, y: 50 }, { x: 85, y: 50 }, metrics);
    expect(pointOnPath(path, 0)).toEqual({ x: 15, y: 50 });
    expect(pointOnPath(path, 1)).toEqual({ x: 85, y: 50 });
  });

  it('進行方向の左側へふくらむ（右向きは上、左向きは下）', () => {
    const rightward = computeArc({ x: 15, y: 50 }, { x: 50, y: 50 }, metrics);
    const leftward = computeArc({ x: 50, y: 50 }, { x: 15, y: 50 }, metrics);
    expect(pointOnPath(rightward, 0.5).y).toBeLessThan(50);
    expect(pointOnPath(leftward, 0.5).y).toBeGreaterThan(50);
  });

  it('攻撃者→サーバーの弧は、間にいる社員のPCと重ならない', () => {
    const layout = computeStageLayout(scenario, 'horizontal');
    const path = layout.paths[2];
    const employee = layout.nodes.employee;
    if (!path || !employee) throw new Error('前提が崩れています');
    const peak = pointOnPath(path, 0.5);
    const nodeRadius = radiusInUnits(layout.metrics.nodeSize, layout.metrics);
    const assetRadius = radiusInUnits(layout.metrics.assetSize, layout.metrics);
    expect(isApart(peak, assetRadius, employee, nodeRadius, layout)).toBe(true);
  });

  it('ふくらむとステージの外に出る場合は、反対側へ曲げる', () => {
    const path = computeArc({ x: 10, y: 5 }, { x: 90, y: 5 }, metrics);
    expect(pointOnPath(path, 0.5).y).toBeGreaterThan(5);
    expect(within(pointOnPath(path, 0.5))).toBe(true);
  });

  it('同じ点どうしは直線（制御点＝中点）にする', () => {
    const path = computeArc({ x: 30, y: 30 }, { x: 30, y: 30 }, metrics);
    expect(path.control).toEqual({ x: 30, y: 30 });
  });

  it('途中までの経路は、元の経路の同じ位置で終わる', () => {
    const path = computeArc({ x: 15, y: 50 }, { x: 85, y: 50 }, metrics);
    const part = subPath(path, 0.4);
    expect(part.end.x).toBeCloseTo(pointOnPath(path, 0.4).x);
    expect(part.end.y).toBeCloseTo(pointOnPath(path, 0.4).y);
    // 部分の中ほどは元の曲線上にある（ド・カステリョの分割）
    expect(pointOnPath(part, 0.5).x).toBeCloseTo(pointOnPath(path, 0.2).x);
    expect(pointOnPath(part, 0.5).y).toBeCloseTo(pointOnPath(path, 0.2).y);
  });

  it('SVG の path 属性に変換する', () => {
    expect(toSvgPathData({ start: { x: 15, y: 50 }, control: { x: 50, y: 12.3456 }, end: { x: 85, y: 50 } })).toBe(
      'M15 50 Q50 12.35 85 50',
    );
  });

  it('距離の条件を満たす点が見つからなければ探す範囲の端を返す', () => {
    const path = computeArc({ x: 15, y: 50 }, { x: 85, y: 50 }, metrics);
    expect(findTAwayFrom(path, { x: 50, y: 50 }, 1e9, metrics, 0, 1)).toBe(1);
  });
});

describe.each(['horizontal', 'vertical'] as const)('ステージ全体の配置（%s）', (orientation) => {
  const layout = computeStageLayout(scenario, orientation);
  const { metrics } = layout;
  const nodeRadius = radiusInUnits(metrics.nodeSize, metrics);
  const slotRadius = radiusInUnits(metrics.slotSize, metrics);
  const assetRadius = radiusInUnits(metrics.assetSize, metrics);

  it('防御スロットはどのノードとも重ならない', () => {
    const slot = layout.slots.auth_gate;
    if (!slot) throw new Error('スロットがありません');
    for (const point of Object.values(layout.nodes)) {
      expect(isApart(slot.point, slotRadius, point, nodeRadius, layout)).toBe(true);
    }
  });

  it('防御スロットは、正解で止まるステップの経路上で、サーバーの近くにある', () => {
    const slot = layout.slots.auth_gate;
    const server = layout.nodes.server;
    const attacker = layout.nodes.attacker;
    if (!slot || !server || !attacker) throw new Error('前提が崩れています');
    expect(slot.guide).toBe(layout.paths[2]);
    expect(distanceInUnits(slot.point, server, metrics)).toBeLessThan(distanceInUnits(slot.point, attacker, metrics));
  });

  it('アセットはステージの中を動き、出発・到着でノードの中心を隠さない', () => {
    scenario.steps.forEach((step, index) => {
      const motion = getAssetMotion(scenario, layout, index, 'normal');
      if (!motion) throw new Error('動きがありません');
      for (const point of motion.points) expect(within(point)).toBe(true);
      const first = motion.points[0];
      const last = motion.points[motion.points.length - 1];
      const from = layout.nodes[step.from];
      const to = layout.nodes[step.to];
      if (!first || !last || !from || !to) throw new Error('前提が崩れています');
      // アセットの中心はノードの縁より外（ノードの顔を隠さない）
      expect(distanceInUnits(first, from, metrics)).toBeGreaterThan(nodeRadius + assetRadius * 0.5);
      expect(distanceInUnits(last, to, metrics)).toBeGreaterThan(nodeRadius + assetRadius * 0.5);
      expect(motion.times[0]).toBe(0);
      expect(motion.times[motion.times.length - 1]).toBe(1);
    });
  });

  it('ブロックされたアセットはスロットの手前で当たり、来た方向へ弾き返される', () => {
    const motion = getAssetMotion(scenario, layout, 2, 'blocked');
    const slot = layout.slots.auth_gate;
    if (!motion || !slot) throw new Error('前提が崩れています');
    const hit = motion.points[motion.points.length - 2];
    const bounce = motion.points[motion.points.length - 1];
    const attacker = layout.nodes.attacker;
    if (!hit || !bounce || !attacker) throw new Error('前提が崩れています');
    expect(isApart(hit, assetRadius * 0.5, slot.point, slotRadius, layout)).toBe(true);
    expect(distanceInUnits(hit, slot.point, metrics)).toBeLessThan(slotRadius + assetRadius * 1.5);
    expect(distanceInUnits(bounce, attacker, metrics)).toBeLessThan(distanceInUnits(hit, attacker, metrics));
    // 通信線は当たった位置で終わる
    expect(motion.trail.end.x).toBeCloseTo(hit.x);
    expect(motion.trail.end.y).toBeCloseTo(hit.y);
    // 時刻は単調に増え、最後が弾き返し
    expect([...motion.times]).toEqual([...motion.times].sort((a, b) => a - b));
  });

  it('すり抜けは到着先まで進む（スロットで止まらない）', () => {
    const blocked = getAssetMotion(scenario, layout, 2, 'blocked');
    const bypassed = getAssetMotion(scenario, layout, 2, 'bypassed');
    const server = layout.nodes.server;
    if (!blocked || !bypassed || !server) throw new Error('前提が崩れています');
    const lastOf = (points: readonly StagePoint[]) => points[points.length - 1] ?? { x: 0, y: 0 };
    expect(distanceInUnits(lastOf(bypassed.points), server, metrics)).toBeLessThan(
      distanceInUnits(lastOf(blocked.points), server, metrics),
    );
    expect(bypassed.trail).toBe(layout.paths[2]);
  });

  it('存在しないステップの動きは null を返す', () => {
    expect(getAssetMotion(scenario, layout, 99, 'normal')).toBeNull();
  });
});

describe('複数スロット・データの揺れ', () => {
  it('スロットごとに、そのスロットが守るステップの経路上に置く', () => {
    const multi = multiSlotScenario();
    const layout = computeStageLayout(multi, 'horizontal');
    expect(layout.slots.gate1?.guide).toBe(layout.paths[1]);
    expect(layout.slots.gate2?.guide).toBe(layout.paths[2]);
  });

  it('止めるステップの到着先が targetNode でなくても、targetNode の手前に置く', () => {
    const odd = toScenario(
      createPhishingInputWith((draft) => {
        draft.defenseSlots[0].targetNode = 'employee';
      }),
    );
    const layout = computeStageLayout(odd, 'horizontal');
    const slot = layout.slots.auth_gate;
    const employee = layout.nodes.employee;
    if (!slot || !employee) throw new Error('前提が崩れています');
    expect(slot.guide.end).toEqual(employee);
  });
});

describe('吹き出しの位置', () => {
  it('横並びでは、中央より下のノードは上に、上のノードは下に出し、横は端へ寄せすぎない', () => {
    const layout = computeStageLayout(scenario, 'horizontal');
    const size = layout.metrics.nodeSize;
    expect(getPopupPlacement({ x: 15, y: 50 }, size, layout)).toMatchObject({ x: 20, side: 'above' });
    expect(getPopupPlacement({ x: 95, y: 20 }, size, layout)).toMatchObject({ x: 80, side: 'below' });
    const above = getPopupPlacement({ x: 50, y: 50 }, size, layout);
    expect(above.edgeY).toBeLessThan(50);
  });

  it('縦並びでは、上半分のノードは下に、下半分のノードは上に出す', () => {
    const layout = computeStageLayout(scenario, 'vertical');
    const size = layout.metrics.nodeSize;
    expect(getPopupPlacement({ x: 50, y: 16 }, size, layout)).toMatchObject({ x: 50, side: 'below' });
    const below = getPopupPlacement({ x: 50, y: 83 }, size, layout);
    expect(below).toMatchObject({ x: 50, side: 'above' });
    expect(below.edgeY).toBeLessThan(83);
  });
});

/** 見た目の座標の四角形（中心と半分の幅・高さ） */
interface UnitRect {
  readonly cx: number;
  readonly cy: number;
  readonly halfWidth: number;
  readonly halfHeight: number;
}

function toUnitPoint(point: StagePoint, layout: StageLayout): StagePoint {
  return { x: point.x * layout.metrics.aspect.width, y: point.y * layout.metrics.aspect.height };
}

function rectsOverlap(a: UnitRect, b: UnitRect): boolean {
  return Math.abs(a.cx - b.cx) < a.halfWidth + b.halfWidth && Math.abs(a.cy - b.cy) < a.halfHeight + b.halfHeight;
}

/** ノードの四角い枠 */
function nodeRect(point: StagePoint, layout: StageLayout): UnitRect {
  const center = toUnitPoint(point, layout);
  const half = radiusInUnits(layout.metrics.nodeSize, layout.metrics);
  return { cx: center.x, cy: center.y, halfWidth: half, halfHeight: half };
}

/**
 * ノードの下の名前（おおよそ）。名前はイラストの下に付き、幅はイラストより少し広くなりうる
 * （高さはノードの半径の半分程度：stageGeometry.ts の LABEL_CLEARANCE と同じ考え方）
 */
function labelRect(point: StagePoint, layout: StageLayout): UnitRect {
  const center = toUnitPoint(point, layout);
  const radius = radiusInUnits(layout.metrics.nodeSize, layout.metrics);
  const halfHeight = radius * 0.25;
  return { cx: center.x, cy: center.y + radius + halfHeight, halfWidth: radius * 1.2, halfHeight };
}

function gestureRect(center: StagePoint, layout: StageLayout): UnitRect {
  const unitCenter = toUnitPoint(center, layout);
  const half = radiusInUnits(layout.metrics.gestureSize, layout.metrics);
  return { cx: unitCenter.x, cy: unitCenter.y, halfWidth: half, halfHeight: half };
}

/** しぐさを同梱シナリオから取り除いたもの（待つ区間の有無を比べるため） */
const withoutGesture = toScenario(
  createPhishingInputWith((draft) => {
    delete draft.steps[1].gesture;
  }),
);

describe.each(['horizontal', 'vertical'] as const)('しぐさのあるステップ（%s）', (orientation) => {
  const layout = computeStageLayout(scenario, orientation);
  const GESTURE_STEP = 1;

  it('アセットは初めの GESTURE_PRELUDE_SHARE の間は出発点で待ち、残りの時間で同じ経路を動く', () => {
    const motion = getAssetMotion(scenario, layout, GESTURE_STEP, 'normal');
    const plain = getAssetMotion(withoutGesture, layout, GESTURE_STEP, 'normal');
    if (!motion || !plain) throw new Error('動きがありません');
    expect(motion.points[0]).toEqual(motion.points[1]);
    expect(motion.points.slice(1)).toEqual(plain.points);
    expect(motion.times[0]).toBe(0);
    expect(motion.times[1]).toBeCloseTo(GESTURE_PRELUDE_SHARE);
    expect(motion.times[motion.times.length - 1]).toBe(1);
    expect([...motion.times]).toEqual([...motion.times].sort((a, b) => a - b));
    expect(motion.trail).toEqual(plain.trail);
  });

  it('しぐさの無いステップは待たない', () => {
    const motion = getAssetMotion(scenario, layout, 0, 'normal');
    if (!motion) throw new Error('動きがありません');
    expect(motion.times[1]).toBeLessThan(GESTURE_PRELUDE_SHARE);
    expect(motion.points[0]).not.toEqual(motion.points[1]);
  });

  it('防御で止まるステップにしぐさがあっても、待ってから同じように弾き返される', () => {
    const onDecisive = toScenario(
      createPhishingInputWith((draft) => {
        draft.steps[2].gesture = 'enter_credentials';
      }),
    );
    const decisiveLayout = computeStageLayout(onDecisive, orientation);
    const motion = getAssetMotion(onDecisive, decisiveLayout, 2, 'blocked');
    const plain = getAssetMotion(scenario, layout, 2, 'blocked');
    if (!motion || !plain) throw new Error('動きがありません');
    expect(motion.points.slice(1)).toEqual(plain.points);
    expect(motion.times[1]).toBeCloseTo(GESTURE_PRELUDE_SHARE);
    expect(motion.trail).toEqual(plain.trail);
  });

  it('吹き出しは、出発するノードの横で、ステージに収まり、どのノードとその名前にも重ならない', () => {
    const placement = getGesturePlacement(layout, GESTURE_STEP);
    if (!placement) throw new Error('位置がありません');
    const card = gestureRect(placement.center, layout);
    const width = 100 * layout.metrics.aspect.width;
    const height = 100 * layout.metrics.aspect.height;
    expect(card.cx - card.halfWidth).toBeGreaterThanOrEqual(0);
    expect(card.cx + card.halfWidth).toBeLessThanOrEqual(width);
    expect(card.cy - card.halfHeight).toBeGreaterThanOrEqual(0);
    expect(card.cy + card.halfHeight).toBeLessThanOrEqual(height);
    for (const point of Object.values(layout.nodes)) {
      expect(rectsOverlap(card, nodeRect(point, layout))).toBe(false);
      expect(rectsOverlap(card, labelRect(point, layout))).toBe(false);
    }
    // 出発するノード（社員のPC）のすぐ横にある
    const employee = layout.nodes.employee;
    if (!employee) throw new Error('前提が崩れています');
    const nodeRadius = radiusInUnits(layout.metrics.nodeSize, layout.metrics);
    const half = radiusInUnits(layout.metrics.gestureSize, layout.metrics);
    expect(distanceInUnits(placement.center, employee, layout.metrics)).toBeLessThan((nodeRadius + half) * 1.8);
  });

  it('吹き出しは、そのステップの経路（アセットの通り道）に重ならない', () => {
    const placement = getGesturePlacement(layout, GESTURE_STEP);
    const path = layout.paths[GESTURE_STEP];
    if (!placement || !path) throw new Error('前提が崩れています');
    const card = gestureRect(placement.center, layout);
    const assetHalf = radiusInUnits(layout.metrics.assetSize, layout.metrics);
    for (let index = 0; index <= 20; index += 1) {
      const point = toUnitPoint(pointOnPath(path, index / 20), layout);
      expect(rectsOverlap(card, { cx: point.x, cy: point.y, halfWidth: assetHalf, halfHeight: assetHalf })).toBe(false);
    }
  });

  it('存在しないステップの位置は null を返す', () => {
    expect(getGesturePlacement(layout, 99)).toBeNull();
  });
});

describe('しぐさの吹き出しの向き', () => {
  it('弧がふくらむ側の反対に置く（横並び：左向きの通信は下へふくらむので上、縦並び：上向きは左へふくらむので右）', () => {
    expect(getGesturePlacement(computeStageLayout(scenario, 'horizontal'), 1)?.side).toBe('above');
    expect(getGesturePlacement(computeStageLayout(scenario, 'vertical'), 1)?.side).toBe('right');
  });

  it('その向きではステージからはみ出すときは、反対側に置き、下なら名前の分だけ離す', () => {
    const nearTop = toScenario(
      createPhishingInputWith((draft) => {
        for (const node of draft.nodes) node.y = 15;
      }),
    );
    const layout = computeStageLayout(nearTop, 'horizontal');
    const placement = getGesturePlacement(layout, 1);
    const employee = layout.nodes.employee;
    if (!placement || !employee) throw new Error('前提が崩れています');
    expect(placement.side).toBe('below');
    const card = gestureRect(placement.center, layout);
    expect(rectsOverlap(card, labelRect(employee, layout))).toBe(false);
    expect(card.cy + card.halfHeight).toBeLessThanOrEqual(100 * layout.metrics.aspect.height);
  });
});

describe.each(['horizontal', 'vertical'] as const)('情報の持ち出しの弧（%s）', (orientation) => {
  it('サーバー→攻撃者の弧は、間にいる社員のPCとその名前に重ならない', () => {
    const layout = computeStageLayout(scenario, orientation);
    const path = layout.paths[3];
    const employee = layout.nodes.employee;
    if (!path || !employee) throw new Error('前提が崩れています');
    const assetHalf = radiusInUnits(layout.metrics.assetSize, layout.metrics);
    const motion = getAssetMotion(scenario, layout, 3, 'normal');
    if (!motion) throw new Error('動きがありません');
    for (const point of motion.points) {
      const unit = toUnitPoint(point, layout);
      const asset = { cx: unit.x, cy: unit.y, halfWidth: assetHalf, halfHeight: assetHalf };
      expect(rectsOverlap(asset, nodeRect(employee, layout))).toBe(false);
      expect(rectsOverlap(asset, labelRect(employee, layout))).toBe(false);
    }
  });
});

/**
 * 同梱のすべてのシナリオの配置（シナリオを足したときに、座標の決め方の誤りで重なるのを防ぐ）
 * 上のテストは1つ目のシナリオで細かな規則を確かめ、ここでは全シナリオに共通の「重ならない」だけを確かめる
 */
const bundledCases = loadBundledScenarios().scenarios.flatMap((target) =>
  (['horizontal', 'vertical'] as const).map((orientation) => [target.id, orientation, target] as const),
);

describe.each(bundledCases)('同梱のシナリオの配置（%s・%s）', (_id, orientation, target) => {
  const layout = computeStageLayout(target, orientation);
  const { metrics } = layout;
  const nodeRadius = radiusInUnits(metrics.nodeSize, metrics);
  const slotRadius = radiusInUnits(metrics.slotSize, metrics);
  const assetHalf = radiusInUnits(metrics.assetSize, metrics);
  const stageWidth = 100 * metrics.aspect.width;
  const stageHeight = 100 * metrics.aspect.height;

  it('防御スロットは、どのノードとその名前にも重ならない', () => {
    for (const slot of Object.values(layout.slots)) {
      const center = toUnitPoint(slot.point, layout);
      const slotRect = { cx: center.x, cy: center.y, halfWidth: slotRadius, halfHeight: slotRadius };
      for (const point of Object.values(layout.nodes)) {
        expect(isApart(slot.point, slotRadius, point, nodeRadius, layout)).toBe(true);
        expect(rectsOverlap(slotRect, labelRect(point, layout))).toBe(false);
      }
    }
  });

  it('しぐさの吹き出しは、ステージに収まり、どのノードとその名前にも、そのステップの通り道にも重ならない', () => {
    target.steps.forEach((step, index) => {
      if (!step.gesture) return;
      const placement = getGesturePlacement(layout, index);
      const path = layout.paths[index];
      if (!placement || !path) throw new Error('前提が崩れています');
      const card = gestureRect(placement.center, layout);
      expect(card.cx - card.halfWidth).toBeGreaterThanOrEqual(0);
      expect(card.cx + card.halfWidth).toBeLessThanOrEqual(stageWidth);
      expect(card.cy - card.halfHeight).toBeGreaterThanOrEqual(0);
      expect(card.cy + card.halfHeight).toBeLessThanOrEqual(stageHeight);
      for (const point of Object.values(layout.nodes)) {
        expect(rectsOverlap(card, nodeRect(point, layout))).toBe(false);
        expect(rectsOverlap(card, labelRect(point, layout))).toBe(false);
      }
      for (let sample = 0; sample <= 20; sample += 1) {
        const point = toUnitPoint(pointOnPath(path, sample / 20), layout);
        expect(rectsOverlap(card, { cx: point.x, cy: point.y, halfWidth: assetHalf, halfHeight: assetHalf })).toBe(false);
      }
    });
  });

  it('アセットの通り道は、両端ではないノードとその名前に重ならない', () => {
    target.steps.forEach((step, index) => {
      const motion = getAssetMotion(target, layout, index, 'normal');
      if (!motion) throw new Error('動きがありません');
      const others = Object.entries(layout.nodes).filter(([id]) => id !== step.from && id !== step.to);
      for (const point of motion.points) {
        const unit = toUnitPoint(point, layout);
        const asset = { cx: unit.x, cy: unit.y, halfWidth: assetHalf, halfHeight: assetHalf };
        for (const [id, node] of others) {
          expect(rectsOverlap(asset, nodeRect(node, layout)), `ステップ${step.step}が${id}に重なる`).toBe(false);
          expect(rectsOverlap(asset, labelRect(node, layout)), `ステップ${step.step}が${id}の名前に重なる`).toBe(false);
        }
      }
    });
  });

  it('一斉に押し寄せるアセット（ADR-022）は、ステージに収まり、両端ではないノードとその名前に重ならない', () => {
    target.steps.forEach((step, index) => {
      if (!step.swarm) return;
      const others = Object.entries(layout.nodes).filter(([id]) => id !== step.from && id !== step.to);
      for (const outcome of ['normal', 'blocked'] as const) {
        const motion = getAssetMotion(target, layout, index, outcome);
        if (!motion) throw new Error('動きがありません');
        for (const copy of getAssetCopies(target, layout, index, motion)) {
          const half = assetHalf * copy.scale;
          for (const point of copy.motion.points) {
            const unit = toUnitPoint(point, layout);
            expect(unit.x - half).toBeGreaterThanOrEqual(0);
            expect(unit.x + half).toBeLessThanOrEqual(stageWidth);
            expect(unit.y - half).toBeGreaterThanOrEqual(0);
            expect(unit.y + half).toBeLessThanOrEqual(stageHeight);
            const asset = { cx: unit.x, cy: unit.y, halfWidth: half, halfHeight: half };
            for (const [id, node] of others) {
              expect(rectsOverlap(asset, nodeRect(node, layout)), `ステップ${step.step}が${id}に重なる`).toBe(false);
              expect(rectsOverlap(asset, labelRect(node, layout)), `ステップ${step.step}が${id}の名前に重なる`).toBe(false);
            }
          }
        }
      }
    });
  });
});

/** 2つの四角形が重なるか（辺が触れるだけなら重ならない） */
function boxesOverlap(a: UnitBox, b: UnitBox): boolean {
  return a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom;
}

describe('防御配置の名札の置き場所（ADR-020）', () => {
  const layout = computeStageLayout(scenario, 'vertical');
  const slotPoint = layout.slots.auth_gate?.point ?? { x: 50, y: 50 };
  const { metrics } = layout;
  const half = radiusInUnits(metrics.slotSize, metrics);
  const k = (100 * metrics.aspect.width) / TEXT_ESTIMATES.narrowestStagePx.vertical;

  it('置き場所ごとの四角形：下・上は中央か、スロットの端にそろえて伸ばす。右・左は縦の中央', () => {
    const unit = toUnitPoint(slotPoint, layout);
    const width = TEXT_ESTIMATES.slotTag.width * k;
    const gap = TEXT_ESTIMATES.slotTag.gap * k;
    const below = getSlotTagBox(slotPoint, 'below', metrics, 'vertical');
    expect((below.left + below.right) / 2).toBeCloseTo(unit.x);
    expect(below.top).toBeCloseTo(unit.y + half + gap);
    expect(getSlotTagBox(slotPoint, 'below-right', metrics, 'vertical').left).toBeCloseTo(unit.x - half);
    expect(getSlotTagBox(slotPoint, 'below-left', metrics, 'vertical').right).toBeCloseTo(unit.x + half);
    expect(getSlotTagBox(slotPoint, 'above', metrics, 'vertical').bottom).toBeCloseTo(unit.y - half - gap);
    const right = getSlotTagBox(slotPoint, 'right', metrics, 'vertical');
    expect(right.left).toBeCloseTo(unit.x + half + gap);
    expect((right.top + right.bottom) / 2).toBeCloseTo(unit.y);
    expect(getSlotTagBox(slotPoint, 'left', metrics, 'vertical').right).toBeCloseTo(unit.x - half - gap);
    expect(right.right - right.left).toBeCloseTo(width);
  });

  it('ノードの名前は、文字数（半角は狭く）で幅を見積もり、1行の上限を超えると折り返して行を増やす', () => {
    const point = { x: 50, y: 20 };
    const short = estimateNodeLabelBox(point, '攻撃者', metrics, 'vertical');
    const ascii = estimateNodeLabelBox(point, 'ABC', metrics, 'vertical');
    expect(ascii.right - ascii.left).toBeLessThan(short.right - short.left);
    const long = estimateNodeLabelBox(point, 'とても長いノードの名前になる例です', metrics, 'vertical');
    expect(long.right - long.left).toBeCloseTo(TEXT_ESTIMATES.labelMaxWidthPx * k);
    expect(long.bottom - long.top).toBeGreaterThan((short.bottom - short.top) * 1.5);
  });

  it('下の中央が空いているときは、今までどおり下の中央に置く', () => {
    // ノード3つの横並び（フィッシングと MFA）：スロットの下にノードも名前もない
    const roomy = computeStageLayout(
      toScenario(
        createPhishingInputWith((draft) => {
          draft.nodes[2].y = 20;
        }),
      ),
      'horizontal',
    );
    expect(roomy.slots.auth_gate?.tag).toBe('below');
  });
});

describe.each(bundledCases)('同梱のシナリオの名札（%s・%s：ADR-020）', (_id, orientation, target) => {
  const layout = computeStageLayout(target, orientation);
  const { metrics } = layout;
  const k = (100 * metrics.aspect.width) / TEXT_ESTIMATES.narrowestStagePx[orientation];
  const nodeHalf = radiusInUnits(metrics.nodeSize, metrics);
  const slotHalf = radiusInUnits(metrics.slotSize, metrics);

  it('一番狭いステージでも、名札はステージに収まり、どのノードの絵の枠と名前にも、ほかのスロットにも重ならない', () => {
    for (const [slotId, slot] of Object.entries(layout.slots)) {
      const box = getSlotTagBox(slot.point, slot.tag, metrics, orientation);
      expect(box.left).toBeGreaterThanOrEqual(0);
      expect(box.top).toBeGreaterThanOrEqual(0);
      expect(box.right).toBeLessThanOrEqual(100 * metrics.aspect.width);
      expect(box.bottom).toBeLessThanOrEqual(100 * metrics.aspect.height);
      for (const node of target.nodes) {
        const point = layout.nodes[node.id];
        if (!point) throw new Error('前提が崩れています');
        const center = toUnitPoint(point, layout);
        const square = { left: center.x - nodeHalf, top: center.y - nodeHalf, right: center.x + nodeHalf, bottom: center.y + nodeHalf };
        expect(boxesOverlap(box, square), `${slotId} の名札（${slot.tag}）が ${node.id} の絵に重なる`).toBe(false);
        const label = estimateNodeLabelBox(point, node.label, metrics, orientation);
        expect(boxesOverlap(box, label), `${slotId} の名札（${slot.tag}）が ${node.id} の名前に重なる`).toBe(false);
      }
      for (const [otherId, other] of Object.entries(layout.slots)) {
        if (otherId === slotId) continue;
        const center = toUnitPoint(other.point, layout);
        const glow = slotHalf + TEXT_ESTIMATES.slotGlowPx * k;
        const square = { left: center.x - glow, top: center.y - glow, right: center.x + glow, bottom: center.y + glow };
        expect(boxesOverlap(box, square)).toBe(false);
      }
    }
  });
});

describe('ふつうのステップのアセット（ADR-022）', () => {
  it.each(bundledCases)('%s・%s：群れではないステップは、今までどおり動き1つを、そのままの大きさで返す', (_id, orientation, target) => {
    const layout = computeStageLayout(target, orientation);
    target.steps.forEach((step, index) => {
      if (step.swarm) return;
      const motion = getAssetMotion(target, layout, index, 'normal');
      if (!motion) throw new Error('動きがありません');
      expect(getAssetCopies(target, layout, index, motion)).toEqual([{ motion, scale: 1 }]);
    });
  });
});

describe.each(['horizontal', 'vertical'] as const)('一斉に押し寄せるステップ（%s：ADR-022）', (orientation) => {
  const ddos = loadBundledScenarios().scenarios.find((item) => item.id === 'ddos-cdn');
  if (!ddos) throw new Error('同梱のシナリオ ddos-cdn がありません');
  const swarmIndex = ddos.steps.findIndex((step) => step.swarm);
  const layout = computeStageLayout(ddos, orientation);
  const motionOf = (outcome: 'normal' | 'blocked') => {
    const motion = getAssetMotion(ddos, layout, swarmIndex, outcome);
    if (!motion) throw new Error('動きがありません');
    return motion;
  };
  /** 待つ区間を除いた、動き出してからの点と時刻（出発をずらしたものは、初めの1点が「出発点で待つ」区間） */
  const moving = (copy: { motion: { points: readonly StagePoint[]; times: readonly number[] } }, motion: { points: readonly StagePoint[] }) => {
    const waits = copy.motion.points.length - motion.points.length;
    return { points: copy.motion.points.slice(waits), times: copy.motion.times.slice(waits) };
  };

  it('同梱のシナリオに、群れのステップが1つある（勝敗を決めるステップ）', () => {
    expect(swarmIndex).toBeGreaterThanOrEqual(0);
    expect(ddos.steps[swarmIndex]).toHaveProperty('blockedBy');
  });

  it('決まった数を小さめで返し、最後の1つは元の動きと同じ道を通り、1つのときと同じ時刻に着く', () => {
    const motion = motionOf('normal');
    const copies = getAssetCopies(ddos, layout, swarmIndex, motion);
    expect(copies).toHaveLength(SWARM_COPY_COUNT);
    for (const copy of copies) {
      expect(copy.scale).toBe(SWARM_ASSET_SCALE);
      expect(copy.motion.trail).toEqual(motion.trail);
    }
    const last = copies[copies.length - 1];
    if (!last) throw new Error('アセットがありません');
    const lastMoving = moving(last, motion);
    lastMoving.points.forEach((point, index) => {
      expect(point.x).toBeCloseTo(motion.points[index]?.x ?? Number.NaN, 6);
      expect(point.y).toBeCloseTo(motion.points[index]?.y ?? Number.NaN, 6);
    });
    expect(last.motion.times[last.motion.times.length - 1]).toBeCloseTo(1, 9);
  });

  it('出発を少しずつずらし、1つ1つは同じ長さの時間で動く（時刻は 0 から始まり、戻らない）', () => {
    const motion = motionOf('normal');
    getAssetCopies(ddos, layout, swarmIndex, motion).forEach((copy, order) => {
      const { times } = copy.motion;
      expect(times[0]).toBe(0);
      for (let index = 1; index < times.length; index += 1) {
        expect(times[index]).toBeGreaterThanOrEqual(times[index - 1] ?? 0);
      }
      const departure = (SWARM_STAGGER_SHARE * order) / (SWARM_COPY_COUNT - 1);
      const travel = moving(copy, motion).times;
      expect(travel[0]).toBeCloseTo(departure, 9);
      expect(travel[travel.length - 1]).toBeCloseTo(departure + (1 - SWARM_STAGGER_SHARE), 9);
    });
  });

  it('出発のときは横に広がり、着くときは寄り集まる（一点には重ねない）', () => {
    const motion = motionOf('normal');
    const copies = getAssetCopies(ddos, layout, swarmIndex, motion).map((copy) => moving(copy, motion).points);
    const spread = (pick: (points: readonly StagePoint[]) => StagePoint | undefined) => {
      const points = copies.map(pick).filter((point): point is StagePoint => point !== undefined);
      return Math.max(...points.flatMap((a) => points.map((b) => distanceInUnits(a, b, layout.metrics))));
    };
    const atStart = spread((points) => points[0]);
    const atEnd = spread((points) => points[points.length - 1]);
    expect(atEnd).toBeGreaterThan(0);
    expect(atStart).toBeGreaterThan(atEnd);
  });

  it('止められると、どれもスロットより先へは進まず、手前で弾き返される', () => {
    const motion = motionOf('blocked');
    const slot = Object.values(layout.slots)[0];
    const target = layout.nodes[ddos.steps[swarmIndex]?.to ?? ''];
    if (!slot || !target) throw new Error('スロットか到着先がありません');
    const slotRadius = radiusInUnits(layout.metrics.slotSize, layout.metrics);
    const nearestAllowed = distanceInUnits(slot.point, target, layout.metrics) - slotRadius;
    for (const copy of getAssetCopies(ddos, layout, swarmIndex, motion)) {
      for (const point of copy.motion.points) {
        expect(distanceInUnits(point, target, layout.metrics)).toBeGreaterThan(nearestAllowed);
      }
      const { points } = copy.motion;
      const hit = points[points.length - 2];
      const bounce = points[points.length - 1];
      if (!hit || !bounce) throw new Error('点が足りません');
      // 弾き返しの点は、当たった点より到着先から遠い（来た方向へ戻る）
      expect(distanceInUnits(bounce, target, layout.metrics)).toBeGreaterThan(distanceInUnits(hit, target, layout.metrics));
    }
  });
});
