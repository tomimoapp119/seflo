import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { App } from '../../src/App.tsx';
import { REDUCED_MOTION_QUERY, WIDE_SCREEN_QUERY } from '../../src/hooks/useMediaQuery.ts';
import type { ScenarioLoadResult } from '../../src/data/loadScenarios.ts';
import { createPhishingInputWith, toScenario, type ScenarioDraft } from '../fixtures/scenarioFixtures.ts';
import { mockMediaQueries } from '../helpers/mediaQuery.ts';

/**
 * メイン学習画面のテスト（要件定義書 6 の受け入れ基準のうち、画面で確かめられるもの）
 *
 * 観点: ヘッダーとフェーズ表示 / 3フェーズの通し操作（正解でブロック・誤答ですり抜けと再挑戦）/ 未配置ガード /
 *       イラストの状態がアセットの到着で切り替わること / 用語ポップアップ（Esc・フォーカスの戻り・プレーンテキスト）/
 *       キー操作（Space・左右・ボタン上では無視）/ 横並び・縦並び / 動きを減らす設定 / 読み込み失敗
 *
 * 設計意図:
 * - タイマーに頼らず、「進む」ボタンの手動操作で状態を進める（自動再生のタイマーはフックのテストで確かめる）
 * - Motion のアニメーションはテスト共通設定（tests/setup.ts）で即座に終わるため、到着後の状態は waitFor で待つ
 */

const click = (name: string | RegExp) => fireEvent.click(screen.getByRole('button', { name }));
const nodeButton = (label: string) => screen.getByRole('button', { name: label });
const slotButton = () => screen.getByRole('button', { name: /^防御スロット/ });
const stage = () => screen.getByRole('region', { name: /ステージ/ });
const caption = () => within(screen.getByRole('region', { name: '再生コントロールと解説' })).getByText(/./, { selector: 'p[aria-live]' });

function renderWith(mutate: (draft: ScenarioDraft) => void) {
  const loadResult: ScenarioLoadResult = { scenarios: [toScenario(createPhishingInputWith(mutate))], errors: [] };
  return render(<App loadResult={loadResult} />);
}

/** 攻撃フェーズを最後まで見て、防御配置フェーズへ進む */
function watchAttackAndGoToDefend() {
  click('進む');
  click('進む');
  click('防御を配置へ');
}

/** 指定の防御パーツを装着して検証し、最後のステップまで進める */
function verifyWith(defense: RegExp) {
  watchAttackAndGoToDefend();
  fireEvent.click(screen.getByRole('radio', { name: defense }));
  click('防御を検証');
  click('進む');
  click('進む');
}

afterEach(() => {
  window.location.hash = '';
});

describe('ヘッダーとフェーズ表示', () => {
  it('ロゴ・アプリ名・サブタイトル・シナリオ名を表示する', () => {
    render(<App />);
    expect(screen.getByRole('heading', { level: 1, name: 'Seflo' })).toBeInTheDocument();
    expect(screen.getByText('動きでわかるサイバーセキュリティ入門')).toBeInTheDocument();
    expect(screen.getByRole('heading', { level: 2, name: 'フィッシング詐欺と多要素認証（MFA）' })).toBeInTheDocument();
  });

  it('今のフェーズを示し、移れないフェーズは押せない', () => {
    render(<App />);
    const nav = screen.getByRole('navigation', { name: '学習フェーズ' });
    expect(within(nav).getByRole('button', { name: '1. 攻撃を見る' })).toHaveAttribute('aria-current', 'step');
    expect(within(nav).getByRole('button', { name: '2. 防御を配置' })).toBeDisabled();
    expect(within(nav).getByRole('button', { name: '3. 防御を検証' })).toBeDisabled();
  });

  it('攻撃を最後まで見ると「2. 防御を配置」から防御配置へ進める', () => {
    render(<App />);
    click('進む');
    click('進む');
    click('2. 防御を配置');
    expect(screen.getByRole('button', { name: '2. 防御を配置' })).toHaveAttribute('aria-current', 'step');
    expect(screen.getByRole('heading', { name: '防御パーツを選んで、スロットに装着しましょう' })).toBeInTheDocument();
  });
});

