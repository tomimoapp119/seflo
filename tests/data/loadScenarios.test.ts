import { describe, expect, it, vi } from 'vitest';
import { LOADER_FAILURE_FILE, loadBundledScenarios, validateScenarioModules } from '../../src/data/loadScenarios.ts';
import { createPhishingInput, createPhishingInputWith } from '../fixtures/scenarioFixtures.ts';

/**
 * シナリオ読み込みのテスト
 *
 * 観点: 同梱データがすべて有効 / 壊れたファイルだけを除外 / ファイル名と id の一致 / id の重複 / ログ出力
 */

describe('loadBundledScenarios（同梱データ）', () => {
  it('同梱のシナリオはすべて検証を通る', () => {
    const result = loadBundledScenarios();
    expect(result.errors).toEqual([]);
    expect(result.scenarios.map((scenario) => scenario.id)).toContain('phishing-mfa');
  });
});

describe('validateScenarioModules', () => {
  it('壊れたファイルだけを除外し、他のシナリオは使える', () => {
    const error = vi.spyOn(console, 'error').mockImplementation(() => {});
    const broken = createPhishingInputWith((draft) => {
      draft.id = 'broken';
      draft.steps[0].from = 'nobody';
    });
    const result = validateScenarioModules({
      './scenarios/phishing-mfa.json': createPhishingInput(),
      './scenarios/broken.json': broken,
    });

    expect(result.scenarios.map((scenario) => scenario.id)).toEqual(['phishing-mfa']);
    expect(result.errors).toHaveLength(1);
    expect(result.errors[0]?.file).toBe('broken.json');
    expect(result.errors[0]?.issues.map((issue) => issue.path)).toContain('steps.0.from');
    expect(error).toHaveBeenCalledWith(
      '[Seflo:ScenarioLoader] シナリオ JSON の検証に失敗しました',
      expect.objectContaining({ file: 'broken.json' }),
    );
  });

  it('ファイル名と id が一致しなければエラーにする', () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    const result = validateScenarioModules({ './scenarios/renamed.json': createPhishingInput() });
    expect(result.scenarios).toEqual([]);
    expect(result.errors[0]?.issues[0]?.message).toContain('ファイル名「renamed」と一致しません');
  });

  it('同じ id が複数のファイルにあれば、2つ目以降をエラーにする', () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    const result = validateScenarioModules({
      './a/phishing-mfa.json': createPhishingInput(),
      './b/phishing-mfa.json': createPhishingInput(),
    });
    expect(result.scenarios).toHaveLength(1);
    expect(result.errors[0]?.issues[0]?.message).toContain('重複');
  });

  it('シナリオが0件でも例外を投げない', () => {
    expect(validateScenarioModules({})).toEqual({ scenarios: [], errors: [] });
  });
});

describe('loadBundledScenarios（想定外の例外）', () => {
  it('読み込み処理で例外が起きても投げず、検証エラーとして返す（白い画面にしない）', () => {
    const error = vi.spyOn(console, 'error').mockImplementation(() => {});
    const modules = {
      get './scenarios/broken.json'(): unknown {
        throw new TypeError('読み込めません');
      },
    };
    const result = loadBundledScenarios(modules);
    expect(result.scenarios).toEqual([]);
    expect(result.errors).toEqual([
      { file: LOADER_FAILURE_FILE, issues: [{ path: '-', message: '想定外のエラー（TypeError）' }] },
    ]);
    expect(error).toHaveBeenCalledWith(expect.stringContaining('[Seflo:ScenarioLoader]'), expect.anything());
  });
});
