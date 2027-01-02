import { describe, expect, it } from 'vitest';
import { z } from 'zod';
import { loadBundledScenarios } from '../../src/data/loadScenarios.ts';
import {
  TEXT_LIMITS,
  isDefendableStep,
  isRecoveryStep,
  isReservedExampleHost,
  parseScenario,
} from '../../src/schemas/scenario.ts';
import {
  createMultiSlotInput,
  createPhishingInput,
  createPhishingInputWith,
  createRecoveryInput,
  type ScenarioDraft,
} from '../fixtures/scenarioFixtures.ts';

/**
 * シナリオ Zod スキーマのテスト
 *
 * 観点: 正常データ / 型・必須・未知キー / 範囲・文字数・件数の境界値 / ID の相互参照 / 正解の二重定義の整合 /
 *       手口のふりかえり（lure：省略・例示用ドメインの検査・見本の無い印・リンクの省略（ADR-017）・件数と文字数）/
 *       防げた理由の説明（explainer：省略・正解のパーツだけ・件数と文字数）/
 *       防げなかった理由の詳しい説明（failureDetail：省略・正解ではないパーツだけ・件数と文字数）/
 *       ステップの初めのしぐさ（gesture：省略・用意された値だけ）/
 *       届いても被害にしないステップ（harmOnArrival：false だけ・通常のステップだけ：ADR-019）/
 *       復旧のステップ（recovery：true だけ・通常のステップだけ・勝敗を決めるステップより後・攻撃する側を両端にしない・
 *       harmOnArrival と一緒に書かない・守れたときの流れは攻撃の流れより長くしない：ADR-020）/
 *       一斉に押し寄せるステップ（swarm：true だけ・どちらの形のステップにも書ける・しぐさと一緒に書かない：ADR-022）/
 *       一覧の並び順（order：必須・1 以上の整数。ファイルをまたいだ重複は読み込みのテストで確かめる）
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
    expect(result.scenario.steps).toHaveLength(4);
    expect(isDefendableStep(result.scenario.steps[2]!)).toBe(true);
    expect(isDefendableStep(result.scenario.steps[0]!)).toBe(false);
    // 防げなかったときに、最後に情報を持ち出すステップ（Issue #4）
    expect(result.scenario.steps[3]).toMatchObject({ from: 'server', to: 'attacker', asset: 'leaked_data' });
    expect(isDefendableStep(result.scenario.steps[3]!)).toBe(false);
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

describe('parseScenario：ステップの初めのしぐさ（steps[].gesture）', () => {
  it('同梱シナリオは、パスワードを盗まれるステップ（2）で入力のしぐさを見せる', () => {
    const result = parseScenario(createPhishingInput());
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.scenario.steps.map((step) => step.gesture)).toEqual([undefined, 'enter_credentials', undefined, undefined]);
  });

  it('gesture は省略でき、防御で止まりうるステップにも書ける', () => {
    const omitted = createPhishingInputWith((draft) => {
      delete draft.steps[1].gesture;
    });
    expect(parseScenario(omitted).ok).toBe(true);
    const onDefendable = createPhishingInputWith((draft) => {
      draft.steps[2].gesture = 'enter_credentials';
    });
    expect(parseScenario(onDefendable).ok).toBe(true);
  });

  it('絵が用意されていないしぐさは、その項目を指して拒否する', () => {
    expectIssueAt(
      createPhishingInputWith((draft) => {
        draft.steps[1].gesture = 'open_attachment';
      }),
      'steps.1.gesture',
    );
    expectIssueAt(
      createPhishingInputWith((draft) => {
        draft.steps[2].gesture = '';
      }),
      'steps.2.gesture',
    );
  });
});

describe('parseScenario：届いても被害にしないステップ（steps[].harmOnArrival：ADR-019）', () => {
  it('省略でき、通常のステップには false を書ける', () => {
    expect(parseScenario(createPhishingInput()).ok).toBe(true);
    const harmless = createPhishingInputWith((draft) => {
      draft.steps[0].harmOnArrival = false;
    });
    const result = parseScenario(harmless);
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.scenario.steps.map((step) => ('harmOnArrival' in step ? step.harmOnArrival : undefined))).toEqual([
      false,
      undefined,
      undefined,
      undefined,
    ]);
  });

  it('true は拒否する（省略と同じ意味になり、書き方が2通りになるため）', () => {
    expectIssueAt(
      createPhishingInputWith((draft) => {
        draft.steps[0].harmOnArrival = true;
      }),
      'steps.0.harmOnArrival',
    );
  });

  it('防御で止まりうるステップには書けない（誤答で入られたことが見えなくなるため）', () => {
    const result = parseScenario(
      createPhishingInputWith((draft) => {
        draft.steps[2].harmOnArrival = false;
      }),
    );
    expect(result.ok).toBe(false);
    if (result.ok) return;
    expect(result.issues.some((issue) => issue.path.startsWith('steps.2'))).toBe(true);
  });
});

describe('parseScenario：一斉に押し寄せるステップ（steps[].swarm：ADR-022）', () => {
  it('省略でき、通常のステップにも、防御で止まりうるステップにも true を書ける', () => {
    const result = parseScenario(
      createPhishingInputWith((draft) => {
        draft.steps[0].swarm = true;
        draft.steps[2].swarm = true;
      }),
    );
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.scenario.steps.map((step) => step.swarm)).toEqual([true, undefined, true, undefined]);
  });

  it('false は拒否する（省略と同じ意味になり、書き方が2通りになるため）', () => {
    expectIssueAt(
      createPhishingInputWith((draft) => {
        draft.steps[0].swarm = false;
      }),
      'steps.0.swarm',
    );
  });

  it('しぐさ（gesture）と一緒に書けない（出発をずらすと、しぐさを見せ終える前に出発するものが出るため）', () => {
    expectIssueAt(
      createPhishingInputWith((draft) => {
        draft.steps[1].swarm = true;
      }),
      'steps.1.swarm',
    );
  });
});

/** 復旧のステップがある入力を、1か所だけ書き換えたもの */
function createRecoveryInputWith(mutate: (draft: ScenarioDraft) => void): ScenarioDraft {
  const draft = createRecoveryInput();
  mutate(draft);
  return draft;
}

