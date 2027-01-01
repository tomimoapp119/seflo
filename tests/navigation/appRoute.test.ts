import { describe, expect, it } from 'vitest';
import indexHtml from '../../index.html?raw';
import {
  APP_TITLE,
  LIST_HASH,
  parseRoute,
  resolveScreen,
  scenarioHash,
  screenKey,
  screenTitle,
} from '../../src/navigation/appRoute.ts';
import type { Scenario } from '../../src/schemas/scenario.ts';
import { createPhishingInputWith, phishingScenario, toScenario } from '../fixtures/scenarioFixtures.ts';

/**
 * 画面の切り替え（URL の # の後ろ）のテスト（ADR-015）
 *
 * 観点: # の読み取り（一覧・学習画面・開発用・知らない形）/ 出す画面の決め方（1つだけなら一覧を飛ばす・見つからないとき・
 *       開発用は開発時だけ・0件）/ 画面の切り替えとみなす単位 / タブの題名（index.html と同じ値）
 */

/** 同梱シナリオの id・題名・並び順を変えた2つ目のシナリオ */
function secondScenario(): Scenario {
  return toScenario(
    createPhishingInputWith((draft) => {
      draft.id = 'second';
      draft.title = '2つ目のシナリオ';
      draft.order = 2;
    }),
  );
}

const DEV = { allowIcons: true };
const PROD = { allowIcons: false };

describe('parseRoute', () => {
  it.each(['', '#', '#/'])('「%s」は一覧', (hash) => {
    expect(parseRoute(hash)).toEqual({ kind: 'list' });
  });

  it('#/scenario/<id> は学習画面', () => {
    expect(parseRoute('#/scenario/phishing-mfa')).toEqual({ kind: 'scenario', scenarioId: 'phishing-mfa' });
  });

  it('#icons は開発用のイラスト見本', () => {
    expect(parseRoute('#icons')).toEqual({ kind: 'icons' });
  });

  it.each([
    ['id が空', '#/scenario/'],
    ['id に大文字', '#/scenario/Phishing'],
    ['区切りの後ろに続きがある', '#/scenario/phishing-mfa/extra'],
    ['日本語（URL では % の形になる）', '#/scenario/%E3%81%82'],
    ['知らない形', '#/settings'],
    ['ページ内の場所', '#top'],
  ])('%s（%s）は知らない形として扱う', (_label, hash) => {
    expect(parseRoute(hash)).toEqual({ kind: 'unknown' });
  });

  it('作った URL を読み戻すと、同じ場所を指す', () => {
    expect(parseRoute(LIST_HASH)).toEqual({ kind: 'list' });
    expect(parseRoute(scenarioHash('phishing-mfa'))).toEqual({ kind: 'scenario', scenarioId: 'phishing-mfa' });
  });
});

describe('resolveScreen：シナリオが2つ以上', () => {
  const scenarios = [phishingScenario(), secondScenario()];

  it('一覧の URL では一覧を出す', () => {
    expect(resolveScreen({ kind: 'list' }, scenarios, PROD)).toEqual({ kind: 'list', notFound: false });
  });

  it('シナリオの URL では、そのシナリオを出す', () => {
    const screen = resolveScreen({ kind: 'scenario', scenarioId: 'second' }, scenarios, PROD);
    expect(screen.kind === 'scenario' && screen.scenario.id).toBe('second');
    expect(screen.kind === 'scenario' && screen.openedByUrl).toBe(true);
  });

  it('見つからないシナリオ・知らない形の URL では、一覧に「見つかりませんでした」を添える', () => {
    expect(resolveScreen({ kind: 'scenario', scenarioId: 'nothing' }, scenarios, PROD)).toEqual({
      kind: 'list',
      notFound: true,
    });
    expect(resolveScreen({ kind: 'unknown' }, scenarios, PROD)).toEqual({ kind: 'list', notFound: true });
  });

  it('イラスト見本は開発時だけ開き、本番では知らない形の URL と同じに扱う', () => {
    expect(resolveScreen({ kind: 'icons' }, scenarios, DEV)).toEqual({ kind: 'icons' });
    expect(resolveScreen({ kind: 'icons' }, scenarios, PROD)).toEqual({ kind: 'list', notFound: true });
  });
});