describe('攻撃フェーズ', () => {
  it('再生前は案内文を出し、アセットは出発点で待つ', () => {
    render(<App />);
    expect(caption()).toHaveTextContent('「再生」を押すと、攻撃の流れが始まります。');
    expect(stage().querySelector('[data-asset="fake_mail"]')).toHaveAttribute('data-motion', 'idle');
    expect(nodeButton('攻撃者')).toHaveAttribute('data-status', 'normal');
  });

  it('再生すると偽メールが移動し、届いたら社員のPCが被害の状態になる', async () => {
    render(<App />);
    click('再生');
    expect(screen.getByRole('button', { name: '一時停止' })).toBeInTheDocument();
    expect(caption()).toHaveTextContent('公式を装った偽メールが社員に届きます。');
    expect(stage().querySelector('[data-asset="fake_mail"]')).toHaveAttribute('data-motion', 'move');
    expect(nodeButton('攻撃者')).toHaveAttribute('data-status', 'danger');
    await waitFor(() => expect(nodeButton('社員のPC')).toHaveAttribute('data-status', 'danger'));
  });

  it('先頭では「戻る」が押せず、最終ステップでは「進む」が押せない', () => {
    render(<App />);
    expect(screen.getByRole('button', { name: '戻る' })).toBeDisabled();
    click('進む');
    click('進む');
    expect(screen.getByRole('button', { name: '進む' })).toBeDisabled();
    expect(screen.getByRole('button', { name: '戻る' })).toBeEnabled();
  });

  it('攻撃を最後まで見ると、サーバーが被害を受け「防御を配置へ」が出る', async () => {
    render(<App />);
    expect(screen.queryByRole('button', { name: '防御を配置へ' })).not.toBeInTheDocument();
    click('進む');
    click('進む');
    expect(caption()).toHaveTextContent('盗んだパスワードだけで社内サーバーに侵入成功！情報が流出します。');
    expect(screen.getByText('ステップ 3 / 3')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: '防御を配置へ' })).toBeInTheDocument();
    await waitFor(() => expect(nodeButton('社内サーバー')).toHaveAttribute('data-status', 'danger'));
  });

  it('攻撃フェーズでは防御スロットを出さない', () => {
    render(<App />);
    expect(screen.queryByRole('button', { name: /^防御スロット/ })).not.toBeInTheDocument();
  });

  it('速度を切り替えられる', () => {
    render(<App />);
    expect(screen.getByRole('button', { name: '1.0x' })).toHaveAttribute('aria-pressed', 'true');
    click('1.5x');
    expect(screen.getByRole('button', { name: '1.5x' })).toHaveAttribute('aria-pressed', 'true');
    expect(screen.getByRole('button', { name: '1.0x' })).toHaveAttribute('aria-pressed', 'false');
  });
});

