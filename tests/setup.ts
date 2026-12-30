import '@testing-library/jest-dom/vitest';
import { cleanup } from '@testing-library/react';
import { afterEach } from 'vitest';

/**
 * Vitest テスト共通セットアップ
 *
 * 設計意図:
 * - 各テスト終了後に DOM ツリーと localStorage をクリーンアップし、
 *   テスト間の状態汚染によるフレーキーな失敗を構造的に防ぐ
 */
afterEach(() => {
  cleanup();
  if (typeof window !== 'undefined' && window.localStorage) {
    window.localStorage.clear();
  }
});
