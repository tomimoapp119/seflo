import type { DefenseExplanation } from '../../domain/scenarioPlayer.ts';
import { DEFENSE_ICON_COMPONENTS } from '../icons/registry.ts';
import { NumberBadge } from '../ui/NumberBadge.tsx';

/**
 * 防げた理由の詳しい説明「なぜ〇〇で防げたのか」（検証で防御に成功したときだけ、結果パネルの下に出す）
 *
 * 設計意図:
 * - 結果パネルの解説文（feedback）は1文だけで、仕組みの実感までは届かない。攻撃者が通る関門を順に並べ、
 *   「前の関門は通ってしまうが、最後の関門で止まる」様子と、止まる理由を番号付きで見せる（ADR-012）
 * - 関門は、通ってしまう＝赤の破線、止まる＝緑の実線と文字の札で描く（ステージと同じく、攻撃は破線・防御は実線。色だけに頼らない）
 * - 「それでも気を付けること」を添え、防御が万能だと誤解させない
 * - 気を付けることの詳しい説明（cautionDetail）は、はじめは閉じた欄（details）に入れる。初心者の確認で長さは
 *   「ちょうどよい」だったため、いつも開いてページを長くせず、「なぜ？」と思った人だけが開けるようにする。
 *   段階は攻撃の手順なので、手口のふりかえりと同じ赤い番号の印で並べる（ADR-012 の改訂）
 * - 結果パネル（role="status"）の外に置く。長い説明を読み上げの通知に含めないため
 * - 中身はシナリオ JSON（defenseOptions[].explainer）だけから取り、プレーンテキストで描く
 */
export function DefenseExplainerPanel({ explanation }: { explanation: DefenseExplanation }) {
  const { option, explainer } = explanation;
  const Icon = DEFENSE_ICON_COMPONENTS[option.icon];
  const headingId = `defense-explainer-${option.id}`;
  const lastGateIndex = explainer.gates.length - 1;

  return (
    <section
      aria-labelledby={headingId}
      className="flex flex-col gap-3 rounded-2xl border-2 border-emerald-700 bg-white p-4"
      data-explainer={option.id}
    >
      <div className="flex items-center gap-3">
        <Icon status="protected" className="size-12 shrink-0" />
        <div>
          <h2 id={headingId} className="text-lg font-bold text-emerald-800">
            なぜ{option.label}で防げたのか
          </h2>
          <p className="mt-0.5 text-sm text-slate-900">攻撃者が入り込もうとしたときの流れです。最後の関門で止まります。</p>
        </div>
      </div>

      <ol aria-label="攻撃者が通る関門" className="flex flex-col gap-1 md:flex-row md:gap-2">
        {explainer.gates.map((gate, index) => {
          const isStop = index === lastGateIndex;
          return (
            <li
              key={index}
              className="flex flex-col items-center gap-1 md:flex-1 md:flex-row md:items-stretch md:gap-2"
              data-gate={isStop ? 'stop' : 'pass'}
            >
              {index > 0 && (
                // 関門の順番を示す矢印（スマホは下向き、PC は右向き）。PC では左右の枠の高さをそろえ、矢印だけを中央に置く
                <span aria-hidden="true" className="rotate-90 self-center text-xl leading-none font-bold text-slate-700 md:rotate-0">
                  →
                </span>
              )}
              <div
                className={`flex w-full flex-1 flex-col gap-1 rounded-xl border-2 p-3 ${
                  isStop ? 'border-solid border-emerald-700 bg-emerald-50' : 'border-dashed border-red-700 bg-red-50'
                }`}
              >
                <div className="flex flex-wrap items-center justify-between gap-x-2 gap-y-1">
                  <p className="text-sm font-bold text-slate-900">
                    <span className="mr-1 text-xs font-medium text-slate-700">関門{index + 1}</span>
                    {gate.label}
                  </p>
                  <span
                    className={`rounded-full px-2 py-0.5 text-xs font-bold text-white ${isStop ? 'bg-emerald-700' : 'bg-red-700'}`}
                  >
                    {isStop ? 'ここで止まる' : '通ってしまう'}
                  </span>
                </div>
                <p className="text-sm leading-relaxed text-slate-900">{gate.text}</p>
              </div>
            </li>
          );
        })}
      </ol>

      <div>
        <h3 className="text-sm font-bold text-slate-900">防げる理由</h3>
        <ol className="mt-2 flex flex-col gap-3">
          {explainer.points.map((point, index) => (
            <li key={index} className="flex items-start gap-2">
              <NumberBadge number={index + 1} tone="safe" srLabel="理由" />
              <p className="text-sm leading-relaxed text-slate-900">
                <span className="font-bold">{point.label}</span>：{point.text}
              </p>
            </li>
          ))}
        </ol>
      </div>

      {explainer.caution && (
        <p className="rounded-lg border border-amber-700 bg-amber-50 px-3 py-2 text-sm leading-relaxed text-slate-900">
          <span className="font-bold text-amber-900">それでも気を付けること：</span>
          {explainer.caution}
        </p>
      )}
      {explainer.caution && explainer.cautionDetail && (
        <details className="rounded-lg border border-amber-700 bg-white px-3 py-2 text-sm text-slate-900" data-caution-detail="true">
          <summary className="cursor-pointer font-bold text-amber-900 focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-blue-700">
            {explainer.cautionDetail.summary}
          </summary>
          <ol aria-label="この手口の流れ" className="mt-2 flex flex-col gap-3">
            {explainer.cautionDetail.steps.map((step, index) => (
              <li key={index} className="flex items-start gap-2">
                <NumberBadge number={index + 1} tone="danger" srLabel="段階" />
                <p className="leading-relaxed">
                  <span className="font-bold">{step.label}</span>：{step.text}
                </p>
              </li>
            ))}
          </ol>
          {explainer.cautionDetail.note && <p className="mt-3 leading-relaxed">{explainer.cautionDetail.note}</p>}
        </details>
      )}
    </section>
  );
}