describe('防御配置フェーズ', () => {
  it('光る防御スロットが未装着で出て、通信の目安の線を描く', () => {
    render(<App />);
    watchAttackAndGoToDefend();
    expect(slotButton()).toHaveAccessibleName('防御スロット（社内サーバーの手前）：未装着。パーツを選ぶ');
    expect(slotButton()).toHaveAttribute('data-status', 'empty');
    expect(stage().querySelector('[data-guide="auth_gate"]')).not.toBeNull();
    expect(stage().querySelector('[data-asset]')).toBeNull();
  });

  it('未選択のまま検証しようとするとガードを出し、防御配置に留まる', () => {
    render(<App />);
    watchAttackAndGoToDefend();
    click('防御を検証');
    expect(screen.getByRole('alert')).toHaveTextContent('防御パーツを選んでください');
    expect(screen.getByRole('button', { name: '2. 防御を配置' })).toHaveAttribute('aria-current', 'step');
  });

  it('空きスロットを押すと、パーツの選択肢へフォーカスが移る', () => {
    render(<App />);
    watchAttackAndGoToDefend();
    fireEvent.click(slotButton());
    expect(screen.getByRole('radio', { name: /多要素認証（MFA）/ })).toHaveFocus();
  });

  it('パーツを選ぶとスロットに装着される（正解・不正解で見た目は変えない）', () => {
    render(<App />);
    watchAttackAndGoToDefend();
    fireEvent.click(screen.getByRole('radio', { name: /定期的なパスワード変更/ }));
    expect(slotButton()).toHaveAccessibleName(
      '防御スロット（社内サーバーの手前）：定期的なパスワード変更を装着中。説明を見る',
    );
    expect(slotButton()).toHaveAttribute('data-status', 'normal');
    fireEvent.click(screen.getByRole('radio', { name: /多要素認証（MFA）/ }));
    expect(slotButton()).toHaveAttribute('data-status', 'normal');
  });

  it('防御配置へ移ると、見出しへフォーカスが移る（押したボタンが消えるため）', () => {
    render(<App />);
    click('進む');
    click('進む');
    const goToDefend = screen.getByRole('button', { name: '防御を配置へ' });
    goToDefend.focus();
    fireEvent.click(goToDefend);
    expect(screen.getByRole('heading', { name: '防御パーツを選んで、スロットに装着しましょう' })).toHaveFocus();
  });
});

describe('検証：正解（MFA）', () => {
  it('鍵が弾き返され、着いた後に成功の結果と「なぜ防げたか」を出す', async () => {
    render(<App />);
    verifyWith(/多要素認証（MFA）/);
    expect(caption()).toHaveTextContent('パスワードは合致しても、手元のスマホ承認（MFA）がなくブロック！');
    expect(stage().querySelector('[data-trail]')).toHaveAttribute('data-trail', 'blocked');

    const result = await screen.findByRole('status');
    expect(result).toHaveTextContent('防御成功！シナリオクリア');
    expect(result).toHaveTextContent('なぜ防げたのか');
    expect(result).toHaveTextContent('攻撃者は社員のスマホを持っていないため承認できません');
    expect(nodeButton('社内サーバー')).toHaveAttribute('data-status', 'protected');
    expect(nodeButton('攻撃者')).toHaveAttribute('data-status', 'protected');
    expect(slotButton()).toHaveAttribute('data-status', 'protected');
    // パスワードを盗まれた事実は残る
    expect(nodeButton('社員のPC')).toHaveAttribute('data-status', 'danger');
  });

  it('「攻撃からもう一度見る」で攻撃フェーズの先頭へ戻る', async () => {
    render(<App />);
    verifyWith(/多要素認証（MFA）/);
    fireEvent.click(await screen.findByRole('button', { name: '攻撃からもう一度見る' }));
    expect(screen.getByRole('button', { name: '1. 攻撃を見る' })).toHaveAttribute('aria-current', 'step');
    expect(screen.getByText('ステップ 1 / 3')).toBeInTheDocument();
  });
});

