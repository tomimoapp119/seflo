import { useSyncExternalStore } from 'react';

/**
 * URL の # の後ろ（location.hash）を読むフック
 *
 * 設計意図:
 * - # の後ろが変わる（リンクを押す・ブラウザの「戻る」「進む」・アドレス欄の書き換え）と hashchange が起きるため、
 *   それを購読して描き直す。画面の状態として別に持たず、URL を唯一の元にする（戻る・進むとずれないため）
 * - サーバー側の描画は無いが、useSyncExternalStore の決まりに合わせて空文字を返す
 */
function subscribeHash(onChange: () => void) {
  window.addEventListener('hashchange', onChange);
  return () => window.removeEventListener('hashchange', onChange);
}

export function useLocationHash(): string {
  return useSyncExternalStore(subscribeHash, () => window.location.hash, () => '');
}
