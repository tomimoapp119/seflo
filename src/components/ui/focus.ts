/**
 * フォーカスが行き場を失ったときだけ、指定の要素へフォーカスを移す
 *
 * 設計意図:
 * - 「防御を配置へ」「再挑戦」などのボタンは押すと画面から消えるため、フォーカスがページの先頭（body）に
 *   戻ってしまう。キーボード利用者が次の操作を探さずに済むよう、新しく出た領域へフォーカスを移す
 * - 利用者が別のボタンを操作中のとき（フォーカスが body 以外にあるとき）は横取りしない
 * - preventScroll：フォーカスだけ移して画面は動かさない。防御配置へ移ったときに、光る防御スロット（ステージ）が
 *   画面の外へ押し出されないようにするため。結果パネルは逆に、画面へ入るようスクロールさせる（VerifyResultPanel が
 *   フォーカスとは別に scrollIntoView で動かす）
 */
export function focusIfFocusLost(element: HTMLElement | null, options: { preventScroll?: boolean } = {}): void {
  if (!element) return;
  const active = document.activeElement;
  if (active === null || active === document.body) {
    element.focus({ preventScroll: options.preventScroll ?? false });
  }
}
