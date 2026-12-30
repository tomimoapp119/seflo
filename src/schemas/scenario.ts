import { z } from 'zod';

/**
 * シナリオ JSON の Zod スキーマと型定義
 *
 * 設計意図:
 * - シナリオは JSON ファイルとして追加される外部入力とみなし、読み込み時に必ずここで検証する（ADR-003）
 * - 単体の形（型・必須・文字数・範囲）に加えて、ID の参照先・連番・正解の二重定義の整合まで検証し、
 *   データの誤記をフォールバック画面で即座に検知できるようにする（要件定義書 3.5）
 * - 想定外のキーは拒否する（strictObject）。`captoin` のような書き間違いが「解説が出ない」不具合として
 *   画面で初めて見つかる事態を防ぐため
 */

/** 文字数の上限（レイアウト崩れの防止。要件定義書 3.5 と同じ値を保つこと） */
export const TEXT_LIMITS = {
  title: 40,
  description: 120,
  label: 24,
  tooltip: 100,
  caption: 60,
  feedback: 200,
} as const;

/** 件数の上限（スマホ縦並びでの表示量と、不正に巨大なデータの読み込みを抑えるため） */
export const COUNT_LIMITS = {
  nodes: { min: 2, max: 8 },
  defenseOptions: { min: 2, max: 5 },
  defenseSlots: { min: 1, max: 3 },
  steps: { min: 1, max: 20 },
} as const;

/**
 * SVG コンポーネントが用意されている値の一覧
 *
 * 設計意図:
 * - ここに無い値はスキーマ検証で拒否する。描画時に「対応するアイコンが無い」状態を作らないため
 * - 値を追加するときは、Step 2 で作る名前→SVG の対応表にも同時に追加する（型で漏れを検知する）
 */
export const NODE_TYPES = ['attacker', 'user_pc', 'vault_server'] as const;
export const DEFENSE_ICONS = ['shield_phone', 'key_refresh'] as const;
export const ASSET_TYPES = ['fake_mail', 'stolen_password'] as const;

/** ID は小文字英数字と区切り（- _）のみ。表示に使わず参照にだけ使うため、揺れを許さない */
const idSchema = z
  .string()
  .max(40)
  .regex(/^[a-z0-9]+(?:[-_][a-z0-9]+)*$/, 'ID は小文字英数字と - _ のみ使えます');

/** 表示用テキスト。前後の空白を除いたうえで、空文字と上限超過を拒否する */
const textSchema = (max: number) => z.string().trim().min(1, '空にできません').max(max, `${max}文字以内にしてください`);

/** ステージ上の座標（%）。PC/タブレットの横並びレイアウトでそのまま使う */
const percentSchema = z.number().min(0).max(100);

const nodeSchema = z.strictObject({
  id: idSchema,
  type: z.enum(NODE_TYPES),
  label: textSchema(TEXT_LIMITS.label),
  x: percentSchema,
  y: percentSchema,
  tooltip: textSchema(TEXT_LIMITS.tooltip),
});

const defenseOptionSchema = z.strictObject({
  id: idSchema,
  label: textSchema(TEXT_LIMITS.label),
  icon: z.enum(DEFENSE_ICONS),
  /** 防御配置フェーズで見える説明。答えのヒントを書かない（要件定義書 3.5） */
  tooltip: textSchema(TEXT_LIMITS.tooltip),
  /** 検証後の結果パネルに出す解説（なぜ防げたか／なぜ防げなかったか） */
  feedback: textSchema(TEXT_LIMITS.feedback),
});

const defenseSlotSchema = z.strictObject({
  id: idSchema,
  targetNode: idSchema,
  correctDefenseId: idSchema,
});

const stepBaseShape = {
  step: z.number().int().min(1),
  from: idSchema,
  to: idSchema,
  asset: z.enum(ASSET_TYPES),
};

