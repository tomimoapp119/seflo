import { Fragment, type ReactNode, type Ref } from 'react';
import type { LureMail, LurePoint, LureTarget, ScenarioLure } from '../../schemas/scenario.ts';
import { NumberBadge } from '../ui/NumberBadge.tsx';

/**
 * 手口のふりかえり「なぜ引っかかってしまうのか」（攻撃を最後まで見た後に、ステージの下へ出す）
 *
 * 設計意図:
 * - 解説文（下部バー）は60文字までで、再生中は流れていくため、だましの仕掛けを読み切れない。
 *   攻撃を見終えた区切りで、偽メールの見本と理由を並べて「どこで、なぜ引っかかるのか」をじっくり見せる（ADR-011）
 * - 見本の場所と説明を同じ番号の印で結ぶ。番号は説明（points）の並び順で 1 から振る
 * - 見本のアドレス・リンク先はリンクにせず文字として出す（押して開ける要素を作らない）。中身はすべてプレーンテキストで描き、
 *   dangerouslySetInnerHTML は使わない
 * - 中身はシナリオ JSON（lure）から取る。防御パーツの名前や答えは書かない（スキーマの設計意図を参照）
 * - リンクの無い見本（文だけで返信や振込を頼むメール：ADR-017）では、ボタンとリンク先の行を出さない。
 *   無いものを空の枠で描くと、「押す先があるメール」だと誤って読まれるため
 * - 見出しの下の案内文は、全シナリオ共通の文にする（シナリオごとに書かせると、答えのヒントが混ざりうるため）。
 *   見本が無いシナリオ（偽の Wi-Fi・SQLインジェクション・ランサムウェアなど）の理由は、人をだます方法とは限らない
 *   （プログラムの弱点・入口の機器の古さなど）。「だます」と言わず、どの手口にも当てはまる言い方にする（ADR-021）
 */

/** 見本があるときの案内文。見本のメールと、だまされてしまう理由を番号で結ぶ */
const LURE_LEAD_WITH_MAIL = '攻撃者は、たとえばこんなメールを送ってきます。だまされてしまう理由を、番号で示しました。';

/** 見本が無いときの案内文。どの手口にも当てはまるよう、「だます」と言わない（ADR-021） */
const LURE_LEAD_WITHOUT_MAIL = 'この攻撃がうまくいってしまう理由を、番号で示しました。';

/** 見本の場所の呼び名（説明の行と、読み上げに使う） */
const TARGET_LABELS: Record<LureTarget, string> = {
  sender: '差出人',
  subject: '件名',
  body: '本文',
  link: 'リンク先',
};

/** 見本の場所ごとに、そこを指す説明の番号をまとめる */
function groupMarksByTarget(points: readonly LurePoint[]): Partial<Record<LureTarget, number[]>> {
  const marks: Partial<Record<LureTarget, number[]>> = {};
  points.forEach((point, index) => {
    if (point.target === undefined) return;
    (marks[point.target] ??= []).push(index + 1);
  });
  return marks;
}

/**
 * アドレスを「.」「@」「/」の直後で折り返せるようにする
 * 設計意図: 狭い画面で「exa / mple.com」のように単語の途中で切れると、どこまでが本当の持ち主（末尾の部分）か読み取りにくい。
 * 区切りの直後にだけ折り返しの候補（<wbr>）を置き、それでも収まらない長い部分だけを途中で折る
 */
function withAddressBreaks(text: string): ReactNode {
  // 区切りで終わる塊に分ける（後読みの正規表現は古い Safari で使えないため、match で切り出す）
  const parts = (text.match(/[^.@/]*[.@/]?/g) ?? []).filter((part) => part !== '');
  return parts.map((part, index) => (
    <Fragment key={index}>
      {index > 0 && <wbr />}
      {part}
    </Fragment>
  ));
}

/** 手口の番号の印。見た目は丸の中の数字、読み上げは「手口1」 */
function MarkNumber({ number }: { number: number }) {
  return <NumberBadge number={number} tone="danger" srLabel="手口" />;
}

function Marks({ numbers }: { numbers: readonly number[] | undefined }) {
  if (!numbers || numbers.length === 0) return null;
  return (
    <span className="inline-flex shrink-0 gap-1">
      {numbers.map((number) => (
        <MarkNumber key={number} number={number} />
      ))}
    </span>
  );
}

