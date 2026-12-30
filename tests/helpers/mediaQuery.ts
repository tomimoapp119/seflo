import { act } from '@testing-library/react';
import { vi } from 'vitest';

/**
 * window.matchMedia の差し替え（テスト用）
 *
 * 設計意図:
 * - jsdom の matchMedia は常に「一致しない」を返すため、画面幅（横並び／縦並び）や
 *   「動きを減らす」設定を指定したテストではこれで置き換える
 * - set() で途中から値を変え、change イベントを流せる（画面の回転・OS の設定変更を再現する）
 * - vitest.config の restoreMocks により、テストが終わると元の matchMedia に戻る
 */
export function mockMediaQueries(initial: Record<string, boolean> = {}) {
  const matches = new Map(Object.entries(initial));
  const listeners = new Map<string, Set<(event: MediaQueryListEvent) => void>>();

  vi.spyOn(window, 'matchMedia').mockImplementation((query: string) => {
    const queryListeners = listeners.get(query) ?? new Set();
    listeners.set(query, queryListeners);
    return {
      matches: matches.get(query) ?? false,
      media: query,
      onchange: null,
      addEventListener: (_type: string, listener: (event: MediaQueryListEvent) => void) => queryListeners.add(listener),
      removeEventListener: (_type: string, listener: (event: MediaQueryListEvent) => void) =>
        queryListeners.delete(listener),
      addListener: (listener: (event: MediaQueryListEvent) => void) => queryListeners.add(listener),
      removeListener: (listener: (event: MediaQueryListEvent) => void) => queryListeners.delete(listener),
      dispatchEvent: () => true,
    } as unknown as MediaQueryList;
  });

  return {
    set(query: string, value: boolean) {
      matches.set(query, value);
      act(() => {
        for (const listener of listeners.get(query) ?? []) {
          listener({ matches: value, media: query } as MediaQueryListEvent);
        }
      });
    },
  };
}
