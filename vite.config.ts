import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vitest/config';

/**
 * Vite 8 + Tailwind CSS v4 + Vitest 5 統合設定
 *
 * 設計意図:
 * - アプリ本体とテストランナーでバンドラ設定を一元管理し、構成の二重化（DRY違反）を防ぐ
 * - 本番ビルド時は `sourcemap: false` を明示し、静的ホスティング先へソースマップ (.map) が
 *   公開配信されるリスクを構造的に排除する（CI でも dist/ に .map が無いことを検査する）
 */
export default defineConfig({
  plugins: [react(), tailwindcss()],
  build: {
    sourcemap: false,
  },
  test: {
    environment: 'jsdom',
    setupFiles: ['./tests/setup.ts'],
    include: ['tests/**/*.test.{ts,tsx}'],
    clearMocks: true,
    // 設計意図: テスト内で console 等を差し替えても、次のテストへ持ち越さない
    restoreMocks: true,
  },
});
