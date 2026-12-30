import { renderHook } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { WIDE_SCREEN_QUERY, useMediaQuery } from '../../src/hooks/useMediaQuery.ts';
import { mockMediaQueries } from '../helpers/mediaQuery.ts';

/**
 * useMediaQuery のテスト
 *
 * 観点: 一致の有無を返す / 途中の変化に追従する / matchMedia が無い環境でも落ちない / 後片付け
 */

describe('useMediaQuery', () => {
  it('メディアクエリの一致を返し、変化に追従する', () => {
    const media = mockMediaQueries({ [WIDE_SCREEN_QUERY]: false });
    const { result } = renderHook(() => useMediaQuery(WIDE_SCREEN_QUERY));
    expect(result.current).toBe(false);
    media.set(WIDE_SCREEN_QUERY, true);
    expect(result.current).toBe(true);
  });

  it('matchMedia が無い環境では「一致しない」として動き続ける', () => {
    vi.stubGlobal('matchMedia', undefined);
    const { result } = renderHook(() => useMediaQuery(WIDE_SCREEN_QUERY));
    expect(result.current).toBe(false);
    vi.unstubAllGlobals();
  });

  it('アンマウントすると変化の監視をやめる', () => {
    const removeEventListener = vi.fn();
    vi.spyOn(window, 'matchMedia').mockImplementation(
      (query: string) =>
        ({
          matches: false,
          media: query,
          addEventListener: vi.fn(),
          removeEventListener,
        }) as unknown as MediaQueryList,
    );
    const { unmount } = renderHook(() => useMediaQuery(WIDE_SCREEN_QUERY));
    unmount();
    expect(removeEventListener).toHaveBeenCalledWith('change', expect.any(Function));
  });
});
