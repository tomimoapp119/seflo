import { describe, expect, it } from 'vitest';
import { TEXT_LIMITS, isDefendableStep, parseScenario } from '../../src/schemas/scenario.ts';
import {
  createMultiSlotInput,
  createPhishingInput,
  createPhishingInputWith,
  type ScenarioDraft,
} from '../fixtures/scenarioFixtures.ts';

/**
 * シナリオ Zod スキーマのテスト
 *
 * 観点: 正常データ / 型・必須・未知キー / 範囲・文字数・件数の境界値 / ID の相互参照 / 正解の二重定義の整合
 */

/** 検証に失敗し、指定した場所のエラーが含まれることを確かめる */
function expectIssueAt(input: ScenarioDraft, path: string) {
  const result = parseScenario(input);
  expect(result.ok).toBe(false);
  if (result.ok) return;
  expect(result.issues.map((issue) => issue.path)).toContain(path);
}

describe('parseScenario：正常データ', () => {
  it('同梱のフィッシング＆MFA シナリオを受け入れる', () => {
    const result = parseScenario(createPhishingInput());
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.scenario.id).toBe('phishing-mfa');
    expect(result.scenario.steps).toHaveLength(3);
    expect(isDefendableStep(result.scenario.steps[2]!)).toBe(true);
    expect(isDefendableStep(result.scenario.steps[0]!)).toBe(false);
  });

  it('防御スロットが複数あるシナリオを受け入れる', () => {
    expect(parseScenario(createMultiSlotInput()).ok).toBe(true);
  });

  it('座標の境界値 0 と 100 を受け入れる', () => {
    const input = createPhishingInputWith((draft) => {
      draft.nodes[0].x = 0;
      draft.nodes[0].y = 100;
    });
    expect(parseScenario(input).ok).toBe(true);
  });

  it('文字数の上限ちょうどを受け入れる', () => {
    const input = createPhishingInputWith((draft) => {
      draft.steps[0].caption = 'あ'.repeat(TEXT_LIMITS.caption);
      draft.defenseOptions[0].feedback = 'あ'.repeat(TEXT_LIMITS.feedback);
    });
    expect(parseScenario(input).ok).toBe(true);
  });
});

describe('parseScenario：形の不正（例外を投げずに失敗を返す）', () => {
  it.each([
    ['null', null],
    ['undefined', undefined],
    ['文字列', 'scenario'],
    ['配列', []],
    ['空オブジェクト', {}],
  ])('%s を拒否する', (_label, input) => {
    const result = parseScenario(input);
    expect(result.ok).toBe(false);
    if (result.ok) return;
    expect(result.issues.length).toBeGreaterThan(0);
  });

  it('配列であるべき nodes が文字列でも例外を投げない', () => {
    const input = createPhishingInputWith((draft) => {
      draft.nodes = 'nodes';
    });
    expect(() => parseScenario(input)).not.toThrow();
    expectIssueAt(input, 'nodes');
  });

  it('必須項目（title）の欠落を拒否する', () => {
    expectIssueAt(
      createPhishingInputWith((draft) => {
        delete draft.title;
      }),
      'title',
    );
  });

  it('未知のキー（書き間違い）を拒否する', () => {
    const result = parseScenario(
      createPhishingInputWith((draft) => {
        draft.steps[0].captoin = draft.steps[0].caption;
      }),
    );
    expect(result.ok).toBe(false);
  });

  it('caption と blockedBy を両方持つステップを拒否する', () => {
    const result = parseScenario(
      createPhishingInputWith((draft) => {
        draft.steps[0].blockedBy = 'mfa';
      }),
    );
    expect(result.ok).toBe(false);
  });

  it('防御で止まりうるステップで captionWrongDefense が欠けていたら、その項目を指して拒否する', () => {
    // ステップの2つの形（union）のうち、書き手が意図した形の違反として具体的な場所を返すこと
    expectIssueAt(
      createPhishingInputWith((draft) => {
        delete draft.steps[2].captionWrongDefense;
      }),
      'steps.2.captionWrongDefense',
    );
  });

  it('空白だけのテキストを拒否する', () => {
    expectIssueAt(
      createPhishingInputWith((draft) => {
        draft.nodes[0].label = '   ';
      }),
      'nodes.0.label',
    );
  });

  it('ID に大文字や空白を含むと拒否する', () => {
    expectIssueAt(
      createPhishingInputWith((draft) => {
        draft.id = 'Phishing MFA';
      }),
      'id',
    );
  });

  it('SVG が用意されていないノード種別を拒否する', () => {
    expectIssueAt(
      createPhishingInputWith((draft) => {
        draft.nodes[0].type = 'firewall';
      }),
      'nodes.0.type',
    );
  });

  it('SVG が用意されていないアセットを拒否する', () => {
    expectIssueAt(
      createPhishingInputWith((draft) => {
        draft.steps[0].asset = 'virus';
      }),
      'steps.0.asset',
    );
  });
});