/** 通常のステップ：常に同じ解説を出す */
const plainStepSchema = z.strictObject({
  ...stepBaseShape,
  caption: textSchema(TEXT_LIMITS.caption),
});

/** 防御で止まりうるステップ：防御の有無・正誤で解説と演出が変わる */
const defendableStepSchema = z.strictObject({
  ...stepBaseShape,
  blockedBy: idSchema,
  captionVulnerable: textSchema(TEXT_LIMITS.caption),
  captionProtected: textSchema(TEXT_LIMITS.caption),
  captionWrongDefense: textSchema(TEXT_LIMITS.caption),
});

const stepSchema = z.union([plainStepSchema, defendableStepSchema]);

/** 同じ値が2回以上出てくる ID を返す（出現順・重複なし） */
function findDuplicates(ids: readonly string[]): string[] {
  const seen = new Set<string>();
  const duplicates = new Set<string>();
  for (const id of ids) {
    if (seen.has(id)) duplicates.add(id);
    seen.add(id);
  }
  return [...duplicates];
}

export const scenarioSchema = z
  .strictObject({
    id: idSchema,
    title: textSchema(TEXT_LIMITS.title),
    description: textSchema(TEXT_LIMITS.description),
    nodes: z.array(nodeSchema).min(COUNT_LIMITS.nodes.min).max(COUNT_LIMITS.nodes.max),
    defenseOptions: z
      .array(defenseOptionSchema)
      .min(COUNT_LIMITS.defenseOptions.min)
      .max(COUNT_LIMITS.defenseOptions.max),
    defenseSlots: z
      .array(defenseSlotSchema)
      .min(COUNT_LIMITS.defenseSlots.min)
      .max(COUNT_LIMITS.defenseSlots.max),
    steps: z.array(stepSchema).min(COUNT_LIMITS.steps.min).max(COUNT_LIMITS.steps.max),
  })
  .superRefine((scenario, ctx) => {
    // 設計意図: 単体の形が正しいデータに対してだけ、ID の参照関係を検証する（要件定義書 3.5 の相互チェック）
    const addIssue = (path: (string | number)[], message: string) => {
      ctx.addIssue({ code: 'custom', path, message });
    };

    const groups = [
      ['nodes', scenario.nodes],
      ['defenseOptions', scenario.defenseOptions],
      ['defenseSlots', scenario.defenseSlots],
    ] as const;
    for (const [key, items] of groups) {
      for (const duplicate of findDuplicates(items.map((item) => item.id))) {
        addIssue([key], `ID「${duplicate}」が重複しています`);
      }
    }

    const nodeIds = new Set(scenario.nodes.map((node) => node.id));
    const defenseIds = new Set(scenario.defenseOptions.map((option) => option.id));

    scenario.defenseSlots.forEach((slot, index) => {
      if (!nodeIds.has(slot.targetNode)) {
        addIssue(['defenseSlots', index, 'targetNode'], `ノード「${slot.targetNode}」が nodes にありません`);
      }
      if (!defenseIds.has(slot.correctDefenseId)) {
        addIssue(
          ['defenseSlots', index, 'correctDefenseId'],
          `防御パーツ「${slot.correctDefenseId}」が defenseOptions にありません`,
        );
      }
    });

    const correctDefenseIds = new Set(scenario.defenseSlots.map((slot) => slot.correctDefenseId));
    const usedBlockedBy = new Set<string>();

    scenario.steps.forEach((step, index) => {
      if (step.step !== index + 1) {
        addIssue(['steps', index, 'step'], `step は 1 からの連番にしてください（期待値：${index + 1}）`);
      }
      if (!nodeIds.has(step.from)) {
        addIssue(['steps', index, 'from'], `ノード「${step.from}」が nodes にありません`);
      }
      if (!nodeIds.has(step.to)) {
        addIssue(['steps', index, 'to'], `ノード「${step.to}」が nodes にありません`);
      }
      if (step.from === step.to) {
        addIssue(['steps', index, 'to'], 'from と to に同じノードは指定できません');
      }
      if ('blockedBy' in step) {
        usedBlockedBy.add(step.blockedBy);
        if (!defenseIds.has(step.blockedBy)) {
          addIssue(['steps', index, 'blockedBy'], `防御パーツ「${step.blockedBy}」が defenseOptions にありません`);
        } else if (!correctDefenseIds.has(step.blockedBy)) {
          addIssue(
            ['steps', index, 'blockedBy'],
            `「${step.blockedBy}」はどのスロットの correctDefenseId でもありません（正解の二重定義が食い違っています）`,
          );
        }
      }
    });

    scenario.defenseSlots.forEach((slot, index) => {
      if (defenseIds.has(slot.correctDefenseId) && !usedBlockedBy.has(slot.correctDefenseId)) {
        addIssue(
          ['defenseSlots', index, 'correctDefenseId'],
          `正解「${slot.correctDefenseId}」を blockedBy に持つステップがありません（正解を選んでも何も防げません）`,
        );
      }
    });
  });

