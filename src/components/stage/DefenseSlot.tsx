import { motion } from 'motion/react';
import type { Phase } from '../../domain/scenarioPlayer.ts';
import type { DefenseOption, DefenseSlot as DefenseSlotData } from '../../schemas/scenario.ts';
import { DEFENSE_ICON_COMPONENTS } from '../icons/registry.ts';
import type { IconStatus } from '../icons/types.ts';
import type { StagePoint } from './stageGeometry.ts';

/**
 * 防御スロット（防御パーツを装着する場所）
 *
 * 設計意図:
 * - 防御配置フェーズでは光らせ、「ここに装着する」ことを示す（要件定義書 3.2 B）。光の点滅は、
 *   OS で「動きを減らす」が有効なら止める（motion-reduce）
 * - 未装着は破線、装着済みは実線の枠にする。色だけでなく線の種類でも状態が分かるようにするため（要件定義書 4.3）
 * - 押したときの動き：未装着なら下のパーツ選択へフォーカスを移し、装着済みならパーツの用語ポップアップを開く
 * - 正解・不正解で見た目を変えない（検証で結果が出るまで、答えのヒントを出さない：ADR-008）
 */

interface DefenseSlotProps {
  slot: DefenseSlotData;
  targetLabel: string;
  /** 装着した防御パーツ（未装着なら null） */
  option: DefenseOption | null;
  status: IconStatus;
  point: StagePoint;
  /** 一辺の長さ（ステージの幅に対する割合） */
  size: number;
  phase: Phase;
  isPopupOpen: boolean;
  popupId: string;
  onPick: () => void;
  onOpenTerm: (trigger: HTMLElement) => void;
}

export function DefenseSlot({
  slot,
  targetLabel,
  option,
  status,
  point,
  size,
  phase,
  isPopupOpen,
  popupId,
  onPick,
  onOpenTerm,
}: DefenseSlotProps) {
  const isPlacing = phase === 'defend';
  const Icon = option ? DEFENSE_ICON_COMPONENTS[option.icon] : null;
  const label = option
    ? `防御スロット（${targetLabel}の手前）：${option.label}を装着中。説明を見る`
    : `防御スロット（${targetLabel}の手前）：未装着。パーツを選ぶ`;

  return (
    <button
      type="button"
      className="absolute z-10 aspect-square -translate-x-1/2 -translate-y-1/2 rounded-2xl focus-visible:outline-3 focus-visible:outline-offset-4 focus-visible:outline-blue-700"
      style={{ left: `${point.x}%`, top: `${point.y}%`, width: `${size * 100}%` }}
      aria-label={label}
      aria-haspopup={option ? 'dialog' : undefined}
      aria-expanded={option ? isPopupOpen : undefined}
      aria-controls={option && isPopupOpen ? popupId : undefined}
      data-slot={slot.id}
      data-status={option ? status : 'empty'}
      onClick={(event) => (option ? onOpenTerm(event.currentTarget) : onPick())}
    >
      {isPlacing && (
        <span
          aria-hidden="true"
          className="absolute -inset-2 animate-pulse rounded-3xl bg-sky-200/80 motion-reduce:animate-none"
        />
      )}
      <span
        className={`relative flex size-full items-center justify-center rounded-2xl border-2 bg-white/90 ${
          option ? 'border-solid border-emerald-700' : 'border-dashed border-sky-700'
        }`}
      >
        {Icon ? (
          <motion.span
            key={option?.id}
            className="block size-full p-0.5"
            initial={{ scale: 0.6, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            transition={{ duration: 0.25 }}
          >
            <Icon status={status} className="size-full" />
          </motion.span>
        ) : (
          <span aria-hidden="true" className="text-2xl leading-none font-bold text-sky-700">
            ＋
          </span>
        )}
      </span>
      {isPlacing && (
        <span className="absolute top-full left-1/2 mt-2 -translate-x-1/2 rounded bg-white/90 px-1.5 text-xs font-bold whitespace-nowrap text-sky-800">
          防御スロット
        </span>
      )}
    </button>
  );
}
