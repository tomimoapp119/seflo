import type { ReactNode } from 'react';
import { SefloLogo } from '../icons/SefloLogo.tsx';

/**
 * ヘッダー（ロゴ・アプリ名・サブタイトル・フェーズ表示）
 *
 * 設計意図:
 * - 表示は要件定義書 1.1 の「Seflo ｜ 動きでわかるサイバーセキュリティ入門」。見出し（h1）はアプリ名だけにし、
 *   読み上げで区切り記号を読ませない
 * - フェーズ表示は children、クリア済みバッジは badge で受け取り、ヘッダー自体は再生の状態や進捗を知らない
 * - バッジはアプリ名と同じ行の右端に置く。フェーズ表示の行に並べると、スマホ幅で3つのフェーズが1行に収まらなくなるため。
 *   スマホ幅（640px 未満）では「Seflo」とバッジを1行目、サブタイトルを2行目にまとめて置く。ロゴ・サブタイトル・バッジを
 *   1行に並べると幅が足りず、サブタイトルの最後の1文字だけが折り返すため（390px 幅で確認）
 * - アプリ名とフェーズ表示を横一列に並べるのは 1024px 以上。タブレット幅で並べるとサブタイトルが途中で折り返すため
 */
export function AppHeader({ children, badge }: { children?: ReactNode; badge?: ReactNode }) {
  return (
    <header className="border-b border-slate-200 bg-white">
      <div className="mx-auto flex max-w-5xl flex-col gap-2 px-4 py-2 md:py-3 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex items-center gap-2.5">
          <SefloLogo className="size-8 shrink-0 md:size-9" />
          {/*
            スマホではサブタイトルを最後の行に送り（order-last・basis-full）、区切り記号は横並びのときだけ出す
            （折り返して記号だけが残るのを防ぐ）。読み上げの順番は DOM の順（アプリ名→サブタイトル→バッジ）のまま
          */}
          <div className="flex min-w-0 flex-1 flex-wrap items-baseline gap-x-2">
            <h1 className="text-xl leading-tight font-bold tracking-tight text-blue-900 md:text-2xl">Seflo</h1>
            <span aria-hidden="true" className="hidden text-slate-500 sm:inline">
              ｜
            </span>
            <p className="order-last basis-full text-xs font-medium text-slate-700 sm:order-none sm:basis-auto sm:text-sm sm:whitespace-nowrap">
              動きでわかるサイバーセキュリティ入門
            </p>
            {badge && <div className="ml-auto self-center lg:ml-1">{badge}</div>}
          </div>
        </div>
        {children}
      </div>
    </header>
  );
}
