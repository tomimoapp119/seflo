/**
 * 画面共通のボタンの見た目（Tailwind のクラス）
 *
 * 設計意図:
 * - ボタンの見た目を1か所にまとめ、画面ごとに色・余白・フォーカス表示がずれないようにする（DRY）
 * - 文字色は白背景で 4.5:1 以上（slate-800・blue-700 等）。フォーカスは太い青の枠で示す（要件定義書 4.3）
 * - 押せないボタンは薄く表示する（無効なコントロールはコントラスト基準の対象外）
 */

const focusRing = 'focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-blue-700';

/** スマホでは余白を詰め、下部バーが画面を占めすぎないようにする（押せる大きさは 32px 以上を保つ） */
const size = 'px-2.5 py-1.5 text-sm md:px-3 md:py-2';

export const buttonClass = `rounded-lg border border-slate-300 bg-white ${size} font-medium text-slate-800 hover:bg-slate-100 disabled:cursor-not-allowed disabled:opacity-40 ${focusRing}`;

export const primaryButtonClass = `rounded-lg border border-blue-700 bg-blue-700 ${size} font-bold text-white hover:bg-blue-800 disabled:cursor-not-allowed disabled:opacity-40 ${focusRing}`;

/** 押されている状態（速度の選択など）のボタン */
export const pressedButtonClass = `rounded-lg border-2 border-blue-700 bg-blue-50 ${size} font-bold text-blue-800 ${focusRing}`;
