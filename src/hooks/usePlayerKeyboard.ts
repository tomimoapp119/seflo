import { useEffect, useLayoutEffect, useRef } from 'react';

/**
 * 再生操作のキーボードショートカット（Space：再生/一時停止、←→：1ステップ移動）
 *
 * 設計意図:
 * - 画面全体（window）で受け取り、どこにフォーカスがあっても同じキーで操作できるようにする（要件定義書 3.2 C）
 * - ボタン・ラジオボタン・入力欄にフォーカスがあるときは無視する。ボタン上の Space は「ボタンのクリック」と
 *   「全体の再生/停止」が二重に動き、再生直後に停止してしまうため（要件定義書 4.3 改訂）
 * - 修飾キー付き（ブラウザやOSのショートカット）と、日本語入力の変換中は無視する
 * - 処理したキーだけ既定の動作（Space のページスクロール等）を止める
 */

export type PlayerKeyCommand = 'togglePlay' | 'prev' | 'next';

/** フォーカスがあるとキーを横取りしない要素 */
const INTERACTIVE_SELECTOR = [
  'button',
  'input',
  'select',
  'textarea',
  'a[href]',
  'summary',
  '[contenteditable=""]',
  '[contenteditable="true"]',
  '[role="button"]',
  '[role="radio"]',
  '[role="checkbox"]',
  '[role="slider"]',
  '[role="tab"]',
  '[role="menuitem"]',
].join(', ');

export function isInteractiveTarget(target: EventTarget | null): boolean {
  return target instanceof Element && target.closest(INTERACTIVE_SELECTOR) !== null;
}

type KeyEventLike = Pick<
  KeyboardEvent,
  'key' | 'altKey' | 'ctrlKey' | 'metaKey' | 'isComposing' | 'defaultPrevented' | 'repeat' | 'target'
>;

/** キー入力を再生操作に変換する（対象外なら null） */
export function getPlayerKeyCommand(event: KeyEventLike): PlayerKeyCommand | null {
  if (event.defaultPrevented || event.isComposing) return null;
  if (event.altKey || event.ctrlKey || event.metaKey) return null;
  if (isInteractiveTarget(event.target)) return null;

  switch (event.key) {
    case ' ':
    case 'Spacebar':
      // 押しっぱなしで再生と停止が高速に切り替わらないよう、キーリピートは無視する
      return event.repeat ? null : 'togglePlay';
    case 'ArrowLeft':
      return 'prev';
    case 'ArrowRight':
      return 'next';
    default:
      return null;
  }
}

export function usePlayerKeyboard(enabled: boolean, handlers: Record<PlayerKeyCommand, () => void>): void {
  // 設計意図: 描画のたびに handlers が作り直されても、イベントの登録をやり直さない。
  // 描画中に ref を書き換えないよう、描画の確定後（layout effect）に最新の handlers を入れる
  const handlersRef = useRef(handlers);
  useLayoutEffect(() => {
    handlersRef.current = handlers;
  });

  useEffect(() => {
    if (!enabled) return undefined;
    const onKeyDown = (event: KeyboardEvent) => {
      const command = getPlayerKeyCommand(event);
      if (!command) return;
      event.preventDefault();
      handlersRef.current[command]();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [enabled]);
}
