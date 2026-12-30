import { fireEvent, render, renderHook } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { getPlayerKeyCommand, isInteractiveTarget, usePlayerKeyboard } from '../../src/hooks/usePlayerKeyboard.ts';

/**
 * キー操作のテスト（要件定義書 3.2 C・4.3 改訂）
 *
 * 観点: Space・左右矢印の割り当て / ボタン・ラジオ・入力欄の上では無視 / 修飾キー・IME 変換中・キーリピート /
 *       処理したキーだけ既定の動作を止める / 無効にすると反応しない / 後片付け
 */

const keyEvent = (overrides: Partial<Parameters<typeof getPlayerKeyCommand>[0]> = {}) => ({
  key: ' ',
  altKey: false,
  ctrlKey: false,
  metaKey: false,
  isComposing: false,
  defaultPrevented: false,
  repeat: false,
  target: document.body,
  ...overrides,
});

describe('getPlayerKeyCommand', () => {
  it('Space は再生/一時停止、左右は1ステップ移動', () => {
    expect(getPlayerKeyCommand(keyEvent({ key: ' ' }))).toBe('togglePlay');
    expect(getPlayerKeyCommand(keyEvent({ key: 'Spacebar' }))).toBe('togglePlay');
    expect(getPlayerKeyCommand(keyEvent({ key: 'ArrowLeft' }))).toBe('prev');
    expect(getPlayerKeyCommand(keyEvent({ key: 'ArrowRight' }))).toBe('next');
    expect(getPlayerKeyCommand(keyEvent({ key: 'Enter' }))).toBeNull();
  });

  it('修飾キー付き・IME 変換中・処理済みのキーは無視する', () => {
    expect(getPlayerKeyCommand(keyEvent({ key: 'ArrowRight', altKey: true }))).toBeNull();
    expect(getPlayerKeyCommand(keyEvent({ key: 'ArrowRight', ctrlKey: true }))).toBeNull();
    expect(getPlayerKeyCommand(keyEvent({ key: 'ArrowRight', metaKey: true }))).toBeNull();
    expect(getPlayerKeyCommand(keyEvent({ key: ' ', isComposing: true }))).toBeNull();
    expect(getPlayerKeyCommand(keyEvent({ key: ' ', defaultPrevented: true }))).toBeNull();
  });

  it('Space の押しっぱなし（キーリピート）は無視し、矢印のリピートは受け付ける', () => {
    expect(getPlayerKeyCommand(keyEvent({ key: ' ', repeat: true }))).toBeNull();
    expect(getPlayerKeyCommand(keyEvent({ key: 'ArrowRight', repeat: true }))).toBe('next');
  });

  it.each([
    ['button', '<button type="button">押す</button>'],
    ['ラジオボタン', '<input type="radio" name="a" />'],
    ['入力欄', '<input type="text" />'],
    ['リンク', '<a href="#x">リンク</a>'],
    ['role=radio', '<div role="radio" tabindex="0">選択肢</div>'],
    ['ボタンの中の要素', '<button type="button"><span>中身</span></button>'],
  ])('%s の上では無視する', (_name, html) => {
    const container = document.createElement('div');
    container.innerHTML = html;
    document.body.append(container);
    const target = container.querySelector('span') ?? container.firstElementChild;
    expect(isInteractiveTarget(target)).toBe(true);
    expect(getPlayerKeyCommand(keyEvent({ key: ' ', target }))).toBeNull();
    container.remove();
  });

  it('ページの地の部分（body・ただの領域）では受け付ける', () => {
    const section = document.createElement('section');
    section.tabIndex = -1;
    expect(isInteractiveTarget(document.body)).toBe(false);
    expect(isInteractiveTarget(section)).toBe(false);
    expect(isInteractiveTarget(null)).toBe(false);
  });
});

describe('usePlayerKeyboard', () => {
  const createHandlers = () => ({ togglePlay: vi.fn(), prev: vi.fn(), next: vi.fn() });

  it('画面全体のキー入力で操作を呼び、既定の動作（スクロール）を止める', () => {
    const handlers = createHandlers();
    renderHook(() => usePlayerKeyboard(true, handlers));
    const event = new KeyboardEvent('keydown', { key: ' ', bubbles: true, cancelable: true });
    document.body.dispatchEvent(event);
    expect(handlers.togglePlay).toHaveBeenCalledTimes(1);
    expect(event.defaultPrevented).toBe(true);

    fireEvent.keyDown(document.body, { key: 'ArrowRight' });
    fireEvent.keyDown(document.body, { key: 'ArrowLeft' });
    expect(handlers.next).toHaveBeenCalledTimes(1);
    expect(handlers.prev).toHaveBeenCalledTimes(1);
  });

  it('対象外のキーは既定の動作を止めない', () => {
    renderHook(() => usePlayerKeyboard(true, createHandlers()));
    const event = new KeyboardEvent('keydown', { key: 'Tab', bubbles: true, cancelable: true });
    document.body.dispatchEvent(event);
    expect(event.defaultPrevented).toBe(false);
  });

  it('ボタンの上の Space は、ボタンのクリックだけにする（全体の操作を呼ばない）', () => {
    const handlers = createHandlers();
    renderHook(() => usePlayerKeyboard(true, handlers));
    const { getByRole } = render(<button type="button">押す</button>);
    fireEvent.keyDown(getByRole('button'), { key: ' ' });
    expect(handlers.togglePlay).not.toHaveBeenCalled();
  });

  it('無効のときは反応しない', () => {
    const handlers = createHandlers();
    renderHook(() => usePlayerKeyboard(false, handlers));
    fireEvent.keyDown(document.body, { key: ' ' });
    expect(handlers.togglePlay).not.toHaveBeenCalled();
  });

  it('描画し直しても最新の操作を呼び、アンマウント後は反応しない', () => {
    const first = createHandlers();
    const second = createHandlers();
    const { rerender, unmount } = renderHook(({ handlers }) => usePlayerKeyboard(true, handlers), {
      initialProps: { handlers: first },
    });
    rerender({ handlers: second });
    fireEvent.keyDown(document.body, { key: 'ArrowRight' });
    expect(first.next).not.toHaveBeenCalled();
    expect(second.next).toHaveBeenCalledTimes(1);

    unmount();
    fireEvent.keyDown(document.body, { key: 'ArrowRight' });
    expect(second.next).toHaveBeenCalledTimes(1);
  });
});