/** 攻撃者が送ってくる偽メールの見本 */
function LureMailCard({ mail, marks }: { mail: LureMail; marks: Partial<Record<LureTarget, number[]>> }) {
  // スキーマが「2つとも書くか、2つとも書かないか」を保証しているが、型の上でも両方あるときだけ描く
  const link =
    mail.linkLabel !== undefined && mail.linkUrl !== undefined ? { label: mail.linkLabel, url: mail.linkUrl } : null;

  return (
    <figure className="flex min-w-0 flex-col gap-2 rounded-xl border-2 border-slate-300 bg-white p-3" data-lure-mail="true">
      <figcaption className="text-xs font-bold text-slate-700">届いたメール（見本）</figcaption>

      <dl className="grid grid-cols-[auto_minmax(0,1fr)] gap-x-2 gap-y-1 text-sm">
        <dt className="text-slate-700">差出人</dt>
        <dd className="flex items-start justify-between gap-2">
          <span className="min-w-0">
            <span className="font-bold text-slate-900">{mail.senderName}</span>{' '}
            <span className="break-words text-slate-700">&lt;{withAddressBreaks(mail.senderAddress)}&gt;</span>
          </span>
          <Marks numbers={marks.sender} />
        </dd>
        <dt className="text-slate-700">件名</dt>
        <dd className="flex items-start justify-between gap-2">
          <span className="min-w-0 font-bold text-slate-900">{mail.subject}</span>
          <Marks numbers={marks.subject} />
        </dd>
      </dl>

      <div className="flex flex-col items-start gap-2 border-t border-slate-200 pt-2">
        <p className="flex w-full items-start justify-between gap-2 text-sm leading-relaxed text-slate-900">
          <span className="min-w-0">{mail.body}</span>
          <Marks numbers={marks.body} />
        </p>
        {/* メールの中のボタンの見た目だけを描く。押せる要素にはしない */}
        {link && (
          <span className="rounded-md bg-blue-700 px-3 py-1.5 text-sm font-bold text-white select-none">
            <span className="sr-only">メールの中のボタン：</span>
            {link.label}
          </span>
        )}
      </div>

      {link && (
        <p className="flex items-start justify-between gap-2 rounded-md bg-slate-100 px-2 py-1.5 text-xs text-slate-900">
          <span className="min-w-0">
            <span className="font-bold">ボタンのリンク先：</span>
            <span className="font-mono break-words">{withAddressBreaks(link.url)}</span>
          </span>
          <Marks numbers={marks.link} />
        </p>
      )}

      <p className="text-xs text-slate-700">
        ※ 説明のための架空のメールです。アドレスは例示用に予約されたもので、実在する組織のものではありません。
      </p>
    </figure>
  );
}

export function LurePanel({ lure, ref }: { lure: ScenarioLure; ref?: Ref<HTMLElement> }) {
  const marks = groupMarksByTarget(lure.points);

  return (
    <section
      ref={ref}
      aria-labelledby="lure-heading"
      // スクロールで画面に入れるとき、下に固定したバーの裏に隠れないよう余白を取る
      className="flex scroll-mt-3 scroll-mb-44 flex-col gap-3 rounded-2xl border-2 border-amber-700 bg-amber-50 p-4"
      data-lure="true"
    >
      <div>
        <h2 id="lure-heading" className="text-lg font-bold text-amber-900">
          なぜ引っかかってしまうのか
        </h2>
        <p className="mt-1 text-sm text-slate-900">
          {lure.mail ? LURE_LEAD_WITH_MAIL : LURE_LEAD_WITHOUT_MAIL}
        </p>
      </div>

      <div className={lure.mail ? 'grid gap-3 md:grid-cols-2 md:items-start' : undefined}>
        {lure.mail && <LureMailCard mail={lure.mail} marks={marks} />}
        <ol className="flex flex-col gap-3">
          {lure.points.map((point, index) => (
            <li key={index} className="flex items-start gap-2">
              <MarkNumber number={index + 1} />
              <p className="text-sm leading-relaxed text-slate-900">
                <span className="font-bold">{point.label}</span>
                {point.target && <span className="text-slate-700">（{TARGET_LABELS[point.target]}）</span>}：{point.text}
              </p>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}
