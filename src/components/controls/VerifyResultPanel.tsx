import { useEffect, useRef } from 'react';
import type { VerifyResult } from '../../domain/scenarioPlayer.ts';
import { DEFENSE_ICON_COMPONENTS } from '../icons/registry.ts';
import { focusIfFocusLost } from '../ui/focus.ts';
import { buttonClass, primaryButtonClass } from '../ui/styles.ts';

/**
 * 検証の結果パネル（成功／失敗の解説）
 *
 * 設計意図:
 * - 正解なら「なぜ防げたか」、不正解なら「なぜ防げなかったか」を、選んだパーツの feedback で出す（要件定義書 2・3.5）
 * - 失敗時は「再挑戦」を出す。再挑戦は防御配置へ戻り、選択を解除する（要件定義書 3.4 改訂）
 * - 表示するのは、検証の最後のステップのアニメーションが終わってから（呼び出し側が制御する：ADR-007・ADR-009）
 * - 成功・失敗は色だけでなく、見出しの文言とパーツのイラストの目印（盾／ひびとギザギザ）でも示す
 * - 出たときに、パネルを画面に入れる。スマホや小さい画面ではステージの下に出るため、スクロールしないと気付けない
 *   （初心者による確認で指摘：DEPLOYMENT_CHECKLIST）。以前はフォーカスが行き場を失ったときだけ、フォーカスの移動に
 *   伴って画面が動いたため、「進む」ボタンを押したまま（フォーカスがボタンに残る）だと動かなかった
 */

interface VerifyResultPanelProps {
  result: VerifyResult;
  onRetry: () => void;
  onReplayAttack: () => void;
  /** 動きを減らす設定。なめらかなスクロールをせずに画面へ入れる */
  reducedMotion?: boolean;
}

export function VerifyResultPanel({ result, onRetry, onReplayAttack, reducedMotion = false }: VerifyResultPanelProps) {
  const panelRef = useRef<HTMLElement>(null);
  const isProtected = result.outcome === 'protected';

  // 出たとき（検証のたびに作り直される）に一度だけ動かす。表示中に設定が変わっても、画面を動かし直さない
  const reducedMotionOnShowRef = useRef(reducedMotion);
  useEffect(() => {
    const panel = panelRef.current;
    if (!panel) return;
    // 画面はこの後の scrollIntoView で動かすため、フォーカスの移動では動かさない（二重にスクロールさせない）
    focusIfFocusLost(panel, { preventScroll: true });
    // jsdom など scrollIntoView の無い環境でも止めない
    if (typeof panel.scrollIntoView === 'function') {
      panel.scrollIntoView({ behavior: reducedMotionOnShowRef.current ? 'auto' : 'smooth', block: 'nearest' });
    }
  }, []);

  return (
    <section
      ref={panelRef}
      tabIndex={-1}
      role="status"
      aria-labelledby="verify-result-heading"
      // スクロールで画面に入れるとき、下に固定した再生バーの裏に隠れないよう余白を取る（手口のふりかえりと同じ）
      className={`flex scroll-mt-3 scroll-mb-44 flex-col gap-3 rounded-2xl border-2 p-4 focus:outline-none ${
        isProtected ? 'border-emerald-700 bg-emerald-50' : 'border-red-700 bg-red-50'
      }`}
      data-outcome={result.outcome}
    >
      <h2 id="verify-result-heading" className={`text-lg font-bold ${isProtected ? 'text-emerald-800' : 'text-red-800'}`}>
        {/* 失敗の見出しは、どのシナリオの被害（侵入・振込など）にも当てはまる言い方にする（ADR-017） */}
        {isProtected ? '防御成功！シナリオクリア' : '防御失敗…攻撃を防げませんでした'}
      </h2>
      <div>
        <h3 className="text-sm font-bold text-slate-900">{isProtected ? 'なぜ防げたのか' : 'なぜ防げなかったのか'}</h3>
        <ul className="mt-2 flex flex-col gap-2">
          {result.selectedOptions.map((option) => {
            const Icon = DEFENSE_ICON_COMPONENTS[option.icon];
            return (
              <li key={option.id} className="flex items-start gap-3">
                <Icon status={isProtected ? 'protected' : 'danger'} className="size-12 shrink-0" />
                <p className="text-sm leading-relaxed text-slate-900">
                  <span className="font-bold">{option.label}</span>：{option.feedback}
                </p>
              </li>
            );
          })}
        </ul>
      </div>
      <div className="flex flex-wrap gap-2">
        {isProtected ? (
          <button type="button" className={buttonClass} onClick={onReplayAttack}>
            攻撃からもう一度見る
          </button>
        ) : (
          <button type="button" className={primaryButtonClass} onClick={onRetry}>
            再挑戦
          </button>
        )}
      </div>
    </section>
  );
}
