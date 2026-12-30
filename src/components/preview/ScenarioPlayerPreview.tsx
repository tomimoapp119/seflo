import { PLAYBACK_SPEEDS, type Phase } from '../../domain/scenarioPlayer.ts';
import { useScenarioPlayer } from '../../hooks/useScenarioPlayer.ts';
import type { Scenario } from '../../schemas/scenario.ts';

/**
 * ステップ再生ロジックの動作確認用の簡易画面（Step 1 専用）
 *
 * 設計意図:
 * - ロジック（useScenarioPlayer）が画面から一通り操作できることを確かめるための最小 UI。
 *   イラスト・アニメーション・キー操作は Step 2〜3 で本番の画面として作り、この画面は置き換える
 * - シナリオ由来のテキストはすべて React の標準エスケープで描画する（dangerouslySetInnerHTML 禁止）
 */

const PHASE_LABELS: Record<Phase, string> = {
  attack: '1. 攻撃を見る',
  defend: '2. 防御を配置',
  verify: '3. 防御を検証',
};

const OUTCOME_LABELS = {
  normal: '通常',
  vulnerable: '防御なしで侵入',
  blocked: 'ブロック',
  bypassed: 'すり抜け',
} as const;

const buttonClass =
  'rounded-md border border-slate-300 bg-white px-3 py-1.5 text-sm font-medium text-slate-800 hover:bg-slate-100 disabled:cursor-not-allowed disabled:opacity-40';
const primaryButtonClass =
  'rounded-md bg-blue-700 px-4 py-2 text-sm font-bold text-white hover:bg-blue-800 disabled:cursor-not-allowed disabled:opacity-40';

export function ScenarioPlayerPreview({ scenario }: { scenario: Scenario }) {
  const { state, derived, actions } = useScenarioPlayer(scenario);
  const nodeLabel = (id: string) => scenario.nodes.find((node) => node.id === id)?.label ?? id;

  return (
    <section className="flex w-full flex-col gap-4 rounded-lg border border-slate-200 bg-white p-4 text-left shadow-sm">
      <header>
        <h2 className="text-lg font-bold text-slate-900">{scenario.title}</h2>
        <p className="text-sm text-slate-700">{scenario.description}</p>
      </header>

      <nav aria-label="学習フェーズ">
        <ol className="flex flex-wrap gap-2 text-sm">
          {(Object.keys(PHASE_LABELS) as Phase[]).map((phase) => (
            <li
              key={phase}
              aria-current={state.phase === phase ? 'step' : undefined}
              className={
                state.phase === phase
                  ? 'rounded-full bg-blue-700 px-3 py-1 font-bold text-white'
                  : 'rounded-full bg-slate-100 px-3 py-1 text-slate-700'
              }
            >
              {PHASE_LABELS[phase]}
            </li>
          ))}
        </ol>
      </nav>

      {state.phase === 'defend' ? (
        <div className="flex flex-col gap-3">
          {scenario.defenseSlots.map((slot) => (
            <fieldset key={slot.id} className="rounded-md border border-slate-300 p-3">
              <legend className="px-1 text-sm font-bold text-slate-900">
                防御スロット（{nodeLabel(slot.targetNode)}の手前）
              </legend>
              <div className="flex flex-col gap-2">
                {scenario.defenseOptions.map((option) => (
                  <label key={option.id} className="flex items-start gap-2 text-sm text-slate-800">
                    <input
                      type="radio"
                      name={`slot-${slot.id}`}
                      value={option.id}
                      checked={state.selections[slot.id] === option.id}
                      onChange={() => actions.selectDefense(slot.id, option.id)}
                      className="mt-1"
                    />
                    <span>
                      <span className="font-bold">{option.label}</span>
                      <span className="block text-slate-700">{option.tooltip}</span>
                    </span>
                  </label>
                ))}
              </div>
            </fieldset>
          ))}
          {state.defendGuard === 'missing_selection' && (
            <p role="alert" className="text-sm font-bold text-red-700">
              防御パーツを選んでください
            </p>
          )}
          <div className="flex flex-wrap gap-2">
            <button type="button" className={primaryButtonClass} onClick={actions.startVerify}>
              防御を検証
            </button>
            <button type="button" className={buttonClass} onClick={actions.goToAttack}>
              攻撃をもう一度見る
            </button>
          </div>
        </div>
      ) : (
        <div className="flex flex-col gap-3">
          {derived.currentStep && (
            <dl className="grid grid-cols-[auto_1fr] gap-x-3 gap-y-1 text-sm text-slate-800">
              <dt className="font-bold">ステップ</dt>
              <dd>
                {state.stepIndex + 1} / {derived.totalSteps}
              </dd>
              <dt className="font-bold">移動</dt>
              <dd>
                {nodeLabel(derived.currentStep.from)} → {nodeLabel(derived.currentStep.to)}（{derived.currentStep.asset}）
              </dd>
              <dt className="font-bold">結果</dt>
              <dd>{derived.stepOutcome ? OUTCOME_LABELS[derived.stepOutcome] : '—'}</dd>
            </dl>
          )}
          <p aria-live="polite" className="min-h-12 rounded-md bg-slate-100 p-3 text-sm text-slate-900">
            {derived.caption}
          </p>

          <div className="flex flex-wrap items-center gap-2">
            <button type="button" className={buttonClass} onClick={actions.prev} disabled={!derived.canGoPrev}>
              戻る
            </button>
            <button type="button" className={buttonClass} onClick={actions.togglePlay}>
              {state.isPlaying ? '一時停止' : '再生'}
            </button>
            <button type="button" className={buttonClass} onClick={actions.next} disabled={!derived.canGoNext}>
              進む
            </button>
            <button type="button" className={buttonClass} onClick={actions.reset}>
              リセット
            </button>
            <span className="ml-2 text-sm text-slate-700">速度</span>
            {PLAYBACK_SPEEDS.map((speed) => (
              <button
                key={speed}
                type="button"
                aria-pressed={state.speed === speed}
                className={state.speed === speed ? `${buttonClass} border-blue-700 font-bold text-blue-700` : buttonClass}
                onClick={() => actions.setSpeed(speed)}
              >
                {speed}x
              </button>
            ))}
          </div>

          {state.phase === 'attack' && derived.canGoToDefend && (
            <button type="button" className={`${primaryButtonClass} self-start`} onClick={actions.goToDefend}>
              防御を配置へ
            </button>
          )}

          {derived.verifyResult && (
            <div
              role="status"
              className={
                derived.verifyResult.outcome === 'protected'
                  ? 'rounded-md border-2 border-emerald-700 bg-emerald-50 p-3 text-sm text-slate-900'
                  : 'rounded-md border-2 border-red-700 bg-red-50 p-3 text-sm text-slate-900'
              }
            >
              <p className="font-bold">
                {derived.verifyResult.outcome === 'protected' ? '防御成功！シナリオクリア' : '防御失敗…侵入されました'}
              </p>
              {derived.verifyResult.selectedOptions.map((option) => (
                <p key={option.id} className="mt-1">
                  {option.label}：{option.feedback}
                </p>
              ))}
              {derived.verifyResult.outcome === 'breached' && (
                <button type="button" className={`${primaryButtonClass} mt-2`} onClick={actions.retry}>
                  再挑戦
                </button>
              )}
            </div>
          )}
        </div>
      )}
    </section>
  );
}
