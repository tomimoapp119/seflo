import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './App.tsx';
import { AppErrorBoundary } from './components/errors/AppErrorBoundary.tsx';
import './index.css';
import { createRootErrorHandlers, installGlobalErrorHandlers } from './utils/errorReporting.ts';

/**
 * アプリケーションエントリーポイント
 *
 * 設計意図:
 * - ルート要素が無い場合は原因が分かるメッセージで即座に失敗させる（静かに白画面にしない）
 * - 例外の捕捉は3層（ADR-002・ADR-010）。外部送信はせず、画面のフォールバック表示とコンソールログのみとする
 *   1. 描画中の例外：AppErrorBoundary がフォールバック画面を出し、createRoot のエラー用オプションがログを出す
 *   2. window の error・unhandledrejection：ログだけを出す（画面は切り替えない）
 *   3. シナリオの読み込み処理：例外を投げず、検証エラーとしてエラー画面に出す（data/loadScenarios.ts）
 * - グローバルの捕捉は描画より先に登録し、最初の描画で起きた例外も取りこぼさないようにする
 */
installGlobalErrorHandlers();

const rootElement = document.getElementById('root');
if (!rootElement) {
  throw new Error('ルート要素 (#root) が見つかりません。index.html の構成を確認してください。');
}

createRoot(rootElement, createRootErrorHandlers()).render(
  <StrictMode>
    <AppErrorBoundary>
      <App />
    </AppErrorBoundary>
  </StrictMode>,
);
