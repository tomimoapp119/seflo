import { useEffect, useRef } from 'react';
import type { Scenario } from '../../schemas/scenario.ts';
import { DEFENSE_ICON_COMPONENTS } from '../icons/registry.ts';
import { focusIfFocusLost } from '../ui/focus.ts';
import { buttonClass, primaryButtonClass } from '../ui/styles.ts';

/**
 * 防御パーツの選択（防御配置フェーズで、コントロールバーの代わりに出す）
 *
 * 設計意図:
 * - スロットごとにラジオボタンの組を作る。キーボード（矢印キー）と読み上げで、選択肢と選んだ状態が分かるようにする
 * - 選択肢にはアイコン・名前・中立な説明（tooltip）を出す。tooltip は答えのヒントを含まない（要件定義書 3.5）
 * - 未選択のまま「防御を検証」を押したら、検証へ進まずインラインガイドを出す（判定は再生ロジックが行う）
 * - ステージの防御スロットを押したときに、このスロットの選択肢へフォーカスを移せるよう id を付ける
 */

/** ステージのスロットから選択肢へフォーカスを移すための id */
export const defenseOptionsId = (slotId: string) => `defense-options-${slotId}`;

interface DefensePickerProps {
  scenario: Scenario;
  selections: Readonly<Record<string, string>>;
  showGuard: boolean;
  onSelect: (slotId: string, defenseId: string) => void;
  onStartVerify: () => void;
  onBackToAttack: () => void;
}

export function DefensePicker({ scenario, selections, showGuard, onSelect, onStartVerify, onBackToAttack }: DefensePickerProps) {
  const headingRef = useRef<HTMLHeadingElement>(null);
  const nodeLabel = (id: string) => scenario.nodes.find((node) => node.id === id)?.label ?? id;

  useEffect(() => {
    focusIfFocusLost(headingRef.current, { preventScroll: true });
  }, []);

  return (
    <section
      aria-labelledby="defense-picker-heading"
      className="flex flex-col gap-4 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm"
    >
      <div>
        <h2 id="defense-picker-heading" ref={headingRef} tabIndex={-1} className="text-lg font-bold text-slate-900 focus:outline-none">
          防御パーツを選んで、スロットに装着しましょう
        </h2>
        <p className="mt-1 text-sm text-slate-700">
          光っている「防御スロット」に入れるパーツを選び、「防御を検証」で同じ攻撃を試します。
        </p>
      </div>

      {scenario.defenseSlots.map((slot) => (
        <fieldset key={slot.id} id={defenseOptionsId(slot.id)} className="flex flex-col gap-2">
          <legend className="mb-2 text-sm font-bold text-slate-900">防御スロット（{nodeLabel(slot.targetNode)}の手前）</legend>
          <div className="grid gap-2 sm:grid-cols-2">
            {scenario.defenseOptions.map((option) => {
              const Icon = DEFENSE_ICON_COMPONENTS[option.icon];
              return (
                <label
                  key={option.id}
                  className="flex cursor-pointer items-start gap-3 rounded-xl border-2 border-slate-300 bg-white p-3 hover:border-slate-500 has-checked:border-blue-700 has-checked:bg-blue-50 has-focus-visible:outline-3 has-focus-visible:outline-offset-2 has-focus-visible:outline-blue-700"
                >
                  <input
                    type="radio"
                    name={`slot-${slot.id}`}
                    value={option.id}
                    checked={selections[slot.id] === option.id}
                    onChange={() => onSelect(slot.id, option.id)}
                    className="mt-1 size-4 shrink-0 accent-blue-700 focus:outline-none"
                  />
                  <Icon className="size-12 shrink-0" />
                  <span>
                    <span className="block font-bold text-slate-900">{option.label}</span>
                    <span className="block text-sm text-slate-700">{option.tooltip}</span>
                  </span>
                </label>
              );
            })}
          </div>
        </fieldset>
      ))}

      {showGuard && (
        <p role="alert" className="rounded-lg border-2 border-red-700 bg-red-50 px-3 py-2 text-sm font-bold text-red-800">
          防御パーツを選んでください
        </p>
      )}

      <div className="flex flex-wrap gap-2">
        <button type="button" className={primaryButtonClass} onClick={onStartVerify}>
          防御を検証
        </button>
        <button type="button" className={buttonClass} onClick={onBackToAttack}>
          攻撃をもう一度見る
        </button>
      </div>
    </section>
  );
}
