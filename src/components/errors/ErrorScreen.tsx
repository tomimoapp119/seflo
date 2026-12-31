import { useId } from 'react';
import { MAX_LOG_ARRAY_ITEMS, MAX_LOG_STRING_LENGTH } from '../../utils/logger.ts';
import { AppFooter } from '../layout/AppFooter.tsx';
import { AppHeader } from '../layout/AppHeader.tsx';
import { primaryButtonClass } from '../ui/styles.ts';

/**
 * フォールバックのエラー画面（シナリオの読み込み失敗・描画中の例外・シナリオが無いとき）
 *
 * 設計意図:
 * - クラッシュして白い画面にせず、「何が起きたか」「どうすればよいか（再読み込み）」を初心者にも分かる言葉で出す
 *   （要件定義書 3.5・4.4、ADR-002）
 * - 外部へ送らない代わりに、開発者へ知らせるときに添えてもらう情報（ファイル名・検証の場所・エラーの種類）を
 *   折りたたんで出す。シナリオ JSON の本文やユーザーのデータは含めない
 * - 描画中の例外のフォールバックとしても使うため、Motion・シナリオ・再生の状態に依存しない部品だけで作る
 * - 文字はすべてプレーンテキストとして描画する（dangerouslySetInnerHTML を使わない）
 */

interface ErrorScreenProps {
  title: string;
  message: string;
  /** 開発者向けの情報（1行ずつ）。省略すると出さない */
  details?: readonly string[];
  /** 再読み込みの処理（テストで差し替える） */
  onReload?: () => void;
}

const reloadPage = () => window.location.reload();

/** 開発者向けの情報の各行を、ログと同じ上限で切り詰める（画面が崩れるほど長い行・件数を出さない） */
function limitDetails(details: readonly string[]): string[] {
  const lines = details
    .slice(0, MAX_LOG_ARRAY_ITEMS)
    .map((line) => (line.length > MAX_LOG_STRING_LENGTH ? `${line.slice(0, MAX_LOG_STRING_LENGTH)}…` : line));
  if (details.length > MAX_LOG_ARRAY_ITEMS) lines.push(`…ほか${details.length - MAX_LOG_ARRAY_ITEMS}件`);
  return lines;
}

export function ErrorScreen({ title, message, details, onReload = reloadPage }: ErrorScreenProps) {
  const headingId = useId();

  return (
    <div className="flex min-h-screen flex-col">
      <AppHeader />
      <main className="mx-auto w-full max-w-3xl flex-1 px-4 py-6">
        <section
          role="alert"
          aria-labelledby={headingId}
          className="flex flex-col gap-3 rounded-2xl border-2 border-red-700 bg-red-50 p-4 md:p-6"
        >
          <h2 id={headingId} className="text-lg font-bold text-red-800 md:text-xl">
            {title}
          </h2>
          <p className="text-sm leading-relaxed text-slate-900 md:text-base">{message}</p>
          <p className="text-sm leading-relaxed text-slate-800">
            再読み込みしても直らない場合は、下の「開発者向けの情報」を添えて、画面の下の「不具合のご報告」（GitHub の Issue）から開発者へお知らせください。個人情報は書かないでください。
          </p>
          <div>
            <button type="button" className={primaryButtonClass} onClick={onReload}>
              再読み込み
            </button>
          </div>
          {details && details.length > 0 && (
            <details className="rounded-lg border border-red-200 bg-white p-3 text-sm text-slate-900">
              <summary className="cursor-pointer font-bold focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-blue-700">
                開発者向けの情報
              </summary>
              <ul className="mt-2 flex list-disc flex-col gap-1 pl-5 font-mono text-xs break-all">
                {limitDetails(details).map((line, index) => (
                  // 同じ文の行がありうるため、順番を key に含める（並べ替えは起きない）
                  <li key={`${index}:${line}`}>{line}</li>
                ))}
              </ul>
            </details>
          )}
        </section>
      </main>
      <AppFooter />
    </div>
  );
}
