import { useEffect, useRef, useState } from 'react';

/**
 * 画面が切り替わって開いたときに、画面の先頭へスクロールし、その画面の見出しへフォーカスを移すフック
 *
 * 設計意図:
 * - # の後ろで画面を切り替えると、ページの読み込みは起きないため、キーボードや読み上げを使う人は
 *   画面が変わったことに気付けず、フォーカスも消えた要素に残る。新しい画面の見出しへ移して知らせる（要件定義書 4.3）
 * - ページを開いた最初の画面では動かさない（ふつうのページの読み込みと同じにする）。呼び出し側が enabled で伝える
 * - 開いたとき（マウント時）の値だけを使う。画面を開いている間に値が変わっても、フォーカスを横取りしない
 * - 見出しには tabIndex={-1} を付けて渡すこと（Tab キーの順番には入れず、スクリプトからだけフォーカスできるようにする）
 */
export function useScreenEntryFocus<T extends HTMLElement>(enabled: boolean) {
  const headingRef = useRef<T>(null);
  const [shouldFocus] = useState(enabled);

  useEffect(() => {
    if (!shouldFocus) return;
    // 前の画面でスクロールした位置のままだと、新しい画面の途中から見えてしまうため先頭へ戻す
    if (typeof window.scrollTo === 'function') window.scrollTo(0, 0);
    headingRef.current?.focus({ preventScroll: true });
  }, [shouldFocus]);

  return headingRef;
}
