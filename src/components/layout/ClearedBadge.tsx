import { ClearedMarkIcon } from '../icons/ClearedMarkIcon.tsx';

/**
 * クリア済みバッジ（ヘッダーに出す）
 *
 * 設計意図:
 * - クリアしたシナリオを開いたときだけ出す（未クリアの間は出さない）。表示の元は localStorage の進捗（要件定義書 3.2 A）
 * - 緑の盾＋チェックの形と「クリア済み」の文字を並べ、色だけに頼らない。文字は白背景で 4.5:1 以上の濃い緑（emerald-800）
 * - 新しくクリアした瞬間は結果パネル（role="status"）が知らせるため、ここでは読み上げの通知を出さない
 */
export function ClearedBadge() {
  return (
    <p
      className="inline-flex shrink-0 items-center gap-1 rounded-full border-2 border-emerald-700 bg-emerald-50 py-0.5 pr-2.5 pl-1 text-xs font-bold whitespace-nowrap text-emerald-800 md:text-sm"
      data-cleared="true"
    >
      <ClearedMarkIcon className="size-5 shrink-0 md:size-6" />
      クリア済み
    </p>
  );
}
