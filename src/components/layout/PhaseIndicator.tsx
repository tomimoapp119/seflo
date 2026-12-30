import { PHASES, type Phase } from '../../domain/scenarioPlayer.ts';

/**
 * 学習フェーズの表示（1. 攻撃を見る → 2. 防御を配置 → 3. 防御を検証）
 *
 * 設計意図:
 * - 今のフェーズを aria-current="step" と塗りつぶしの色で示す（色だけに頼らず、太字・矢印の並びでも分かるようにする）
 * - 各フェーズはボタンにし、移れるフェーズだけ押せるようにする。押せるかどうかは再生ロジックのセレクター
 *   （canEnterPhase）が決め、ここでは判断しない（ADR-007）
 */

export const PHASE_LABELS: Record<Phase, string> = {
  attack: '1. 攻撃を見る',
  defend: '2. 防御を配置',
  verify: '3. 防御を検証',
};

interface PhaseIndicatorProps {
  current: Phase;
  availability: Readonly<Record<Phase, boolean>>;
  onSelect: (phase: Phase) => void;
}

/** スマホ幅でも3つが1行に収まる大きさにする（2行に折り返すとステージが下へ押し出されるため） */
const baseClass =
  'rounded-full border-2 px-2 py-0.5 text-xs whitespace-nowrap focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-blue-700 sm:px-3 sm:py-1 sm:text-sm';

function phaseClass(isCurrent: boolean, isAvailable: boolean): string {
  if (isCurrent) return `${baseClass} border-blue-700 bg-blue-700 font-bold text-white`;
  if (!isAvailable) return `${baseClass} cursor-not-allowed border-slate-200 bg-slate-50 text-slate-500`;
  return `${baseClass} border-slate-300 bg-white font-medium text-slate-800 hover:bg-slate-100`;
}

export function PhaseIndicator({ current, availability, onSelect }: PhaseIndicatorProps) {
  return (
    <nav aria-label="学習フェーズ">
      <ol className="flex flex-wrap items-center gap-1 sm:gap-1.5">
        {PHASES.map((phase, index) => (
          <li key={phase} className="flex items-center gap-1 sm:gap-1.5">
            {index > 0 && (
              <span aria-hidden="true" className="text-slate-500">
                →
              </span>
            )}
            <button
              type="button"
              className={phaseClass(current === phase, availability[phase])}
              aria-current={current === phase ? 'step' : undefined}
              disabled={!availability[phase]}
              onClick={() => onSelect(phase)}
            >
              {PHASE_LABELS[phase]}
            </button>
          </li>
        ))}
      </ol>
    </nav>
  );
}
