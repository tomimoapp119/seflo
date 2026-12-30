import { motion } from 'motion/react';
import { useEffect, useRef, type CSSProperties } from 'react';
import type { PopupPlacement } from './stageGeometry.ts';

/**
 * 用語ポップアップ（吹き出し）
 *
 * 設計意図:
 * - ノードや防御パーツの初心者向けのひとこと解説（tooltip）を出す（要件定義書 3.2 B）
 * - 開いたら「閉じる」へフォーカスを移し、Esc または「閉じる」で閉じたら開く前の要素へフォーカスを戻す（要件定義書 4.3 改訂）。
 *   外側を押して閉じた場合は、押した先へフォーカスが移るので戻さない
 * - ネイティブの <dialog> は使わない。テスト環境（jsdom）が showModal に対応しておらず、ステージ上の位置に
 *   吹き出しとして出したいため。読み上げ用に role="dialog" と名前・説明を付ける
 * - 本文はシナリオ JSON 由来のため、React の標準エスケープでプレーンテキストとして描画する（dangerouslySetInnerHTML 禁止）
 */

interface TermPopupProps {
  id: string;
  title: string;
  body: string;
  placement: PopupPlacement;
  /** 開いたボタン。外側クリックの判定から除き、同じボタンで開閉できるようにする */
  trigger: HTMLElement | null;
  onClose: (options: { restoreFocus: boolean }) => void;
}

export function TermPopup({ id, title, body, placement, trigger, onClose }: TermPopupProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const closeButtonRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    closeButtonRef.current?.focus();
  }, []);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return;
      event.preventDefault();
      onClose({ restoreFocus: true });
    };
    const onPointerDown = (event: PointerEvent) => {
      const target = event.target;
      if (!(target instanceof Node)) return;
      if (containerRef.current?.contains(target) || trigger?.contains(target)) return;
      onClose({ restoreFocus: false });
    };
    document.addEventListener('keydown', onKeyDown);
    document.addEventListener('pointerdown', onPointerDown);
    return () => {
      document.removeEventListener('keydown', onKeyDown);
      document.removeEventListener('pointerdown', onPointerDown);
    };
  }, [onClose, trigger]);

  const style: CSSProperties =
    placement.side === 'below'
      ? { left: `${placement.x}%`, top: `calc(${placement.edgeY}% + 1.75rem)` }
      : { left: `${placement.x}%`, bottom: `calc(${100 - placement.edgeY}% + 0.5rem)` };

  return (
    <motion.div
      ref={containerRef}
      id={id}
      role="dialog"
      aria-labelledby={`${id}-title`}
      aria-describedby={`${id}-body`}
      className="absolute z-30 w-64 max-w-[calc(100vw-2rem)] -translate-x-1/2 rounded-xl border-2 border-blue-700 bg-white p-3 text-left shadow-lg"
      style={style}
      initial={{ opacity: 0, y: placement.side === 'below' ? -4 : 4 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.15 }}
      data-side={placement.side}
    >
      <p id={`${id}-title`} className="font-bold text-slate-900">
        {title}
      </p>
      <p id={`${id}-body`} className="mt-1 text-sm leading-relaxed text-slate-800">
        {body}
      </p>
      <button
        ref={closeButtonRef}
        type="button"
        className="mt-2 rounded-md border border-slate-300 bg-white px-3 py-1 text-sm font-medium text-slate-800 hover:bg-slate-100 focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-blue-700"
        onClick={() => onClose({ restoreFocus: true })}
      >
        閉じる
      </button>
    </motion.div>
  );
}
