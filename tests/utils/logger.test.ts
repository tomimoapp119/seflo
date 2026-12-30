import { describe, expect, it, vi } from 'vitest';
import { MAX_LOG_ARRAY_ITEMS, MAX_LOG_STRING_LENGTH, logger, sanitizeLogContext } from '../../src/utils/logger.ts';

/**
 * ロガーのテスト
 *
 * 観点: 長い文字列・多すぎる配列の切り詰め（データ全文をログへ出さない） / 接頭辞の形式
 */

describe('sanitizeLogContext', () => {
  it('上限を超える文字列を切り詰め、元の長さを添える', () => {
    const long = 'a'.repeat(MAX_LOG_STRING_LENGTH + 50);
    const sanitized = sanitizeLogContext({ text: long });
    expect(sanitized.text).toBe(`${'a'.repeat(MAX_LOG_STRING_LENGTH)}…（${MAX_LOG_STRING_LENGTH + 50}文字）`);
  });

  it('上限ちょうどの文字列はそのまま残す', () => {
    const exact = 'a'.repeat(MAX_LOG_STRING_LENGTH);
    expect(sanitizeLogContext({ text: exact }).text).toBe(exact);
  });

  it('上限を超える配列を切り詰め、残りの件数を添える', () => {
    const items = Array.from({ length: MAX_LOG_ARRAY_ITEMS + 3 }, (_, index) => `issue-${index}`);
    const sanitized = sanitizeLogContext({ items }).items as string[];
    expect(sanitized).toHaveLength(MAX_LOG_ARRAY_ITEMS + 1);
    expect(sanitized.at(-1)).toBe('…ほか3件');
  });

  it('数値・真偽値・null はそのまま残す', () => {
    expect(sanitizeLogContext({ count: 3, ok: false, none: null })).toEqual({ count: 3, ok: false, none: null });
  });
});

describe('logger', () => {
  it('固定の接頭辞付きで console.error へ出力する', () => {
    const error = vi.spyOn(console, 'error').mockImplementation(() => {});
    logger.error('Test', 'メッセージ', { file: 'a.json' });
    expect(error).toHaveBeenCalledWith('[Seflo:Test] メッセージ', { file: 'a.json' });
  });
});