describe('parseScenario：復旧のステップ（steps[].recovery：ADR-020）', () => {
  it('勝敗を決めるステップより後の通常のステップには true を書け、省略もできる', () => {
    const result = parseScenario(createRecoveryInput());
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.scenario.steps.map(isRecoveryStep)).toEqual([false, false, false, false, true]);
    expect(parseScenario(createPhishingInput()).ok).toBe(true);
  });

  it('false は拒否する（省略と同じ意味になり、書き方が2通りになるため）', () => {
    expectIssueAt(
      createRecoveryInputWith((draft) => {
        draft.steps[4].recovery = false;
      }),
      'steps.4.recovery',
    );
  });

  it('防御で止まりうるステップには書けない（止める場面と元に戻す場面を兼ねると、勝敗と演出が食い違うため）', () => {
    const result = parseScenario(
      createPhishingInputWith((draft) => {
        draft.steps[2].recovery = true;
      }),
    );
    expect(result.ok).toBe(false);
    if (result.ok) return;
    expect(result.issues.some((issue) => issue.path.startsWith('steps.2'))).toBe(true);
  });

  it('勝敗を決めるステップより前には書けない（守れたときも再生されないため）', () => {
    expectIssueAt(
      createPhishingInputWith((draft) => {
        draft.steps[0].recovery = true;
        draft.steps[0].from = 'server';
      }),
      'steps.0.recovery',
    );
  });

  it('両端に攻撃する側のノードを指定できない（攻撃者へ元に戻す場面は無いため）', () => {
    expectIssueAt(
      createRecoveryInputWith((draft) => {
        draft.steps[4].to = 'attacker';
      }),
      'steps.4.to',
    );
    expectIssueAt(
      createRecoveryInputWith((draft) => {
        draft.steps[4].from = 'attacker';
      }),
      'steps.4.from',
    );
  });

  it('harmOnArrival と一緒に書けない（復旧のステップは、もともと被害にしないため）', () => {
    expectIssueAt(
      createRecoveryInputWith((draft) => {
        draft.steps[4].harmOnArrival = false;
      }),
      'steps.4.harmOnArrival',
    );
  });

  it('守れたときの流れが攻撃の流れより長いと拒否する（ステップの表示の分子が分母を超えるため）', () => {
    // 守れたとき：1〜3 と 5・6（5 ステップ）／攻撃の流れ：1〜4（4 ステップ）
    const result = parseScenario(
      createRecoveryInputWith((draft) => {
        draft.steps.push({ ...draft.steps[4], step: 6 });
      }),
    );
    expect(result.ok).toBe(false);
    if (result.ok) return;
    expect(result.issues).toContainEqual({
      path: 'steps',
      message:
        '守れたときの流れ（5 ステップ）が、攻撃の流れ（4 ステップ）より長くなっています。ステップの表示の分母を超えるため、復旧のステップを減らしてください',
    });
  });

  it('同梱のランサムウェアのシナリオには、復旧のステップが最後に1つだけある', () => {
    const ransomware = loadBundledScenarios().scenarios.find((item) => item.id === 'ransomware-offline-backup');
    expect(ransomware?.steps.map(isRecoveryStep)).toEqual([false, false, false, false, false, true]);
  });
});

