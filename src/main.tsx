import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './App.tsx';
import './index.css';

/**
 * アプリケーションエントリーポイント
 *
 * 設計意図:
 * - ルート要素が無い場合は原因が分かるメッセージで即座に失敗させる（静かに白画面にしない）
 * - ErrorBoundary とブラウザグローバル層（error / unhandledrejection）の捕捉は Step 4 で追加する。
 *   外部送信はせず、画面のフォールバック表示とコンソールログのみとする（ADR-002）
 */
const rootElement = document.getElementById('root');
if (!rootElement) {
  throw new Error('ルート要素 (#root) が見つかりません。index.html の構成を確認してください。');
}

createRoot(rootElement).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
