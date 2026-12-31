import { Component, type ReactNode } from 'react';
import { describeError, type ErrorSummary } from '../../utils/errorReporting.ts';
import { ErrorScreen } from './ErrorScreen.tsx';

/**
 * アプリ全体の ErrorBoundary（描画中の例外を受け止め、フォールバック画面を出す）
 *
 * 設計意図:
 * - 描画中に例外が起きても白い画面にせず、再読み込みの案内を出す（ADR-002・要件定義書 4.4）
 * - ログはここでは出さない。createRoot のエラー用オプション（errorReporting.ts の createRootErrorHandlers）が
 *   同じ例外を記録するため。ここでも出すと、1つの例外がコンソールに2回出てしまう
 * - ErrorBoundary は React の仕様上クラスでしか書けないため、この部品だけクラスにする
 * - 画面には、開発者へ知らせるときに添えてもらうエラーの種類（名前と、切り詰めたメッセージ）だけを出す
 */

interface AppErrorBoundaryState {
  error: ErrorSummary | null;
}

export class AppErrorBoundary extends Component<{ children: ReactNode }, AppErrorBoundaryState> {
  state: AppErrorBoundaryState = { error: null };

  static getDerivedStateFromError(error: unknown): AppErrorBoundaryState {
    return { error: describeError(error) };
  }

  render() {
    const { error } = this.state;
    if (!error) return this.props.children;
    return (
      <ErrorScreen
        title="問題が発生しました"
        message="画面の表示中にエラーが起きました。再読み込みすると、最初からやり直せます。"
        details={[`種類：${error.name}`, ...(error.message ? [`内容：${error.message}`] : [])]}
      />
    );
  }
}