describe('parseScenario：一覧の並び順（order：ADR-015）', () => {
  it('同梱シナリオは 1 番目に並ぶ', () => {
    const result = parseScenario(createPhishingInput());
    expect(result.ok && result.scenario.order).toBe(1);
  });

  it('間を空けた大きな値（10・20…）も受け入れる', () => {
    const result = parseScenario(
      createPhishingInputWith((draft) => {
        draft.order = 20;
      }),
    );
    expect(result.ok).toBe(true);
  });

  it('order が無ければ拒否する（並びを書き忘れたシナリオを、ファイル名の順で黙って並べない）', () => {
    expectIssueAt(
      createPhishingInputWith((draft) => {
        delete draft.order;
      }),
      'order',
    );
  });

  it.each([
    ['0', 0],
    ['負の数', -1],
    ['小数', 1.5],
    ['文字列', '1'],
  ])('order が %s なら拒否する', (_label, value) => {
    expectIssueAt(
      createPhishingInputWith((draft) => {
        draft.order = value;
      }),
      'order',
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

describe('parseScenario：手口のふりかえり（lure）', () => {
  it('同梱シナリオの偽メールの見本と、4つの説明を受け入れる', () => {
    const result = parseScenario(createPhishingInput());
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.scenario.lure?.mail?.senderName).toBe('情報システム部');
    expect(result.scenario.lure?.points.map((point) => point.target)).toEqual(['sender', 'subject', 'link', undefined]);
  });

  it('lure は省略できる', () => {
    const input = createPhishingInputWith((draft) => {
      delete draft.lure;
    });
    expect(parseScenario(input).ok).toBe(true);
  });

  it('見本（mail）を省き、場所を指さない説明だけでも受け入れる', () => {
    const input = createPhishingInputWith((draft) => {
      delete draft.lure.mail;
      draft.lure.points = [{ label: '急がせる', text: '確かめる前に押させます。' }];
    });
    expect(parseScenario(input).ok).toBe(true);
  });

  it('見本が無いのに場所（target）を指す説明を拒否する', () => {
    expectIssueAt(
      createPhishingInputWith((draft) => {
        delete draft.lure.mail;
      }),
      'lure.points.0.target',
    );
  });

  it.each([
    ['実在しうるドメイン', 'it-support@evil-corp.com'],
    ['先頭だけ本物に見せたドメイン', 'it-support@example.com.evil.com'],
    ['大文字を含む', 'IT-Support@example.com'],
    ['@ が無い', 'it-support.example.com'],
  ])('差出人アドレスが%sなら拒否する', (_label, address) => {
    expectIssueAt(
      createPhishingInputWith((draft) => {
        draft.lure.mail.senderAddress = address;
      }),
      'lure.mail.senderAddress',
    );
  });

  it.each([
    ['実在しうるドメイン', 'https://evil-corp.com/reset'],
    ['先頭だけ本物に見せたドメイン', 'https://example.com.evil.com/reset'],
    ['javascript: の形', 'javascript:alert(1)'],
    ['空白を含む', 'https://example.com/re set'],
    ['http(s) 以外', 'ftp://example.com/reset'],
  ])('リンク先が%sなら拒否する', (_label, url) => {
    expectIssueAt(
      createPhishingInputWith((draft) => {
        draft.lure.mail.linkUrl = url;
      }),
      'lure.mail.linkUrl',
    );
  });

  it('例示用ドメインのアドレス・リンク先は受け入れる', () => {
    const input = createPhishingInputWith((draft) => {
      draft.lure.mail.senderAddress = 'support@mail.example.net';
      draft.lure.mail.linkUrl = 'http://login.test/reset?id=1#top';
    });
    expect(parseScenario(input).ok).toBe(true);
  });

  it('説明が0件・5件なら拒否する', () => {
    expectIssueAt(
      createPhishingInputWith((draft) => {
        draft.lure.points = [];
      }),
      'lure.points',
    );
    expectIssueAt(
      createPhishingInputWith((draft) => {
        draft.lure.points.push({ label: '5つ目', text: '多すぎる説明。' });
      }),
      'lure.points',
    );
  });

  it('説明の文字数の上限ちょうどは受け入れ、+1 文字は拒否する', () => {
    const atLimit = createPhishingInputWith((draft) => {
      draft.lure.points[0].text = 'あ'.repeat(TEXT_LIMITS.pointText);
    });
    expect(parseScenario(atLimit).ok).toBe(true);
    expectIssueAt(
      createPhishingInputWith((draft) => {
        draft.lure.points[0].text = 'あ'.repeat(TEXT_LIMITS.pointText + 1);
      }),
      'lure.points.0.text',
    );
  });

  it('見本のリンク（ボタンの文言とリンク先）は、2つとも省ける（文だけのメール：ADR-017）', () => {
    const input = createPhishingInputWith((draft) => {
      delete draft.lure.mail.linkLabel;
      delete draft.lure.mail.linkUrl;
      // リンクを指していた3つ目の説明は、場所を指さない説明にする
      delete draft.lure.points[2].target;
    });
    const result = parseScenario(input);
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.scenario.lure?.mail?.linkLabel).toBeUndefined();
    expect(result.scenario.lure?.mail?.linkUrl).toBeUndefined();
  });

  it.each([
    ['linkLabel', 'linkUrl'],
    ['linkUrl', 'linkLabel'],
  ])('見本のリンクの片方（%s）だけを書いたら、書いていない方（%s）を指して拒否する', (kept, missing) => {
    expectIssueAt(
      createPhishingInputWith((draft) => {
        delete draft.lure.mail[missing];
        delete draft.lure.points[2].target;
        expect(draft.lure.mail[kept]).toBeDefined();
      }),
      `lure.mail.${missing}`,
    );
  });

  it('見本にリンクが無いのに、リンク先（target: link）を指す説明を拒否する', () => {
    expectIssueAt(
      createPhishingInputWith((draft) => {
        delete draft.lure.mail.linkLabel;
        delete draft.lure.mail.linkUrl;
      }),
      'lure.points.2.target',
    );
  });

  it('用意されていない場所（target）や未知のキーを拒否する', () => {
    expectIssueAt(
      createPhishingInputWith((draft) => {
        draft.lure.points[0].target = 'attachment';
      }),
      'lure.points.0.target',
    );
    expectIssueAt(
      createPhishingInputWith((draft) => {
        draft.lure.titel = '書き間違い';
      }),
      'lure',
    );
  });
});

describe('isReservedExampleHost：例示用に予約されたドメインか', () => {
  it.each(['example.com', 'www.example.org', 'mail.example.net', 'account-check.example', 'login.test', 'a.invalid'])(
    '%s は例示用',
    (host) => {
      expect(isReservedExampleHost(host)).toBe(true);
    },
  );

  it.each(['evil-corp.com', 'example.com.evil.com', 'myexample.com', 'example.co.jp', 'examp1e.com', 'testing.com'])(
    '%s は例示用ではない',
    (host) => {
      expect(isReservedExampleHost(host)).toBe(false);
    },
  );
});

describe('parseScenario：防げた理由の説明（defenseOptions[].explainer）', () => {
  it('同梱シナリオの MFA の説明（関門2つ・理由4つ・気を付けること）を受け入れる', () => {
    const result = parseScenario(createPhishingInput());
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    const explainer = result.scenario.defenseOptions.find((option) => option.id === 'mfa')?.explainer;
    expect(explainer?.gates).toHaveLength(2);
    expect(explainer?.points).toHaveLength(4);
    expect(explainer?.caution).toContain('MFAでも防げません');
    // 気を付けることの詳しい説明（中継型の手口の4段階と、パスキーの一文）
    expect(explainer?.cautionDetail?.summary).toBe('なぜMFAでも防げないことがあるの？');
    expect(explainer?.cautionDetail?.steps).toHaveLength(4);
    expect(explainer?.cautionDetail?.note).toContain('パスキー');
  });

  it('explainer と caution は省略できる', () => {
    expect(
      parseScenario(
        createPhishingInputWith((draft) => {
          delete draft.defenseOptions[0].explainer;
        }),
      ).ok,
    ).toBe(true);
    expect(
      parseScenario(
        createPhishingInputWith((draft) => {
          delete draft.defenseOptions[0].explainer.caution;
          delete draft.defenseOptions[0].explainer.cautionDetail;
        }),
      ).ok,
    ).toBe(true);
    // 詳しい説明だけを省くこと、最後の一文を省くこともできる
    expect(
      parseScenario(
        createPhishingInputWith((draft) => {
          delete draft.defenseOptions[0].explainer.cautionDetail;
        }),
      ).ok,
    ).toBe(true);
    expect(
      parseScenario(
        createPhishingInputWith((draft) => {
          delete draft.defenseOptions[0].explainer.cautionDetail.note;
        }),
      ).ok,
    ).toBe(true);
  });

  it('気を付けること（caution）が無いのに、詳しい説明（cautionDetail）だけを書くと拒否する（置き場所が無いため）', () => {
    expectIssueAt(
      createPhishingInputWith((draft) => {
        delete draft.defenseOptions[0].explainer.caution;
      }),
      'defenseOptions.0.explainer.cautionDetail',
    );
  });

  it('詳しい説明の見出し・段階・最後の一文の長さと、段階の件数の上限を超えると拒否する', () => {
    expectIssueAt(
      createPhishingInputWith((draft) => {
        draft.defenseOptions[0].explainer.cautionDetail.summary = 'あ'.repeat(TEXT_LIMITS.cautionDetailSummary + 1);
      }),
      'defenseOptions.0.explainer.cautionDetail.summary',
    );
    expectIssueAt(
      createPhishingInputWith((draft) => {
        draft.defenseOptions[0].explainer.cautionDetail.steps[0].text = 'あ'.repeat(TEXT_LIMITS.pointText + 1);
      }),
      'defenseOptions.0.explainer.cautionDetail.steps.0.text',
    );
    expectIssueAt(
      createPhishingInputWith((draft) => {
        draft.defenseOptions[0].explainer.cautionDetail.note = 'あ'.repeat(TEXT_LIMITS.cautionDetailNote + 1);
      }),
      'defenseOptions.0.explainer.cautionDetail.note',
    );
    expectIssueAt(
      createPhishingInputWith((draft) => {
        const steps = draft.defenseOptions[0].explainer.cautionDetail.steps;
        steps.push(structuredClone(steps[0]));
      }),
      'defenseOptions.0.explainer.cautionDetail.steps',
    );
    expectIssueAt(
      createPhishingInputWith((draft) => {
        draft.defenseOptions[0].explainer.cautionDetail.steps = [];
      }),
      'defenseOptions.0.explainer.cautionDetail.steps',
    );
  });

  it('正解ではないパーツに書いた説明を拒否する（成功したときにしか出さないため、表示されない）', () => {
    expectIssueAt(
      createPhishingInputWith((draft) => {
        draft.defenseOptions[1].explainer = structuredClone(draft.defenseOptions[0].explainer);
      }),
      'defenseOptions.1.explainer',
    );
  });

  it('関門が0件・5件なら拒否し、1件なら受け入れる', () => {
    const gate = { label: '関門', text: 'ここで止まる。' };
    expectIssueAt(
      createPhishingInputWith((draft) => {
        draft.defenseOptions[0].explainer.gates = [];
      }),
      'defenseOptions.0.explainer.gates',
    );
    expectIssueAt(
      createPhishingInputWith((draft) => {
        draft.defenseOptions[0].explainer.gates = [gate, gate, gate, gate, gate];
      }),
      'defenseOptions.0.explainer.gates',
    );
    expect(
      parseScenario(
        createPhishingInputWith((draft) => {
          draft.defenseOptions[0].explainer.gates = [gate];
        }),
      ).ok,
    ).toBe(true);
  });

  it('理由が5件なら拒否する', () => {
    expectIssueAt(
      createPhishingInputWith((draft) => {
        draft.defenseOptions[0].explainer.points.push({ label: '5つ目', text: '多すぎる理由。' });
      }),
      'defenseOptions.0.explainer.points',
    );
  });

  it('文字数の上限 +1 を拒否する（関門の説明・理由の見出し・気を付けること）', () => {
    expectIssueAt(
      createPhishingInputWith((draft) => {
        draft.defenseOptions[0].explainer.gates[0].text = 'あ'.repeat(TEXT_LIMITS.pointText + 1);
      }),
      'defenseOptions.0.explainer.gates.0.text',
    );
    expectIssueAt(
      createPhishingInputWith((draft) => {
        draft.defenseOptions[0].explainer.points[0].label = 'あ'.repeat(TEXT_LIMITS.pointLabel + 1);
      }),
      'defenseOptions.0.explainer.points.0.label',
    );
    expectIssueAt(
      createPhishingInputWith((draft) => {
        draft.defenseOptions[0].explainer.caution = 'あ'.repeat(TEXT_LIMITS.explainerCaution + 1);
      }),
      'defenseOptions.0.explainer.caution',
    );
  });

  it('関門に未知のキー（passed など）があれば拒否する', () => {
    expectIssueAt(
      createPhishingInputWith((draft) => {
        draft.defenseOptions[0].explainer.gates[0].passed = true;
      }),
      'defenseOptions.0.explainer.gates.0',
    );
  });
});

describe('Zod の全体の設定（ADR-014）', () => {
  it('文字列からコードを作る仕組みを使わない設定（jitless）で動く（本番の CSP が eval の類を禁止しているため）', () => {
    // スキーマのファイルを読み込んだ時点で設定済みであること（オブジェクトのスキーマを作るときに、使えるかの試しが走るため）
    expect(z.config().jitless).toBe(true);
  });
});

describe('parseScenario：防げなかった理由の詳しい説明（defenseOptions[].failureDetail：ADR-016）', () => {
  const detail = {
    summary: 'なぜ防げなかったの？',
    steps: [{ label: '段階', text: '攻撃者がこう動きます。' }],
    note: '最後の一文。',
  };

  it('同梱の中継型のシナリオでは、正解ではない2つのパーツに4段階の説明がある', () => {
    const relay = loadBundledScenarios().scenarios.find((scenario) => scenario.id === 'relay-phishing-passkey');
    if (!relay) throw new Error('同梱の中継型のシナリオがありません');
    const byId = Object.fromEntries(relay.defenseOptions.map((option) => [option.id, option]));
    expect(byId.push_approval?.failureDetail?.summary).toBe('なぜスマホで承認したのに入られたの？');
    expect(byId.push_approval?.failureDetail?.steps).toHaveLength(4);
    expect(byId.one_time_code?.failureDetail?.summary).toBe('なぜ確認コードを入れたのに入られたの？');
    expect(byId.one_time_code?.failureDetail?.steps).toHaveLength(4);
    // 正解のパーツには書かない（失敗しないため）
    expect(byId.passkey?.failureDetail).toBeUndefined();
    // 誤答で答えを見せないよう、正解のパーツの名前を書かない
    for (const id of ['push_approval', 'one_time_code']) {
      expect(JSON.stringify(byId[id]?.failureDetail)).not.toContain('パスキー');
    }
  });

  it('正解ではないパーツに書いた説明を受け入れ、省略もでき、最後の一文も省ける', () => {
    expect(
      parseScenario(
        createPhishingInputWith((draft) => {
          draft.defenseOptions[1].failureDetail = structuredClone(detail);
        }),
      ).ok,
    ).toBe(true);
    expect(
      parseScenario(
        createPhishingInputWith((draft) => {
          const withoutNote: Partial<typeof detail> = structuredClone(detail);
          delete withoutNote.note;
          draft.defenseOptions[1].failureDetail = withoutNote;
        }),
      ).ok,
    ).toBe(true);
    expect(parseScenario(createPhishingInput()).ok).toBe(true);
  });

  it('正解のパーツに書いた説明を拒否する（失敗しないため、表示されない）', () => {
    expectIssueAt(
      createPhishingInputWith((draft) => {
        draft.defenseOptions[0].failureDetail = structuredClone(detail);
      }),
      'defenseOptions.0.failureDetail',
    );
  });

  it('見出し・段階・最後の一文の長さと、段階の件数の上限を超えると拒否する（気を付けることの欄と同じ上限）', () => {
    const withDetail = (change: (target: typeof detail) => void) =>
      createPhishingInputWith((draft) => {
        const target = structuredClone(detail);
        change(target);
        draft.defenseOptions[1].failureDetail = target;
      });
    expectIssueAt(
      withDetail((target) => {
        target.summary = 'あ'.repeat(TEXT_LIMITS.cautionDetailSummary + 1);
      }),
      'defenseOptions.1.failureDetail.summary',
    );
    expectIssueAt(
      withDetail((target) => {
        target.steps[0]!.label = 'あ'.repeat(TEXT_LIMITS.pointLabel + 1);
      }),
      'defenseOptions.1.failureDetail.steps.0.label',
    );
    expectIssueAt(
      withDetail((target) => {
        target.steps[0]!.text = 'あ'.repeat(TEXT_LIMITS.pointText + 1);
      }),
      'defenseOptions.1.failureDetail.steps.0.text',
    );
    expectIssueAt(
      withDetail((target) => {
        target.note = 'あ'.repeat(TEXT_LIMITS.cautionDetailNote + 1);
      }),
      'defenseOptions.1.failureDetail.note',
    );
    expectIssueAt(
      withDetail((target) => {
        target.steps = Array.from({ length: 5 }, () => ({ label: '段階', text: '説明。' }));
      }),
      'defenseOptions.1.failureDetail.steps',
    );
    expectIssueAt(
      withDetail((target) => {
        target.steps = [];
      }),
      'defenseOptions.1.failureDetail.steps',
    );
  });
});