export type Scenario = z.infer<typeof scenarioSchema>;
export type ScenarioNode = Scenario['nodes'][number];
export type DefenseOption = Scenario['defenseOptions'][number];
export type DefenseSlot = Scenario['defenseSlots'][number];
export type ScenarioStep = Scenario['steps'][number];
export type DefendableStep = Extract<ScenarioStep, { blockedBy: string }>;
export type NodeType = (typeof NODE_TYPES)[number];
export type DefenseIcon = (typeof DEFENSE_ICONS)[number];
export type AssetType = (typeof ASSET_TYPES)[number];

/** 防御で止まりうるステップかどうか（ステップの2つの形を見分ける） */
export function isDefendableStep(step: ScenarioStep): step is DefendableStep {
  return 'blockedBy' in step;
}

/** 検証エラー1件。path はドット区切り（例：steps.2.blockedBy）で、ログとエラー画面にそのまま出せる形 */
export interface ScenarioIssue {
  path: string;
  message: string;
}

export type ScenarioParseResult =
  | { ok: true; scenario: Scenario }
  | { ok: false; issues: ScenarioIssue[] };

function formatPath(path: readonly PropertyKey[]): string {
  return path.length > 0 ? path.map(String).join('.') : '(root)';
}

/**
 * Zod のエラーを「場所＋理由」の一覧へ平らにする
 *
 * 設計意図:
 * - ステップの2つの形（union）のどちらにも合わないと、Zod は `steps.0` に「Invalid input」とだけ報告し、
 *   どの項目を直せばよいか分からない。そこで違反が最も少ない形（＝書き手が意図したと考えられる形）の
 *   詳細を、元の場所に連結して返す
 */
function flattenIssues(issues: readonly z.core.$ZodIssue[], basePath: readonly PropertyKey[] = []): ScenarioIssue[] {
  return issues.flatMap((issue) => {
    const path = [...basePath, ...issue.path];
    if (issue.code === 'invalid_union' && issue.errors.length > 0) {
      const closest = issue.errors.reduce((best, branch) => (branch.length < best.length ? branch : best));
      return flattenIssues(closest, path);
    }
    return [{ path: formatPath(path), message: issue.message }];
  });
}

/**
 * 型の付いていない値をシナリオとして検証する
 *
 * 設計意図:
 * - 例外を投げずに結果オブジェクトで返し、呼び出し側が必ずフォールバックを用意する形にする
 * - エラーにはデータ本体を含めず、場所（path）と理由（message）だけを返す（ログへの全文出力を防ぐ）
 */
export function parseScenario(input: unknown): ScenarioParseResult {
  const result = scenarioSchema.safeParse(input);
  if (result.success) {
    return { ok: true, scenario: result.data };
  }
  return { ok: false, issues: flattenIssues(result.error.issues) };
}
