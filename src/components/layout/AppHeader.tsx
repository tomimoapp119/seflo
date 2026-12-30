import type { ReactNode } from 'react';
import { SefloLogo } from '../icons/SefloLogo.tsx';

/**
 * ヘッダー（ロゴ・アプリ名・サブタイトル・フェーズ表示）
 *
 * 設計意図:
 * - 表示は要件定義書 1.1 の「Seflo ｜ 動きでわかるサイバーセキュリティ入門」。見出し（h1）はアプリ名だけにし、
 *   読み上げで区切り記号を読ませない
 * - フェーズ表示やクリア済みバッジ（Step 4）は children で受け取り、ヘッダー自体は再生の状態を知らない
 * - アプリ名とフェーズ表示を横一列に並べるのは 1024px 以上。タブレット幅で並べるとサブタイトルが途中で折り返すため
 */
export function AppHeader({ children }: { children?: ReactNode }) {
  return (
    <header className="border-b border-slate-200 bg-white">
      <div className="mx-auto flex max-w-5xl flex-col gap-2 px-4 py-2 md:py-3 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex items-center gap-2.5">
          <SefloLogo className="size-8 shrink-0 md:size-9" />
          {/* スマホでは2行に積み、区切り記号は横並びのときだけ出す（折り返して記号だけが残るのを防ぐ） */}
          <div className="flex flex-col sm:flex-row sm:items-baseline sm:gap-x-2">
            <h1 className="text-xl leading-tight font-bold tracking-tight text-blue-900 md:text-2xl">Seflo</h1>
            <span aria-hidden="true" className="hidden text-slate-500 sm:inline">
              ｜
            </span>
            <p className="text-xs font-medium text-slate-700 sm:text-sm sm:whitespace-nowrap">動きでわかるサイバーセキュリティ入門</p>
          </div>
        </div>
        {children}
      </div>
    </header>
  );
}
