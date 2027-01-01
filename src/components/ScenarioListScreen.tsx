import { useScreenEntryFocus } from '../hooks/useScreenEntryFocus.ts';
import { scenarioHash } from '../navigation/appRoute.ts';
import type { Scenario } from '../schemas/scenario.ts';
import { AppFooter } from './layout/AppFooter.tsx';
import { AppHeader } from './layout/AppHeader.tsx';
import { ClearedBadge } from './layout/ClearedBadge.tsx';
import { NumberBadge } from './ui/NumberBadge.tsx';

/**
 * シナリオ一覧画面（シナリオが2つ以上のときのトップ：ADR-015）
 *
 * 設計意図:
 * - 並びは読み込みで `order` の順にそろえたものをそのまま使い、番号は上から 1, 2, 3… と振る（要件定義書 3.2 F）
 * - クリアしたかは App が持つ進捗から受け取る。一覧と学習画面で同じ記録を見せるため（ADR-010 の再評価トリガー）
 * - カードはリンクにする。キーボードで選べ、新しいタブでも開けるようにするため。カードのどこを押しても開けるよう、
 *   リンクの ::after をカード全体に広げる。リンクの名前はシナリオ名だけにし、読み上げが長くならないようにする
 * - 「はじめる →」は見た目の手がかり（押せるカードだと分かるように）。リンクの名前と重なるため読み上げない
 */
export function ScenarioListScreen({
  scenarios,
  isCleared,
  notFound,
  focusHeadingOnMount,
}: {
  scenarios: readonly Scenario[];
  isCleared: (scenarioId: string) => boolean;
  /** 指定されたシナリオが見つからず、この画面を出しているか */
  notFound: boolean;
  /** 画面が切り替わって開いたか（開いたときに見出しへフォーカスを移す） */
  focusHeadingOnMount: boolean;
}) {
  const headingRef = useScreenEntryFocus<HTMLHeadingElement>(focusHeadingOnMount);

  return (
    <div className="flex min-h-screen flex-col">
      <AppHeader />

      <main className="mx-auto flex w-full max-w-5xl flex-1 flex-col gap-3 px-4 py-4 md:gap-4 md:py-6">
        <div>
          <h2 ref={headingRef} tabIndex={-1} className="text-base font-bold text-slate-900 outline-none md:text-xl">
            シナリオを選ぶ
          </h2>
          <p className="mt-0.5 text-xs text-slate-700 md:text-sm">上から順に進めるのがおすすめです。</p>
        </div>

        {notFound && (
          <p className="rounded-lg border-2 border-amber-600 bg-amber-50 px-3 py-2 text-sm font-medium text-amber-900">
            指定されたシナリオが見つかりませんでした。下の一覧から選んでください。
          </p>
        )}

        <ol className="grid gap-3 md:grid-cols-2 md:gap-4">
          {scenarios.map((scenario, index) => (
            <ScenarioCard key={scenario.id} number={index + 1} scenario={scenario} cleared={isCleared(scenario.id)} />
          ))}
        </ol>
      </main>

      <AppFooter />
    </div>
  );
}

function ScenarioCard({ number, scenario, cleared }: { number: number; scenario: Scenario; cleared: boolean }) {
  return (
    <li
      className="relative flex flex-col gap-2 rounded-xl border-2 border-slate-300 bg-white p-4 hover:border-blue-700 hover:bg-blue-50"
      data-scenario-card={scenario.id}
    >
      <h3 className="flex items-start gap-2 text-base leading-snug font-bold text-slate-900">
        <span className="mt-0.5 flex">
          <NumberBadge number={number} tone="info" srLabel="シナリオ" />
        </span>
        <a
          href={scenarioHash(scenario.id)}
          className="after:absolute after:inset-0 after:rounded-xl focus-visible:outline-none focus-visible:after:outline-3 focus-visible:after:outline-offset-2 focus-visible:after:outline-blue-700"
        >
          {scenario.title}
        </a>
      </h3>
      <p className="text-sm text-slate-700">{scenario.description}</p>
      <div className="mt-auto flex min-h-7 items-center justify-between gap-2">
        {cleared ? <ClearedBadge /> : <span />}
        <span aria-hidden="true" className="text-sm font-bold text-blue-800">
          はじめる →
        </span>
      </div>
    </li>
  );
}
