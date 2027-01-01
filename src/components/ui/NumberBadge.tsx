/**
 * 番号の印（丸の中の数字）
 *
 * 設計意図:
 * - 手口のふりかえり（危険＝赤）と防げた理由（安全＝緑）で、同じ形の番号を使い、説明と図の場所を結ぶ
 * - シナリオ一覧の並びの番号は、危険・安全のどちらでもないため青（info）にする
 * - 見た目は数字だけにし、読み上げでは「手口1」「理由1」のように何の番号かを添える
 * - 白い文字が背景と 4.5:1 以上になる濃い色だけを使う（ADR-005）
 */

export type NumberBadgeTone = 'danger' | 'safe' | 'info';

const TONE_CLASSES: Record<NumberBadgeTone, string> = {
  danger: 'bg-red-700',
  safe: 'bg-emerald-700',
  info: 'bg-blue-800',
};

export function NumberBadge({ number, tone, srLabel }: { number: number; tone: NumberBadgeTone; srLabel: string }) {
  return (
    <span
      className={`inline-flex size-5 shrink-0 items-center justify-center rounded-full text-xs font-bold text-white ${TONE_CLASSES[tone]}`}
      data-mark={number}
    >
      <span aria-hidden="true">{number}</span>
      <span className="sr-only">
        {srLabel}
        {number}
      </span>
    </span>
  );
}