describe('検証：誤答（定期的なパスワード変更）', () => {
  it('防御をすり抜けて侵入され、失敗の結果と「なぜ防げなかったか」を出す', async () => {
    render(<App />);
    verifyWith(/定期的なパスワード変更/);
    expect(caption()).toHaveTextContent('定期変更していても、今盗まれたパスワードはそのまま使われてしまいます！');

    const result = await screen.findByRole('status');
    expect(result).toHaveTextContent('防御失敗…侵入されました');
    expect(result).toHaveTextContent('なぜ防げなかったのか');
    expect(result).toHaveTextContent('定期変更だけでは防げません');
    expect(nodeButton('社内サーバー')).toHaveAttribute('data-status', 'danger');
    expect(slotButton()).toHaveAttribute('data-status', 'danger');
  });

  it('再挑戦すると防御配置へ戻り、選択が解除される', async () => {
    render(<App />);
    verifyWith(/定期的なパスワード変更/);
    fireEvent.click(await screen.findByRole('button', { name: '再挑戦' }));
    expect(screen.getByRole('button', { name: '防御を検証' })).toBeInTheDocument();
    expect(screen.getByRole('radio', { name: /多要素認証（MFA）/ })).not.toBeChecked();
    expect(screen.getByRole('radio', { name: /定期的なパスワード変更/ })).not.toBeChecked();
    expect(screen.queryByRole('status')).not.toBeInTheDocument();
  });

  it('結果はアセットが着くまで出さない（演出を隠さない）', () => {
    render(<App />);
    verifyWith(/定期的なパスワード変更/);
    // 同じ描画の中ではまだアニメーションの完了が届いていない
    expect(screen.queryByRole('status')).not.toBeInTheDocument();
  });
});

describe('用語ポップアップ', () => {
  it('ノードを押すと解説を出し、「閉じる」へフォーカスを移す', () => {
    render(<App />);
    fireEvent.click(nodeButton('攻撃者'));
    const dialog = screen.getByRole('dialog', { name: '攻撃者' });
    expect(dialog).toHaveAccessibleDescription('偽のメールやサイトを使って社内情報を狙う悪意ある第三者。');
    expect(within(dialog).getByRole('button', { name: '閉じる' })).toHaveFocus();
    expect(nodeButton('攻撃者')).toHaveAttribute('aria-expanded', 'true');
  });

  it('Esc で閉じ、開いたノードへフォーカスを戻す', () => {
    render(<App />);
    fireEvent.click(nodeButton('社員のPC'));
    fireEvent.keyDown(document.activeElement ?? document.body, { key: 'Escape' });
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(nodeButton('社員のPC')).toHaveFocus();
  });

  it('「閉じる」で閉じ、開いたノードへフォーカスを戻す', () => {
    render(<App />);
    fireEvent.click(nodeButton('社内サーバー'));
    click('閉じる');
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(nodeButton('社内サーバー')).toHaveFocus();
  });

  it('同じノードをもう一度押すと閉じ、外側を押しても閉じる', () => {
    render(<App />);
    fireEvent.click(nodeButton('攻撃者'));
    fireEvent.pointerDown(nodeButton('攻撃者'));
    fireEvent.click(nodeButton('攻撃者'));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();

    fireEvent.click(nodeButton('攻撃者'));
    fireEvent.pointerDown(document.body);
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('装着した防御パーツを押すと、パーツの解説を出す', () => {
    render(<App />);
    watchAttackAndGoToDefend();
    fireEvent.click(screen.getByRole('radio', { name: /多要素認証（MFA）/ }));
    fireEvent.click(slotButton());
    expect(screen.getByRole('dialog', { name: '多要素認証（MFA）' })).toHaveAccessibleDescription(
      'パスワードに加えて、スマホアプリ等での承認を必要とする仕組み。',
    );
  });

  it('シナリオの文字列は HTML として解釈せず、そのまま表示する', () => {
    renderWith((draft) => {
      draft.nodes[0].tooltip = '<img src=x onerror="alert(1)">太字<b>注意</b>';
    });
    fireEvent.click(nodeButton('攻撃者'));
    const dialog = screen.getByRole('dialog', { name: '攻撃者' });
    expect(dialog).toHaveTextContent('<img src=x onerror="alert(1)">太字<b>注意</b>');
    expect(dialog.querySelector('img, b')).toBeNull();
  });
});

describe('キー操作', () => {
  it('Space で再生と一時停止を切り替える', () => {
    render(<App />);
    fireEvent.keyDown(document.body, { key: ' ' });
    expect(screen.getByRole('button', { name: '一時停止' })).toBeInTheDocument();
    fireEvent.keyDown(document.body, { key: ' ' });
    expect(screen.getByRole('button', { name: '再生' })).toBeInTheDocument();
  });

  it('左右の矢印キーで1ステップずつ移動する', () => {
    render(<App />);
    fireEvent.keyDown(document.body, { key: 'ArrowRight' });
    expect(screen.getByText('ステップ 2 / 3')).toBeInTheDocument();
    fireEvent.keyDown(document.body, { key: 'ArrowLeft' });
    expect(screen.getByText('ステップ 1 / 3')).toBeInTheDocument();
  });

  it('ボタンにフォーカスがあるときは画面全体のキー操作を無視する（二重動作の防止）', () => {
    render(<App />);
    const resetButton = screen.getByRole('button', { name: 'リセット' });
    resetButton.focus();
    fireEvent.keyDown(resetButton, { key: 'ArrowRight' });
    fireEvent.keyDown(resetButton, { key: ' ' });
    expect(screen.getByText('ステップ 1 / 3')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: '再生' })).toBeInTheDocument();
  });

  it('防御配置フェーズでは Space を横取りしない（ページのスクロールを妨げない）', () => {
    render(<App />);
    watchAttackAndGoToDefend();
    const event = new KeyboardEvent('keydown', { key: ' ', bubbles: true, cancelable: true });
    act(() => {
      document.body.dispatchEvent(event);
    });
    expect(event.defaultPrevented).toBe(false);
  });
});

