import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { App } from '../../src/App.tsx';

/**
 * 動作確認画面（Step 1）のテスト
 *
 * 設計意図:
 * - ロジックが画面から一通り操作できること（3フェーズ・ガード・正解/誤答・再挑戦）を、
 *   タイマーに頼らず「進む」ボタンの手動操作で確かめる
 * - Step 3 で本番の画面に置き換えた際は、このテストも本番の画面の検証へ更新する
 */

const click = (name: string) => fireEvent.click(screen.getByRole('button', { name }));

/** 攻撃フェーズを最後まで見て、防御配置フェーズへ進む */
function watchAttackAndGoToDefend() {
  click('進む');
  click('進む');
  click('防御を配置へ');
}

describe('App（Step 1 動作確認画面）', () => {
  it('アプリ名と同梱シナリオを表示する', () => {
    render(<App />);
    expect(screen.getByRole('heading', { level: 1, name: 'Seflo' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { level: 2, name: 'フィッシング詐欺と多要素認証（MFA）' })).toBeInTheDocument();
    expect(screen.getByText('公式を装った偽メールが社員に届きます。')).toBeInTheDocument();
  });

  it('先頭ステップでは「戻る」が押せない', () => {
    render(<App />);
    expect(screen.getByRole('button', { name: '戻る' })).toBeDisabled();
    expect(screen.getByRole('button', { name: '進む' })).toBeEnabled();
  });

  it('攻撃を最後まで見るまで「防御を配置へ」は出ない', () => {
    render(<App />);
    expect(screen.queryByRole('button', { name: '防御を配置へ' })).not.toBeInTheDocument();
    click('進む');
    click('進む');
    expect(screen.getByRole('button', { name: '防御を配置へ' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: '進む' })).toBeDisabled();
  });

  it('未選択で検証しようとするとガードを出す', () => {
    render(<App />);
    watchAttackAndGoToDefend();
    click('防御を検証');
    expect(screen.getByRole('alert')).toHaveTextContent('防御パーツを選んでください');
  });

  it('MFA を選ぶと攻撃がブロックされ、クリアになる', () => {
    render(<App />);
    watchAttackAndGoToDefend();
    fireEvent.click(screen.getByRole('radio', { name: /多要素認証（MFA）/ }));
    click('防御を検証');
    click('進む');
    click('進む');
    expect(screen.getByText('パスワードは合致しても、手元のスマホ承認（MFA）がなくブロック！')).toBeInTheDocument();
    expect(screen.getByRole('status')).toHaveTextContent('防御成功！シナリオクリア');
  });

  it('定期的なパスワード変更を選ぶと侵入され、再挑戦で防御配置へ戻る', () => {
    render(<App />);
    watchAttackAndGoToDefend();
    fireEvent.click(screen.getByRole('radio', { name: /定期的なパスワード変更/ }));
    click('防御を検証');
    click('進む');
    click('進む');
    expect(screen.getByRole('status')).toHaveTextContent('防御失敗…侵入されました');
    click('再挑戦');
    expect(screen.getByRole('button', { name: '防御を検証' })).toBeInTheDocument();
    expect(screen.getByRole('radio', { name: /多要素認証（MFA）/ })).not.toBeChecked();
  });

  it('シナリオを1件も読み込めなければ案内を出す', () => {
    render(<App loadResult={{ scenarios: [], errors: [] }} />);
    expect(screen.getByRole('alert')).toHaveTextContent('シナリオを読み込めませんでした');
  });
});
