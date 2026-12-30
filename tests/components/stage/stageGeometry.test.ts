import { describe, expect, it } from 'vitest';
import {
  computeArc,
  computeNodePositions,
  computeStageLayout,
  distanceInUnits,
  findTAwayFrom,
  getAssetMotion,
  getPopupPlacement,
  getStageMetrics,
  pointOnPath,
  radiusInUnits,
  subPath,
  toSvgPathData,
  type StageLayout,
  type StagePoint,
} from '../../../src/components/stage/stageGeometry.ts';
import { createPhishingInputWith, multiSlotScenario, phishingScenario, toScenario } from '../../fixtures/scenarioFixtures.ts';

/**
 * ステージの座標計算のテスト
 *
 * 観点: 横並びは JSON の座標どおり / 縦並びは x の順に等間隔 / 弧の向きとステージ内に収まること /
 *       スロットはノードと重ならず経路上にある / アセットは出発・到着でノードの顔を隠さない /
 *       ブロックはスロットの手前で当たって戻る / 吹き出しの位置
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

  it('縦並びのステージはノードの数に合わせて縦に伸びる', () => {
    expect(getStageMetrics('vertical', 3).aspect.height).toBeCloseTo(5.1);
    expect(getStageMetrics('vertical', 5).aspect.height).toBeCloseTo(8.5);
    expect(getStageMetrics('vertical', 5).aspect.width).toBe(4);
    expect(getStageMetrics('horizontal', 5).aspect).toEqual({ width: 16, height: 6 });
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