describe('横並び・縦並び', () => {
  it('768px 以上では横並びにし、JSON の座標をそのまま使う', () => {
    mockMediaQueries({ [WIDE_SCREEN_QUERY]: true });
    render(<App />);
    expect(stage().querySelector('[data-orientation]')).toHaveAttribute('data-orientation', 'horizontal');
    expect(nodeButton('攻撃者').style.left).toBe('15%');
    expect(nodeButton('社内サーバー').style.left).toBe('85%');
  });

  it('768px 未満では縦並びにし、x の小さい順に上から並べる', () => {
    mockMediaQueries({ [WIDE_SCREEN_QUERY]: false });
    // 配列の順と x の順を食い違わせる
    renderWith((draft) => {
      draft.nodes.reverse();
    });
    expect(stage().querySelector('[data-orientation]')).toHaveAttribute('data-orientation', 'vertical');
    const top = (label: string) => Number.parseFloat(nodeButton(label).style.top);
    expect(top('攻撃者')).toBeLessThan(top('社員のPC'));
    expect(top('社員のPC')).toBeLessThan(top('社内サーバー'));
    expect(nodeButton('攻撃者').style.left).toBe('50%');
  });

  it('画面幅が変わると、その場で並びを切り替える', () => {
    const media = mockMediaQueries({ [WIDE_SCREEN_QUERY]: false });
    render(<App />);
    media.set(WIDE_SCREEN_QUERY, true);
    expect(stage().querySelector('[data-orientation]')).toHaveAttribute('data-orientation', 'horizontal');
  });
});

describe('動きを減らす設定', () => {
  it('移動を省略し、着いた位置でフェードインさせる', async () => {
    mockMediaQueries({ [REDUCED_MOTION_QUERY]: true });
    render(<App />);
    click('再生');
    expect(stage().querySelector('[data-asset="fake_mail"]')).toHaveAttribute('data-motion', 'fade');
    await waitFor(() => expect(nodeButton('社員のPC')).toHaveAttribute('data-status', 'danger'));
  });
});

describe('読み込み失敗・開発用画面', () => {
  it('シナリオを1件も読み込めなければ案内を出す', () => {
    render(<App loadResult={{ scenarios: [], errors: [] }} />);
    expect(screen.getByRole('alert')).toHaveTextContent('シナリオを読み込めませんでした');
  });

  it('開発時は #icons でイラスト見本を開ける', async () => {
    window.location.hash = '#icons';
    render(<App />);
    expect(await screen.findByRole('heading', { name: 'イラスト見本（開発用）' })).toBeInTheDocument();
  });
});
