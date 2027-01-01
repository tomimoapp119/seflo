import phishingMfaJson from '../../src/data/scenarios/phishing-mfa.json';
import { parseScenario, type Scenario } from '../../src/schemas/scenario.ts';

/**
 * テスト用シナリオデータ
 *
 * 設計意図:
 * - 不正データのテストは「正しいデータを1か所だけ壊す」形で書き、どの違反を検知したかを明確にする
 * - 元データを書き換えないよう、毎回 structuredClone で複製してから渡す
 */

/**
 * 検証前の入力（型の付いていない JSON）を自由に書き換えるための型。
 * 設計意図: 不正な値（文字列の座標など）を意図的に入れるため、テストでは型の制約を外す
 */
export type ScenarioDraft = any;

/** 同梱の「フィッシング詐欺と MFA」シナリオの複製 */
export function createPhishingInput(): ScenarioDraft {
  return structuredClone(phishingMfaJson);
}

/** 同梱シナリオを1か所だけ書き換えた入力を作る */
export function createPhishingInputWith(mutate: (draft: ScenarioDraft) => void): ScenarioDraft {
  const draft = createPhishingInput();
  mutate(draft);
  return draft;
}

/**
 * 防御スロットが2つあるシナリオ（Phase 2 を見越した確認用）
 * - ステップ2：gate1（正解 mfa）で止まりうる
 * - ステップ3：gate2（正解 backup）で止まりうる
 */
export function createMultiSlotInput(): ScenarioDraft {
  return {
    id: 'multi-slot',
    title: '複数スロットのテスト',
    description: '防御スロットが2つあるシナリオ。',
    order: 1,
    nodes: [
      { id: 'attacker', type: 'attacker', label: '攻撃者', x: 10, y: 50, tooltip: '攻撃者。' },
      { id: 'pc', type: 'user_pc', label: '社員のPC', x: 50, y: 50, tooltip: '社員の端末。' },
      { id: 'server', type: 'vault_server', label: 'サーバー', x: 90, y: 50, tooltip: 'サーバー。' },
    ],
    defenseOptions: [
      { id: 'mfa', label: 'MFA', icon: 'shield_phone', tooltip: '説明A。', feedback: '解説A。' },
      { id: 'backup', label: 'バックアップ', icon: 'key_refresh', tooltip: '説明B。', feedback: '解説B。' },
      { id: 'password_change', label: '定期変更', icon: 'key_refresh', tooltip: '説明C。', feedback: '解説C。' },
    ],
    defenseSlots: [
      { id: 'gate1', targetNode: 'pc', correctDefenseId: 'mfa' },
      { id: 'gate2', targetNode: 'server', correctDefenseId: 'backup' },
    ],
    steps: [
      { step: 1, from: 'attacker', to: 'pc', asset: 'fake_mail', caption: '偽メールが届く。' },
      {
        step: 2,
        from: 'attacker',
        to: 'pc',
        asset: 'stolen_password',
        blockedBy: 'mfa',
        captionVulnerable: 'PCに侵入。',
        captionProtected: 'PCで防いだ。',
        captionWrongDefense: 'PCをすり抜けた。',
      },
      {
        step: 3,
        from: 'pc',
        to: 'server',
        asset: 'stolen_password',
        blockedBy: 'backup',
        captionVulnerable: 'サーバーに侵入。',
        captionProtected: 'サーバーで防いだ。',
        captionWrongDefense: 'サーバーをすり抜けた。',
      },
      { step: 4, from: 'server', to: 'attacker', asset: 'stolen_password', caption: '情報が持ち出される。' },
    ],
  };
}

/**
 * 復旧のステップ（recovery：ADR-020）がある入力
 * 同梱のフィッシングのシナリオの後ろに、「サーバー → 社員のPC」で元に戻すステップ（5つ目）を足したもの。
 * - 攻撃の流れ：1〜4（復旧のステップを除く）
 * - 守れたとき（3つ目を MFA で止める）：1〜3 と 5
 */
export function createRecoveryInput(): ScenarioDraft {
  return createPhishingInputWith((draft) => {
    draft.steps.push({
      step: 5,
      from: 'server',
      to: 'employee',
      asset: 'restored_data',
      recovery: true,
      caption: '控えから元に戻す。',
    });
  });
}

/** 検証済みの Scenario に変換する（テストの前提が崩れていたら即座に失敗させる） */
export function toScenario(input: ScenarioDraft): Scenario {
  const result = parseScenario(input);
  if (!result.ok) {
    throw new Error(`テスト用シナリオが不正です: ${JSON.stringify(result.issues)}`);
  }
  return result.scenario;
}

export const phishingScenario = (): Scenario => toScenario(createPhishingInput());
export const multiSlotScenario = (): Scenario => toScenario(createMultiSlotInput());
export const recoveryScenario = (): Scenario => toScenario(createRecoveryInput());
