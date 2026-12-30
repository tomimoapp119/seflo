import { PLAYBACK_SPEEDS, type PlaybackSpeed } from '../../domain/scenarioPlayer.ts';
import { buttonClass, pressedButtonClass, primaryButtonClass } from '../ui/styles.ts';

/**
 * コントロール＆解説バー（画面の下部）
 *
 * 設計意図:
 * - 再生/一時停止・戻る/進む・リセット・速度切替・解説文を1か所にまとめる（要件定義書 3.2 C）
 * - 画面の下に固定（sticky）し、スマホの縦並びでステージが長くなっても操作と解説が常に見えるようにする
 * - 解説文は aria-live で読み上げ、ステップが進むたびに何が起きたかを伝える
 * - ボタンの活性は再生ロジックのセレクターの結果をそのまま使う（ADR-007）
 */

interface ControlBarProps {
  caption: string;
  stepNumber: number;
  totalSteps: number;
  isPlaying: boolean;
  speed: PlaybackSpeed;
  canGoPrev: boolean;
  canGoNext: boolean;
  /** 「防御を配置へ」を出すか（攻撃フェーズを最後まで見た後） */
  showGoToDefend: boolean;
  /** まだ再生していない（「再生」を目立たせる） */
  isIdle: boolean;
  onPrev: () => void;
  onTogglePlay: () => void;
  onNext: () => void;
  onReset: () => void;
  onSpeedChange: (speed: PlaybackSpeed) => void;
  onGoToDefend: () => void;
}

/** 要件定義書 3.2 C の表記（0.5x / 1.0x / 1.5x）に合わせる */
const formatSpeed = (speed: PlaybackSpeed) => `${speed.toFixed(1)}x`;

export function ControlBar({
  caption,
  stepNumber,
  totalSteps,
  isPlaying,
  speed,
  canGoPrev,
  canGoNext,
  showGoToDefend,
  isIdle,
  onPrev,
  onTogglePlay,
  onNext,
  onReset,
  onSpeedChange,
  onGoToDefend,
}: ControlBarProps) {
  return (
    <section
      aria-label="再生コントロールと解説"
      className="sticky bottom-0 z-40 border-t border-slate-200 bg-white/95 shadow-[0_-4px_12px_rgba(15,23,42,0.06)] backdrop-blur"
    >
      <div className="mx-auto flex max-w-5xl flex-col gap-2 px-4 py-2 md:py-3">
        <div className="flex items-start gap-2 md:gap-3">
          <span className="mt-0.5 shrink-0 rounded-full bg-slate-100 px-2 py-0.5 text-xs font-bold text-slate-700 md:px-2.5 md:py-1">
            ステップ {stepNumber} / {totalSteps}
          </span>
          {/* 解説文は最大60文字。スマホでは3行まで収まる高さを最初から取り、ステップごとにバーの高さが揺れないようにする */}
          <p aria-live="polite" className="min-h-[4.125em] text-sm leading-snug font-medium text-slate-900 md:min-h-12 md:text-lg">
            {caption}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-1.5 md:gap-2">
          <button type="button" className={buttonClass} onClick={onPrev} disabled={!canGoPrev}>
            戻る
          </button>
          <button type="button" className={isIdle ? primaryButtonClass : buttonClass} onClick={onTogglePlay}>
            {isPlaying ? '一時停止' : '再生'}
          </button>
          <button type="button" className={buttonClass} onClick={onNext} disabled={!canGoNext}>
            進む
          </button>
          <button type="button" className={buttonClass} onClick={onReset}>
            リセット
          </button>

          <div role="group" aria-label="再生速度" className="flex items-center gap-1 sm:ml-2">
            <span aria-hidden="true" className="mr-1 text-sm text-slate-700">
              速度
            </span>
            {PLAYBACK_SPEEDS.map((option) => (
              <button
                key={option}
                type="button"
                aria-pressed={speed === option}
                className={speed === option ? pressedButtonClass : buttonClass}
                onClick={() => onSpeedChange(option)}
              >
                {formatSpeed(option)}
              </button>
            ))}
          </div>

          {showGoToDefend && (
            <button type="button" className={`${primaryButtonClass} sm:ml-auto`} onClick={onGoToDefend}>
              防御を配置へ
            </button>
          )}
        </div>

        <p className="hidden text-xs text-slate-600 md:block">
          キーボード：Space で再生／一時停止、← → で1ステップ移動
        </p>
      </div>
    </section>
  );
}