describe('parseScenario：範囲・文字数・件数の境界値', () => {
  it.each([
    ['x = -1', 'x', -1],
    ['x = 101', 'x', 101],
    ['y = 100.1', 'y', 100.1],
  ])('座標 %s を拒否する', (_label, key, value) => {
    expectIssueAt(
      createPhishingInputWith((draft) => {
        draft.nodes[1][key] = value;
      }),
      `nodes.1.${key}`,
    );
  });

  it('座標が数値でなければ拒否する', () => {
    expectIssueAt(
      createPhishingInputWith((draft) => {
        draft.nodes[1].x = '50';
      }),
      'nodes.1.x',
    );
  });

  it('caption の上限 +1 文字を拒否する', () => {
    expectIssueAt(
      createPhishingInputWith((draft) => {
        draft.steps[0].caption = 'あ'.repeat(TEXT_LIMITS.caption + 1);
      }),
      'steps.0.caption',
    );
  });

  it('tooltip の上限 +1 文字を拒否する', () => {
    expectIssueAt(
      createPhishingInputWith((draft) => {
        draft.defenseOptions[0].tooltip = 'あ'.repeat(TEXT_LIMITS.tooltip + 1);
      }),
      'defenseOptions.0.tooltip',
    );
  });

  it('ノードが1件だけなら拒否する', () => {
    expectIssueAt(
      createPhishingInputWith((draft) => {
        draft.nodes = [draft.nodes[0]];
      }),
      'nodes',
    );
  });

  it('防御パーツが1件だけ（不正解の選択肢がない）なら拒否する', () => {
    expectIssueAt(
      createPhishingInputWith((draft) => {
        draft.defenseOptions = [draft.defenseOptions[0]];
      }),
      'defenseOptions',
    );
  });

  it('ステップが0件なら拒否する', () => {
    expectIssueAt(
      createPhishingInputWith((draft) => {
        draft.steps = [];
      }),
      'steps',
    );
  });

  it('ステップが上限（20件）を超えたら拒否する', () => {
    expectIssueAt(
      createPhishingInputWith((draft) => {
        const plain = draft.steps[0];
        draft.steps = [
          ...Array.from({ length: 20 }, (_, index) => ({ ...plain, step: index + 1 })),
          { ...draft.steps[2], step: 21 },
        ];
      }),
      'steps',
    );
  });
});

describe('parseScenario：ID の相互参照', () => {
  it('ノード ID の重複を拒否する', () => {
    const result = parseScenario(
      createPhishingInputWith((draft) => {
        draft.nodes[1].id = 'attacker';
      }),
    );
    expect(result.ok).toBe(false);
    if (result.ok) return;
    expect(result.issues.some((issue) => issue.path === 'nodes' && issue.message.includes('attacker'))).toBe(true);
  });

  it('ステップ番号が連番でなければ拒否する', () => {
    expectIssueAt(
      createPhishingInputWith((draft) => {
        draft.steps[1].step = 3;
      }),
      'steps.1.step',
    );
  });

  it('存在しないノードを from に指定したら拒否する', () => {
    expectIssueAt(
      createPhishingInputWith((draft) => {
        draft.steps[0].from = 'hacker';
      }),
      'steps.0.from',
    );
  });

  it('from と to が同じノードなら拒否する', () => {
    expectIssueAt(
      createPhishingInputWith((draft) => {
        draft.steps[0].to = 'attacker';
      }),
      'steps.0.to',
    );
  });

  it('存在しないノードをスロットの targetNode に指定したら拒否する', () => {
    expectIssueAt(
      createPhishingInputWith((draft) => {
        draft.defenseSlots[0].targetNode = 'database';
      }),
      'defenseSlots.0.targetNode',
    );
  });

  it('存在しない防御パーツを blockedBy に指定したら拒否する', () => {
    expectIssueAt(
      createPhishingInputWith((draft) => {
        draft.steps[2].blockedBy = 'vpn';
      }),
      'steps.2.blockedBy',
    );
  });
});

describe('parseScenario：正解の二重定義の整合', () => {
  it('blockedBy がどのスロットの正解とも一致しなければ拒否する', () => {
    expectIssueAt(
      createPhishingInputWith((draft) => {
        draft.steps[2].blockedBy = 'password_change';
      }),
      'steps.2.blockedBy',
    );
  });

  it('スロットの正解を blockedBy に持つステップがなければ拒否する（正解を選んでも何も防げない）', () => {
    expectIssueAt(
      createPhishingInputWith((draft) => {
        draft.defenseSlots.push({ id: 'gate2', targetNode: 'employee', correctDefenseId: 'password_change' });
      }),
      'defenseSlots.1.correctDefenseId',
    );
  });
});
