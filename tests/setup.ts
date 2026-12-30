import '@testing-library/jest-dom/vitest';
import { cleanup } from '@testing-library/react';
import { MotionGlobalConfig } from 'motion/react';
import { afterEach } from 'vitest';

/**
 * Vitest テスト共通セットアップ
 *
 * 設計意図:
 * - 各テスト終了後に DOM ツリーと localStorage をクリーンアップし、
 *   テスト間の状態汚染によるフレーキーな失敗を構造的に防ぐ
 * - Motion のアニメーションは即座に終わらせる。テストは「動いた結果」（着いた後の状態・結果パネル）を確かめ、
 *   実時間の待ち時間に左右されないようにするため。アニメーションの経路そのものは stageGeometry のテストで確かめる
 */
MotionGlobalConfig.skipAnimations = true;

afterEach(() => {
  cleanup();
  if (typeof window !== 'undefined' && window.localStorage) {
    window.localStorage.clear();
  }
});