describe('resolveScreen：シナリオが1つだけ（一覧を飛ばす）', () => {
  const scenarios = [phishingScenario()];

  it('一覧の URL でも、そのシナリオを出す（URL で開いたことにはしない）', () => {
    const screen = resolveScreen({ kind: 'list' }, scenarios, PROD);
    expect(screen).toEqual({ kind: 'scenario', scenario: scenarios[0], openedByUrl: false });
  });

  it('見つからないシナリオ・知らない形の URL でも、そのシナリオを出す', () => {
    for (const route of [{ kind: 'scenario', scenarioId: 'nothing' } as const, { kind: 'unknown' } as const]) {
      expect(resolveScreen(route, scenarios, PROD)).toEqual({ kind: 'scenario', scenario: scenarios[0], openedByUrl: false });
    }
  });

  it('そのシナリオの URL では、URL で開いたことにする', () => {
    const screen = resolveScreen({ kind: 'scenario', scenarioId: 'phishing-mfa' }, scenarios, PROD);
    expect(screen.kind === 'scenario' && screen.openedByUrl).toBe(true);
  });
});

describe('resolveScreen：シナリオが0件', () => {
  it('エラー画面を出す。イラスト見本は開発時なら開ける', () => {
    expect(resolveScreen({ kind: 'list' }, [], PROD)).toEqual({ kind: 'empty' });
    expect(resolveScreen({ kind: 'scenario', scenarioId: 'phishing-mfa' }, [], PROD)).toEqual({ kind: 'empty' });
    expect(resolveScreen({ kind: 'icons' }, [], DEV)).toEqual({ kind: 'icons' });
  });
});

describe('screenKey', () => {
  it('1つだけのとき、一覧の URL とシナリオの URL は同じ画面とみなす（見出しへフォーカスを移さない）', () => {
    const scenarios = [phishingScenario()];
    const fromList = resolveScreen({ kind: 'list' }, scenarios, PROD);
    const fromUrl = resolveScreen({ kind: 'scenario', scenarioId: 'phishing-mfa' }, scenarios, PROD);
    expect(screenKey(fromList)).toBe(screenKey(fromUrl));
  });

  it('一覧と学習画面、別のシナリオどうしは、別の画面とみなす', () => {
    const scenarios = [phishingScenario(), secondScenario()];
    const keys = [
      resolveScreen({ kind: 'list' }, scenarios, PROD),
      resolveScreen({ kind: 'scenario', scenarioId: 'phishing-mfa' }, scenarios, PROD),
      resolveScreen({ kind: 'scenario', scenarioId: 'second' }, scenarios, PROD),
    ].map(screenKey);
    expect(new Set(keys).size).toBe(3);
  });

  it('見つからないときの一覧も、ふつうの一覧と同じ画面とみなす', () => {
    expect(screenKey({ kind: 'list', notFound: true })).toBe(screenKey({ kind: 'list', notFound: false }));
  });
});

describe('screenTitle', () => {
  it('アプリの題名は index.html の <title> と同じ', () => {
    expect(indexHtml).toContain(`<title>${APP_TITLE}</title>`);
  });

  it('URL で開いた学習画面はシナリオ名、それ以外はアプリの題名', () => {
    const scenario = phishingScenario();
    expect(screenTitle({ kind: 'scenario', scenario, openedByUrl: true })).toBe('フィッシング詐欺と多要素認証（MFA）｜Seflo');
    expect(screenTitle({ kind: 'scenario', scenario, openedByUrl: false })).toBe(APP_TITLE);
    expect(screenTitle({ kind: 'list', notFound: false })).toBe(APP_TITLE);
    expect(screenTitle({ kind: 'empty' })).toBe(APP_TITLE);
  });
});
