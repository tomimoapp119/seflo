import type { ComponentPropsWithoutRef } from 'react';
import type { ExplanationDetail } from '../../schemas/scenario.ts';
import { NumberBadge } from './NumberBadge.tsx';

/**
 * 開け閉めできる詳しい説明の欄（はじめは閉じておき、押すと開く）
 *
 * 設計意図:
 * - 「なぜ？」を、知識がない人でも分かるよう段階に分けて見せる。いつも開いておくとページが長くなるため、
 *   疑問を持った人だけが開ける形にする（ADR-012 の改訂）
 * - 気を付けることの詳しい説明（cautionDetail）と、防げなかった理由の詳しい説明（failureDetail：ADR-016）で
 *   同じ部品を使い、見た目と操作をそろえる。枠と見出しの色だけを変える（気を付けること＝琥珀、防げなかった理由＝赤）
 * - 段階は攻撃の手順なので、手口のふりかえりと同じ赤い番号の印（読み上げは「段階1」）で並べる
 * - 中身はシナリオ JSON だけから取り、プレーンテキストで描く。開け閉めの見出し（summary）以外に押せる要素を作らない
 */

/** 枠と見出しの色。Tailwind が読み取れるよう、クラス名は省略せずに書く */
const TONE_CLASSES = {
  caution: { box: 'border-amber-700', summary: 'text-amber-900' },
  danger: { box: 'border-red-700', summary: 'text-red-800' },
} as const;

export type ExplanationDetailsTone = keyof typeof TONE_CLASSES;

interface ExplanationDetailsProps extends Omit<ComponentPropsWithoutRef<'details'>, 'children' | 'className'> {
  detail: ExplanationDetail;
  tone: ExplanationDetailsTone;
  /** 段階の一覧の読み上げ用の名前（例：この手口の流れ） */
  listLabel: string;
}

export function ExplanationDetails({ detail, tone, listLabel, ...rest }: ExplanationDetailsProps) {
  const colors = TONE_CLASSES[tone];
  return (
    <details className={`rounded-lg border ${colors.box} bg-white px-3 py-2 text-sm text-slate-900`} {...rest}>
      <summary
        className={`cursor-pointer font-bold ${colors.summary} focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-blue-700`}
      >
        {detail.summary}
      </summary>
      <ol aria-label={listLabel} className="mt-2 flex flex-col gap-3">
        {detail.steps.map((step, index) => (
          <li key={index} className="flex items-start gap-2">
            <NumberBadge number={index + 1} tone="danger" srLabel="段階" />
            <p className="leading-relaxed">
              <span className="font-bold">{step.label}</span>：{step.text}
            </p>
          </li>
        ))}
      </ol>
      {detail.note && <p className="mt-3 leading-relaxed">{detail.note}</p>}
    </details>
  );
}
