import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { App } from '../../src/App.tsx';

/**
 * 土台（Step 0）の疎通テスト
 *
 * 設計意図:
 * - React / jsdom / Testing Library / jest-dom の組み合わせが動くことを最小限で確認する
 * - Step 1 以降で学習画面に置き換えた際は、このテストも実際の画面の検証へ更新する
 */
describe('App（土台）', () => {
  it('アプリ名とサブタイトルを表示する', () => {
    render(<App />);
    expect(screen.getByRole('heading', { level: 1, name: 'Seflo' })).toBeInTheDocument();
    expect(screen.getByText('動きでわかるサイバーセキュリティ入門')).toBeInTheDocument();
  });
});
