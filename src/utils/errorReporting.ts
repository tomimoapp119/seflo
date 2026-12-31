import type { RootOptions } from 'react-dom/client';
import { logger, type LogContext } from './logger.ts';

/**
 * 想定外のエラーの捕捉と記録（外部送信なし）
 *
 * 設計意図:
 * - Sentry 等の監視サービスは使わず、ブラウザのコンソールへ構造化したログを出すだけにする（ADR-002）
 * - 捕捉する層は3つ。どの層で捕まえても、この reportError を通して同じ形のログにする
 *   1. 描画中の例外：ErrorBoundary（画面はフォールバックに切り替える）。ログは createRoot のエラー用オプションで出す。
 *      React 19 は捕まえた例外を既定でもコンソールへ出すため、オプションで置き換えて二重に出さないようにする
 *   2. ボタン操作などの中で起きた例外（window の error）：画面は切り替えない。一時的な失敗で学習中の画面を消さないため
 *   3. 処理されなかった Promise の失敗（window の unhandledrejection）：2 と同じ
 * - ログには「どこで・どの種類のエラーか」だけを出す。メッセージは長さを切り詰め（logger）、URL のクエリ・ハッシュや
 *   コンポーネント階層の詳細は削る。Error 以外の値（オブジェクト等）は中身を出さない（データが含まれうるため）
 */

/** ログに残すコンポーネント階層（componentStack）の行数。どの部品で起きたかが分かれば十分なため */
export const MAX_COMPONENT_STACK_LINES = 5;

export interface ErrorSummary {
  name: string;
  message: string;
}

/**
 * 捕まえた値を、ログと画面に出してよい最小限の情報にする
 * DOMException（容量超過・保存の禁止など）も Error と同じに扱う。環境によっては Error を継承していないため
 */
export function describeError(error: unknown): ErrorSummary {
  if (error instanceof Error || error instanceof DOMException) return { name: error.name, message: error.message };
  if (typeof error === 'string') return { name: 'string', message: error };
  return { name: error === null ? 'null' : typeof error, message: '' };
}

/** URL からクエリ（?以降）とハッシュ（#以降）を除く */
export function stripUrlQuery(url: string): string {
  return url.split(/[?#]/, 1)[0] ?? '';
}

/** コンポーネント階層の先頭の数行だけを、空白を詰めて返す */
export function summarizeComponentStack(componentStack: string | undefined): string[] {
  return (componentStack ?? '')
    .split('\n')
    .map((line) => line.trim())
    .filter((line) => line.length > 0)
    .slice(0, MAX_COMPONENT_STACK_LINES);
}

/** 想定外のエラーを記録する */
export function reportError(scope: string, error: unknown, context: LogContext = {}): void {
  const { name, message } = describeError(error);
  logger.error(scope, '想定外のエラーが発生しました', { ...context, name, message });
}

/** createRoot に渡すエラー用オプション（描画中の例外を reportError へまとめる） */
export function createRootErrorHandlers(): Pick<RootOptions, 'onCaughtError' | 'onUncaughtError' | 'onRecoverableError'> {
  return {
    // ErrorBoundary が捕まえた例外（画面はフォールバックへ切り替わっている）
    onCaughtError: (error, errorInfo) =>
      reportError('ErrorBoundary', error, { componentStack: summarizeComponentStack(errorInfo.componentStack) }),
    // ErrorBoundary の外で起きた例外（フォールバック画面そのものの失敗など）
    onUncaughtError: (error, errorInfo) =>
      reportError('UncaughtRenderError', error, { componentStack: summarizeComponentStack(errorInfo.componentStack) }),
    // React が自動で描き直して回復した例外。利用者への影響はないため警告にとどめる
    onRecoverableError: (error, errorInfo) => {
      const { name, message } = describeError(error);
      logger.warn('RecoverableError', '描画中のエラーから自動で回復しました', {
        name,
        message,
        componentStack: summarizeComponentStack(errorInfo.componentStack),
      });
    },
  };
}

/**
 * window の error・unhandledrejection を記録する
 * @returns 登録を解除する関数（テストで後片付けに使う）
 */
export function installGlobalErrorHandlers(target: Window = window): () => void {
  const handleError = (event: ErrorEvent) => {
    reportError('GlobalError', event.error ?? event.message, {
      source: event.filename ? stripUrlQuery(event.filename) : undefined,
      line: event.lineno,
      column: event.colno,
    });
  };
  const handleRejection = (event: PromiseRejectionEvent) => {
    reportError('UnhandledRejection', event.reason);
  };

  target.addEventListener('error', handleError);
  target.addEventListener('unhandledrejection', handleRejection);
  return () => {
    target.removeEventListener('error', handleError);
    target.removeEventListener('unhandledrejection', handleRejection);
  };
}
