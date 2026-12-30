import { useCallback, useSyncExternalStore } from 'react';

/**
 * メディアクエリの判定フック
 *
 * 設計意図:
 * - 横並び／縦並びの切り替え（要件定義書 3.3）と、OS の「視差効果を減らす」設定（要件定義書 4.3）を
 *   同じ仕組みで判定する。useSyncExternalStore を使い、画面幅や OS の設定が変わったら即座に描画し直す
 * - matchMedia が無い環境（古いブラウザ・一部のテスト環境）では「一致しない」とみなし、
 *   スマホ向けの縦並び・通常のアニメーションで動き続ける（例外で画面を止めない）
 */

/** 横並びレイアウトに切り替える画面幅（Tailwind の md と同じ 768px） */
export const WIDE_SCREEN_QUERY = '(min-width: 768px)';
/** OS で「動きを減らす」が有効か */
export const REDUCED_MOTION_QUERY = '(prefers-reduced-motion: reduce)';

function getMediaQueryList(query: string): MediaQueryList | null {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return null;
  return window.matchMedia(query);
}

export function useMediaQuery(query: string): boolean {
  const subscribe = useCallback(
    (onChange: () => void) => {
      const mediaQueryList = getMediaQueryList(query);
      if (!mediaQueryList) return () => {};
      mediaQueryList.addEventListener('change', onChange);
      return () => mediaQueryList.removeEventListener('change', onChange);
    },
    [query],
  );
  const getSnapshot = () => getMediaQueryList(query)?.matches ?? false;
  return useSyncExternalStore(subscribe, getSnapshot, () => false);
}
