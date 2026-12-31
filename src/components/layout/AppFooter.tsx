import { ISSUES_URL, SUPPORT_CHANNEL_LABEL } from '../../config/support.ts';

/**
 * フッター（情報の扱いの表示・問題報告の窓口）
 *
 * 設計意図:
 * - 公開時に「情報を収集・送信しない」旨を表示する（LEGAL-02、個人情報保護法の説明責任）。メイン画面とエラー画面の両方に置き、
 *   どの画面からでも確かめられるようにする
 * - 窓口の URL が決まるまでは名前だけを出す（src/config/support.ts）。外部のリンクは新しいタブで開き、
 *   rel="noopener noreferrer" で開いた先へ参照元を渡さない
 * - 文字・線は濃い色（ADR-005）。小さい文字でもコントラストを保つため slate-700 以上を使う
 */
export function AppFooter() {
  return (
    <footer className="border-t border-slate-200 bg-white">
      <div className="mx-auto flex max-w-5xl flex-col gap-1 px-4 py-3 text-xs leading-relaxed text-slate-700">
        <p>
          Seflo は、お名前・メールアドレスなどの情報を集めず、外部へ送信もしません。アクセス解析・広告もありません。
          クリアの記録は、お使いのブラウザの中にだけ保存します。
        </p>
        <p>
          不具合のご報告：
          {ISSUES_URL ? (
            <a
              href={ISSUES_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="font-bold text-blue-800 underline focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-blue-700"
            >
              {SUPPORT_CHANNEL_LABEL}
            </a>
          ) : (
            <span className="font-bold">{SUPPORT_CHANNEL_LABEL}</span>
          )}
          （個人情報は書かないでください）
        </p>
      </div>
    </footer>
  );
}
