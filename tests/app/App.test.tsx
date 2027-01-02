import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { App } from '../../src/App.tsx';
import { PALETTE } from '../../src/components/icons/palette.ts';
import { REDUCED_MOTION_QUERY, WIDE_SCREEN_QUERY } from '../../src/hooks/useMediaQuery.ts';
import type { ScenarioLoadResult } from '../../src/data/loadScenarios.ts';
import { PROGRESS_STORAGE_KEY } from '../../src/data/progressStorage.ts';
import { APP_TITLE } from '../../src/navigation/appRoute.ts';
import { createPhishingInputWith, phishingScenario, toScenario, type ScenarioDraft } from '../fixtures/scenarioFixtures.ts';
import { mockMediaQueries } from '../helpers/mediaQuery.ts';

/**
 * メイン学習画面のテスト（要件定義書 6 の受け入れ基準のうち、画面で確かめられるもの）
 *
 * 観点: ヘッダーとフェーズ表示 / 3フェーズの通し操作（正解でブロック・誤答ですり抜けと再挑戦）/ 未配置ガード /
 *       イラストの状態がアセットの到着で切り替わること / 着いた瞬間の演出（衝撃波・揺れ）/
 *       入り込まれた後の持ち出し（4つ目。防げたときは再生しない）/ しぐさの吹き出し（ADR-013）/
 *       手口のふりかえり（出すタイミング・防御配置では隠す・画面へ入れるのは初回だけ・見本の無いシナリオの案内文：ADR-021）/
 *       防げた理由の説明（成功したときだけ・誤答では出さない）/
 *       用語ポップアップ（Esc・フォーカスの戻り・プレーンテキスト）/ キー操作（Space・左右・ボタン上では無視）/
 *       横並び・縦並び / 動きを減らす設定 / クリア済みバッジ（進捗の保存・壊れた保存データ・保存できない環境）/
 *       読み込み失敗（エラー画面・シナリオが無いとき）/
 *       シナリオ一覧画面（1つだけなら飛ばす・並びと番号・クリア済みの目印・URL での切り替え・戻る・
 *       見出しへのフォーカス・タブの題名・見つからないとき：ADR-015）
 *
 * 設計意図:
 * - 1つ目のシナリオ（フィッシングと MFA）のテストは、そのシナリオだけを読み込んだ結果で描く（phishingOnly）。
 *   同梱のシナリオが増えるとトップが一覧になるため、同梱のデータに頼らず、学習画面から始められるようにする。
 *   同梱のデータそのもの（一覧・2つ目〜5つ目のシナリオ）は、末尾の describe で確かめる
 *   （3つ目は、勝敗を決めるステップが1つ目にある：ADR-017。4つ目は、防御スロットが攻撃する側のノード
 *   （偽の Wi-Fi）の手前にあり、届いた先が「阻止された」になる：ADR-018。5つ目は、届いても被害にしない
 *   ステップがあり、正しい防御で止めると通販サイトが無事のまま残る：ADR-019。6つ目は、守れたときだけ
 *   元に戻す「復旧のステップ」を再生してから結果を出す：ADR-020。7つ目は、同じアセットを何個も一斉に動かす
 *   ステップがあり、守れたときだけ「お客さんは使える」場面を再生してから結果を出す：ADR-022）
 * - タイマーに頼らず、「進む」ボタンの手動操作で状態を進める（自動再生のタイマーはフックのテストで確かめる）
 * - Motion のアニメーションはテスト共通設定（tests/setup.ts）で即座に終わるため、到着後の状態は waitFor で待つ
 */

/** 1つ目のシナリオだけを読み込んだ結果（シナリオが1つなので、トップで学習画面が開く） */
const phishingOnly = (): ScenarioLoadResult => ({ scenarios: [phishingScenario()], errors: [] });

const click = (name: string | RegExp) => fireEvent.click(screen.getByRole('button', { name }));
const nodeButton = (label: string) => screen.getByRole('button', { name: label });
const slotButton = () => screen.getByRole('button', { name: /^防御スロット/ });
const stage = () => screen.getByRole('region', { name: /ステージ/ });
const caption = () => within(screen.getByRole('region', { name: '再生コントロールと解説' })).getByText(/./, { selector: 'p[aria-live]' });

/**
 * クリアの記録が保存されるのを待って確かめる
 * 設計意図: 記録は、結果パネルを描いた後の effect（MainScreen の onCleared）で保存される。結果パネルが出た直後に
 * 読むと、遅い環境（CI）では保存の前に読んでしまい、たまに落ちる。描画のあとの effect の結果なので waitFor で待つ
 */
async function expectClearedRecord(scenarioId: string) {
  await waitFor(() =>
    expect(JSON.parse(window.localStorage.getItem(PROGRESS_STORAGE_KEY) ?? 'null')).toEqual({
      schemaVersion: 1,
      clearedScenarioIds: [scenarioId],
    }),
  );
}

function renderWith(mutate: (draft: ScenarioDraft) => void) {
  const loadResult: ScenarioLoadResult = { scenarios: [toScenario(createPhishingInputWith(mutate))], errors: [] };
  return render(<App loadResult={loadResult} />);
}

/** 攻撃の流れのステップ数（偽メールが届く → 入力して盗まれる → 入り込まれる → 持ち出される） */
const ATTACK_STEPS = 4;
/** 防御の成否が決まるステップ（3つ目：入り込む）。防げたときは、ここで再生が止まる */
const DECISIVE_STEP = 3;

/** 「進む」を指定の回数だけ押す */
function clickNext(times: number) {
  for (let count = 0; count < times; count += 1) click('進む');
}

/** 攻撃フェーズを最後まで見て、防御配置フェーズへ進む */
function watchAttackAndGoToDefend() {
  clickNext(ATTACK_STEPS - 1);
  click('防御を配置へ');
}

/** 指定の防御パーツを装着して検証を始め、stepNumber 番目（1 始まり）のステップまで進める */
function verifyUntil(defense: RegExp, stepNumber: number) {
  watchAttackAndGoToDefend();
  fireEvent.click(screen.getByRole('radio', { name: defense }));
  click('防御を検証');
  clickNext(stepNumber - 1);
}

/**
 * 指定の防御パーツを装着して検証し、再生できる最後のステップまで進める
 * （防げたときは防いだステップで止まり、すり抜けたときは持ち出しまで進む。どちらで止まるかは別のテストで確かめる）
 */
function verifyWith(defense: RegExp) {
  verifyUntil(defense, 1);
  for (let count = 0; count < ATTACK_STEPS; count += 1) {
    const next = screen.getByRole('button', { name: '進む' });
    if ((next as HTMLButtonElement).disabled) return;
    fireEvent.click(next);
  }
  throw new Error('「進む」が押せなくならないまま、ステップの数を超えました');
}

afterEach(() => {
  window.location.hash = '';
});

describe('ヘッダーとフェーズ表示', () => {
  it('ロゴ・アプリ名・サブタイトル・シナリオ名を表示する', () => {
    render(<App loadResult={phishingOnly()} />);
    expect(screen.getByRole('heading', { level: 1, name: 'Seflo' })).toBeInTheDocument();
    expect(screen.getByText('動きでわかるサイバーセキュリティ入門')).toBeInTheDocument();
    expect(screen.getByRole('heading', { level: 2, name: 'フィッシング詐欺と多要素認証（MFA）' })).toBeInTheDocument();
  });

  it('今のフェーズを示し、移れないフェーズは押せない', () => {
    render(<App loadResult={phishingOnly()} />);
    const nav = screen.getByRole('navigation', { name: '学習フェーズ' });
    expect(within(nav).getByRole('button', { name: '1. 攻撃を見る' })).toHaveAttribute('aria-current', 'step');
    expect(within(nav).getByRole('button', { name: '2. 防御を配置' })).toBeDisabled();
    expect(within(nav).getByRole('button', { name: '3. 防御を検証' })).toBeDisabled();
  });

  it('攻撃を最後まで見ると「2. 防御を配置」から防御配置へ進める（入り込まれた場面ではまだ移れない）', () => {
    render(<App loadResult={phishingOnly()} />);
    clickNext(DECISIVE_STEP - 1);
    expect(screen.getByRole('button', { name: '2. 防御を配置' })).toBeDisabled();
    clickNext(ATTACK_STEPS - DECISIVE_STEP);
    click('2. 防御を配置');
    expect(screen.getByRole('button', { name: '2. 防御を配置' })).toHaveAttribute('aria-current', 'step');
    expect(screen.getByRole('heading', { name: '防御パーツを選んで、スロットに装着しましょう' })).toBeInTheDocument();
  });
});

describe('攻撃フェーズ', () => {
  it('再生前は案内文を出し、アセットは出発点で待つ', () => {
    render(<App loadResult={phishingOnly()} />);
    expect(caption()).toHaveTextContent('「再生」を押すと、攻撃の流れが始まります。');
    expect(stage().querySelector('[data-asset="fake_mail"]')).toHaveAttribute('data-motion', 'idle');
    expect(nodeButton('攻撃者')).toHaveAttribute('data-status', 'normal');
  });

  it('再生すると偽メールが移動し、届いたら社員のPCが被害の状態になる', async () => {
    render(<App loadResult={phishingOnly()} />);
    click('再生');
    expect(screen.getByRole('button', { name: '一時停止' })).toBeInTheDocument();
    expect(caption()).toHaveTextContent('「本日中に再設定を」と急がせる、本物そっくりの偽メールが社員に届きます。');
    expect(stage().querySelector('[data-asset="fake_mail"]')).toHaveAttribute('data-motion', 'move');
    expect(nodeButton('攻撃者')).toHaveAttribute('data-status', 'danger');
    await waitFor(() => expect(nodeButton('社員のPC')).toHaveAttribute('data-status', 'danger'));
  });

  it('先頭では「戻る」が押せず、最終ステップでは「進む」が押せない', () => {
    render(<App loadResult={phishingOnly()} />);
    expect(screen.getByRole('button', { name: '戻る' })).toBeDisabled();
    clickNext(ATTACK_STEPS - 1);
    expect(screen.getByRole('button', { name: '進む' })).toBeDisabled();
    expect(screen.getByRole('button', { name: '戻る' })).toBeEnabled();
  });

  it('3つ目で社内サーバーに入り込まれるが、まだ「防御を配置へ」は出さない', async () => {
    render(<App loadResult={phishingOnly()} />);
    expect(screen.queryByRole('button', { name: '防御を配置へ' })).not.toBeInTheDocument();
    clickNext(DECISIVE_STEP - 1);
    expect(caption()).toHaveTextContent('盗んだパスワードだけで、社内サーバーに入り込まれてしまいます！');
    expect(screen.getByText('ステップ 3 / 4')).toBeInTheDocument();
    await waitFor(() => expect(nodeButton('社内サーバー')).toHaveAttribute('data-status', 'danger'));
    expect(screen.queryByRole('button', { name: '防御を配置へ' })).not.toBeInTheDocument();
  });

  it('最後（4つ目）に情報が攻撃者へ持ち出され、「防御を配置へ」が出る', async () => {
    render(<App loadResult={phishingOnly()} />);
    clickNext(ATTACK_STEPS - 1);
    expect(caption()).toHaveTextContent('入り込んだ攻撃者が、サーバーの顧客情報を外へ持ち出します。');
    expect(screen.getByText('ステップ 4 / 4')).toBeInTheDocument();
    expect(stage().querySelector('[data-asset="leaked_data"]')).toHaveAttribute('data-motion', 'move');
    expect(screen.getByRole('button', { name: '防御を配置へ' })).toBeInTheDocument();
    await waitFor(() => expect(stage().querySelector('[data-progress]')).toHaveAttribute('data-progress', 'arrived'));
    // 入り込まれたサーバーは被害の状態のまま。盗んだ情報が攻撃者へ届くだけのため、揺れ・警告の輪は出さない
    expect(nodeButton('社内サーバー')).toHaveAttribute('data-status', 'danger');
    expect(stage().querySelector('[data-impact]')).toBeNull();
  });

  it('攻撃フェーズでは防御スロットを出さない', () => {
    render(<App loadResult={phishingOnly()} />);
    expect(screen.queryByRole('button', { name: /^防御スロット/ })).not.toBeInTheDocument();
  });

  it('速度を切り替えられる', () => {
    render(<App loadResult={phishingOnly()} />);
    expect(screen.getByRole('button', { name: '1.0x' })).toHaveAttribute('aria-pressed', 'true');
    click('1.5x');
    expect(screen.getByRole('button', { name: '1.5x' })).toHaveAttribute('aria-pressed', 'true');
    expect(screen.getByRole('button', { name: '1.0x' })).toHaveAttribute('aria-pressed', 'false');
  });
});

describe('手口のふりかえり（なぜ引っかかってしまうのか）', () => {
  const lurePanel = () => screen.queryByRole('region', { name: 'なぜ引っかかってしまうのか' });
  const findLurePanel = () => screen.findByRole('region', { name: 'なぜ引っかかってしまうのか' });

  // jsdom には scrollIntoView が無いため、テストの間だけ差し込んで呼ばれ方を確かめる
  const originalScrollIntoView = Object.getOwnPropertyDescriptor(Element.prototype, 'scrollIntoView');
  let scrollIntoView: ReturnType<typeof vi.fn>;
  beforeEach(() => {
    scrollIntoView = vi.fn();
    Object.defineProperty(Element.prototype, 'scrollIntoView', { value: scrollIntoView, configurable: true, writable: true });
  });
  afterEach(() => {
    if (originalScrollIntoView) Object.defineProperty(Element.prototype, 'scrollIntoView', originalScrollIntoView);
    else delete (Element.prototype as Partial<Element>).scrollIntoView;
  });

  it('攻撃を最後まで見ていないうちは出さない（入り込まれた場面が終わっても、持ち出しを見るまでは出さない）', async () => {
    render(<App loadResult={phishingOnly()} />);
    expect(lurePanel()).toBeNull();
    click('進む');
    expect(lurePanel()).toBeNull();
    click('進む');
    await waitFor(() => expect(nodeButton('社内サーバー')).toHaveAttribute('data-status', 'danger'));
    expect(lurePanel()).toBeNull();
  });

  it('攻撃を最後まで見て演出が終わると、偽メールの見本と理由を出し、画面に入れる', async () => {
    render(<App loadResult={phishingOnly()} />);
    clickNext(ATTACK_STEPS - 1);
    const panel = await findLurePanel();
    expect(within(panel).getByText('情報システム部')).toBeInTheDocument();
    expect(within(panel).getByText('https://example.com.account-check.example/reset')).toBeInTheDocument();
    expect(within(panel).getAllByRole('listitem')).toHaveLength(4);
    expect(within(panel).queryAllByRole('link')).toHaveLength(0);
    // スクロールは描画のあとの effect で呼ぶため、パネルが見えた時点ではまだ呼ばれていないことがある（遅い CI で起きた）
    await waitFor(() => expect(scrollIntoView).toHaveBeenCalledTimes(1));
    expect(scrollIntoView).toHaveBeenCalledWith({ behavior: 'smooth', block: 'nearest' });
  });

  it('防御配置では隠し、攻撃フェーズへ戻ると最初から出す（画面は再び動かさない）', async () => {
    render(<App loadResult={phishingOnly()} />);
    clickNext(ATTACK_STEPS - 1);
    await findLurePanel();
    click('防御を配置へ');
    expect(lurePanel()).toBeNull();
    click('1. 攻撃を見る');
    expect(lurePanel()).not.toBeNull();
    expect(scrollIntoView).toHaveBeenCalledTimes(1);
  });

  it('動きを減らす設定では、なめらかなスクロールをせずに画面へ入れる', async () => {
    mockMediaQueries({ [REDUCED_MOTION_QUERY]: true });
    render(<App loadResult={phishingOnly()} />);
    clickNext(ATTACK_STEPS - 1);
    await findLurePanel();
    await waitFor(() => expect(scrollIntoView).toHaveBeenCalledWith({ behavior: 'auto', block: 'nearest' }));
  });

  it('検証フェーズでは出さない', async () => {
    render(<App loadResult={phishingOnly()} />);
    verifyWith(/定期的なパスワード変更/);
    expect(await screen.findByRole('status')).toHaveTextContent('防御失敗');
    expect(lurePanel()).toBeNull();
  });

  it('lure の無いシナリオでは出さない', async () => {
    renderWith((draft) => {
      delete draft.lure;
    });
    clickNext(ATTACK_STEPS - 1);
    await waitFor(() => expect(stage().querySelector('[data-progress]')).toHaveAttribute('data-progress', 'arrived'));
    expect(lurePanel()).toBeNull();
    expect(scrollIntoView).not.toHaveBeenCalled();
  });
});

describe('しぐさの吹き出し（偽のログイン画面に入力する：ADR-013）', () => {
  const bubble = () => stage().querySelector('[data-step-gesture]');

  it('2つ目（パスワードが盗まれる）でだけ、社員のPCの横に入力画面を出し、入力を見せてから鍵を動かす', () => {
    render(<App loadResult={phishingOnly()} />);
    expect(bubble()).toBeNull();
    click('進む');
    expect(bubble()).toHaveAttribute('data-step-gesture', 'enter_credentials');
    expect(bubble()).toHaveAttribute('data-gesture-node', 'employee');
    expect(bubble()?.querySelector('[data-typing="animate"]')).not.toBeNull();
    expect(stage().querySelector('[data-asset="stolen_password"]')).toHaveAttribute('data-motion', 'move');
    click('進む');
    expect(bubble()).toBeNull();
    // 吹き出しとアセットを取り違えて、前のステップのアセットが残らない（key の重なりで起きたことがある）
    expect(stage().querySelectorAll('[data-asset]')).toHaveLength(1);
    watchRestAndGoToDefend();
    expect(stage().querySelector('[data-asset]')).toBeNull();
  });

  it('着いた後も、そのステップの間は出したままにする（解説文を読む間も、何を入力したかが見えるように）', async () => {
    render(<App loadResult={phishingOnly()} />);
    click('進む');
    await waitFor(() => expect(stage().querySelector('[data-progress]')).toHaveAttribute('data-progress', 'arrived'));
    expect(bubble()).not.toBeNull();
  });

  it('吹き出しは装飾扱いにし、読み上げには解説文を使う', () => {
    render(<App loadResult={phishingOnly()} />);
    click('進む');
    expect(bubble()?.querySelector('svg')).toHaveAttribute('aria-hidden', 'true');
    expect(caption()).toHaveTextContent('いつも通り入力したパスワードが盗まれます。');
  });

  it('防御配置では出さず、検証でも2つ目で出す（盗まれるところから防御の成否までを通して見るため）', () => {
    render(<App loadResult={phishingOnly()} />);
    watchAttackAndGoToDefend();
    expect(bubble()).toBeNull();
    verifyUntilFromDefend(/多要素認証（MFA）/, 2);
    expect(bubble()).toHaveAttribute('data-step-gesture', 'enter_credentials');
  });
});

/** 3つ目のステップから、攻撃を最後まで見て防御配置フェーズへ進む */
function watchRestAndGoToDefend() {
  clickNext(ATTACK_STEPS - DECISIVE_STEP);
  click('防御を配置へ');
}

/** 防御配置フェーズにいる状態から、パーツを装着して検証を始め、stepNumber 番目のステップまで進める */
function verifyUntilFromDefend(defense: RegExp, stepNumber: number) {
  fireEvent.click(screen.getByRole('radio', { name: defense }));
  click('防御を検証');
  clickNext(stepNumber - 1);
}

describe('防御配置フェーズ', () => {
  it('光る防御スロットが未装着で出て、通信の目安の線を描く', () => {
    render(<App loadResult={phishingOnly()} />);
    watchAttackAndGoToDefend();
    expect(slotButton()).toHaveAccessibleName('防御スロット（社内サーバーの手前）：未装着。パーツを選ぶ');
    expect(slotButton()).toHaveAttribute('data-status', 'empty');
    expect(stage().querySelector('[data-guide="auth_gate"]')).not.toBeNull();
    expect(stage().querySelector('[data-asset]')).toBeNull();
  });

  it('未選択のまま検証しようとするとガードを出し、防御配置に留まる', () => {
    render(<App loadResult={phishingOnly()} />);
    watchAttackAndGoToDefend();
    click('防御を検証');
    expect(screen.getByRole('alert')).toHaveTextContent('防御パーツを選んでください');
    expect(screen.getByRole('button', { name: '2. 防御を配置' })).toHaveAttribute('aria-current', 'step');
  });

  it('空きスロットを押すと、パーツの選択肢へフォーカスが移る', () => {
    render(<App loadResult={phishingOnly()} />);
    watchAttackAndGoToDefend();
    fireEvent.click(slotButton());
    expect(screen.getByRole('radio', { name: /多要素認証（MFA）/ })).toHaveFocus();
  });

  it('パーツを選ぶとスロットに装着される（正解・不正解で見た目は変えない）', () => {
    render(<App loadResult={phishingOnly()} />);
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
    render(<App loadResult={phishingOnly()} />);
    clickNext(ATTACK_STEPS - 1);
    const goToDefend = screen.getByRole('button', { name: '防御を配置へ' });
    goToDefend.focus();
    fireEvent.click(goToDefend);
    expect(screen.getByRole('heading', { name: '防御パーツを選んで、スロットに装着しましょう' })).toHaveFocus();
  });
});

describe('検証：正解（MFA）', () => {
  it('鍵が弾き返され、着いた後に成功の結果と「なぜ防げたか」を出す', async () => {
    render(<App loadResult={phishingOnly()} />);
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

  it('防いだステップ（3つ目）で止まり、その後の持ち出しは再生しない', async () => {
    render(<App loadResult={phishingOnly()} />);
    verifyWith(/多要素認証（MFA）/);
    expect(screen.getByText('ステップ 3 / 4')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: '進む' })).toBeDisabled();
    await screen.findByRole('status');
    expect(stage().querySelector('[data-asset="leaked_data"]')).toBeNull();
  });

  it('鍵が当たると、スロットから緑の衝撃波（実線の輪）が出て、スロットが弾む', async () => {
    render(<App loadResult={phishingOnly()} />);
    verifyWith(/多要素認証（MFA）/);
    await screen.findByRole('status');
    expect(stage().querySelectorAll('[data-impact="blocked"]')).toHaveLength(1);
    expect(slotButton().querySelector('[data-impact="bounce"]')).not.toBeNull();
    expect(stage().querySelector('[data-impact="damaged"]')).toBeNull();
    expect(stage().querySelector('[data-shake]')).toBeNull();
  });

  it('「攻撃からもう一度見る」で攻撃フェーズの先頭へ戻る', async () => {
    render(<App loadResult={phishingOnly()} />);
    verifyWith(/多要素認証（MFA）/);
    fireEvent.click(await screen.findByRole('button', { name: '攻撃からもう一度見る' }));
    expect(screen.getByRole('button', { name: '1. 攻撃を見る' })).toHaveAttribute('aria-current', 'step');
    expect(screen.getByText('ステップ 1 / 4')).toBeInTheDocument();
  });
});

describe('結果パネルを画面に入れる', () => {
  // 初心者による確認で「スクロールしないと見えない部分に気づきづらい」と指摘されたため、出たときに画面へ入れる（ADR-012 の改訂）
  const originalScrollIntoView = Object.getOwnPropertyDescriptor(Element.prototype, 'scrollIntoView');
  let scrollIntoView: ReturnType<typeof vi.fn>;
  beforeEach(() => {
    scrollIntoView = vi.fn();
    Object.defineProperty(Element.prototype, 'scrollIntoView', { value: scrollIntoView, configurable: true, writable: true });
  });
  afterEach(() => {
    if (originalScrollIntoView) Object.defineProperty(Element.prototype, 'scrollIntoView', originalScrollIntoView);
    else delete (Element.prototype as Partial<Element>).scrollIntoView;
  });

  /** 結果パネルに対して呼ばれた scrollIntoView の引数（手口のふりかえりの分は除く） */
  const resultScrollCalls = (panel: HTMLElement) =>
    scrollIntoView.mock.calls.filter((_, index) => scrollIntoView.mock.contexts[index] === panel).map(([options]) => options);

  it('正解で防いだとき、フォーカスが「進む」に残っていても結果パネルを画面に入れる', async () => {
    render(<App loadResult={phishingOnly()} />);
    verifyWith(/多要素認証（MFA）/);
    const result = await screen.findByRole('status');
    // スクロールは描画のあとの effect で呼ぶため、呼ばれるまで待つ
    await waitFor(() => expect(resultScrollCalls(result)).toEqual([{ behavior: 'smooth', block: 'nearest' }]));
  });

  it('誤答のときも画面に入れ、再挑戦して検証し直すと、新しい結果でもう一度入れる', async () => {
    render(<App loadResult={phishingOnly()} />);
    verifyWith(/定期的なパスワード変更/);
    const first = await screen.findByRole('status');
    await waitFor(() => expect(resultScrollCalls(first)).toHaveLength(1));

    click('再挑戦');
    fireEvent.click(screen.getByRole('radio', { name: /多要素認証（MFA）/ }));
    click('防御を検証');
    clickNext(DECISIVE_STEP - 1);
    const second = await screen.findByRole('status');
    expect(second).toHaveTextContent('防御成功');
    await waitFor(() => expect(resultScrollCalls(second)).toHaveLength(1));
  });

  it('動きを減らす設定では、なめらかなスクロールをせずに画面へ入れる', async () => {
    mockMediaQueries({ [REDUCED_MOTION_QUERY]: true });
    render(<App loadResult={phishingOnly()} />);
    verifyWith(/多要素認証（MFA）/);
    const result = await screen.findByRole('status');
    await waitFor(() => expect(resultScrollCalls(result)).toEqual([{ behavior: 'auto', block: 'nearest' }]));
  });
});

describe('防げた理由の説明（なぜ MFA で防げたのか）', () => {
  const explainerPanel = () => screen.queryByRole('region', { name: 'なぜ多要素認証（MFA）で防げたのか' });

  it('正解で防ぐと、結果パネルと一緒に関門と理由と気を付けることを出す', async () => {
    render(<App loadResult={phishingOnly()} />);
    verifyWith(/多要素認証/);
    expect(await screen.findByRole('status')).toHaveTextContent('防御成功');
    const panel = explainerPanel();
    expect(panel).not.toBeNull();
    const gates = within(within(panel as HTMLElement).getByRole('list', { name: '攻撃者が通る関門' })).getAllByRole('listitem');
    expect(gates.map((gate) => gate.getAttribute('data-gate'))).toEqual(['pass', 'stop']);
    expect(within(panel as HTMLElement).getByText(/本人の承認ごと盗まれ、MFAでも防げません。/)).toBeInTheDocument();
    // なぜ防げないことがあるのかの詳しい説明は、はじめは閉じた欄に入れる（ADR-012 の改訂）
    const detail = (panel as HTMLElement).querySelector('details[data-caution-detail]');
    expect(detail).not.toHaveAttribute('open');
    expect(detail).toHaveTextContent('なぜMFAでも防げないことがあるの？');
    // 長い説明を読み上げの通知（結果パネル）に含めない
    expect(screen.getByRole('status')).not.toContainElement(panel);
  });

  it('誤答では出さない（答えが分かってしまうため）', async () => {
    render(<App loadResult={phishingOnly()} />);
    verifyWith(/定期的なパスワード変更/);
    expect(await screen.findByRole('status')).toHaveTextContent('防御失敗');
    expect(explainerPanel()).toBeNull();
    expect(screen.queryByText('ここで止まる')).toBeNull();
  });

  it('誤答のパーツに防げなかった理由の詳しい説明（failureDetail）が無ければ、閉じた欄も出さない（feedback だけ）', async () => {
    render(<App loadResult={phishingOnly()} />);
    verifyWith(/定期的なパスワード変更/);
    expect(await screen.findByRole('status')).toHaveTextContent('防御失敗');
    expect(document.querySelector('details[data-failure-detail]')).toBeNull();
  });

  it('「攻撃からもう一度見る」で攻撃フェーズへ戻ると消える', async () => {
    render(<App loadResult={phishingOnly()} />);
    verifyWith(/多要素認証/);
    await screen.findByRole('status');
    click('攻撃からもう一度見る');
    expect(explainerPanel()).toBeNull();
  });
});

describe('検証：誤答（定期的なパスワード変更）', () => {
  it('防御をすり抜けて入り込まれても、持ち出しを見るまでは結果を出さない', async () => {
    render(<App loadResult={phishingOnly()} />);
    verifyUntil(/定期的なパスワード変更/, DECISIVE_STEP);
    expect(caption()).toHaveTextContent('定期変更していても、今盗まれたパスワードはそのまま使われてしまいます！');
    await waitFor(() => expect(slotButton()).toHaveAttribute('data-status', 'danger'));
    expect(nodeButton('社内サーバー')).toHaveAttribute('data-status', 'danger');
    expect(screen.getByRole('button', { name: '進む' })).toBeEnabled();
    expect(screen.queryByRole('status')).not.toBeInTheDocument();
  });

  it('最後に情報が持ち出され、失敗の結果と「なぜ防げなかったか」を出す', async () => {
    render(<App loadResult={phishingOnly()} />);
    verifyWith(/定期的なパスワード変更/);
    expect(screen.getByText('ステップ 4 / 4')).toBeInTheDocument();
    expect(caption()).toHaveTextContent('入り込んだ攻撃者が、サーバーの顧客情報を外へ持ち出します。');
    expect(stage().querySelector('[data-asset="leaked_data"]')).not.toBeNull();

    const result = await screen.findByRole('status');
    expect(result).toHaveTextContent('防御失敗…攻撃を防げませんでした');
    expect(result).toHaveTextContent('なぜ防げなかったのか');
    expect(result).toHaveTextContent('定期変更だけでは防げません');
    expect(nodeButton('社内サーバー')).toHaveAttribute('data-status', 'danger');
    // 突破された事実は、持ち出しの場面でも残す
    expect(slotButton()).toHaveAttribute('data-status', 'danger');
  });

  it('すり抜けると、スロットとサーバーが揺れ、サーバーに赤い警告の輪（破線）が出る', async () => {
    render(<App loadResult={phishingOnly()} />);
    verifyUntil(/定期的なパスワード変更/, DECISIVE_STEP);
    await waitFor(() => expect(slotButton().querySelector('[data-impact="shake"]')).not.toBeNull());
    expect(nodeButton('社内サーバー').querySelector('[data-shake="true"]')).not.toBeNull();
    expect(stage().querySelectorAll('[data-impact="damaged"]')).toHaveLength(1);
    expect(stage().querySelector('[data-impact="blocked"]')).toBeNull();
  });

  it('再挑戦すると防御配置へ戻り、選択が解除される', async () => {
    render(<App loadResult={phishingOnly()} />);
    verifyWith(/定期的なパスワード変更/);
    fireEvent.click(await screen.findByRole('button', { name: '再挑戦' }));
    expect(screen.getByRole('button', { name: '防御を検証' })).toBeInTheDocument();
    expect(screen.getByRole('radio', { name: /多要素認証（MFA）/ })).not.toBeChecked();
    expect(screen.getByRole('radio', { name: /定期的なパスワード変更/ })).not.toBeChecked();
    expect(screen.queryByRole('status')).not.toBeInTheDocument();
  });

  it('結果はアセットが着くまで出さない（演出を隠さない）', () => {
    render(<App loadResult={phishingOnly()} />);
    verifyWith(/定期的なパスワード変更/);
    // 同じ描画の中ではまだアニメーションの完了が届いていない
    expect(screen.queryByRole('status')).not.toBeInTheDocument();
  });
});

describe('用語ポップアップ', () => {
  it('ノードを押すと解説を出し、「閉じる」へフォーカスを移す', () => {
    render(<App loadResult={phishingOnly()} />);
    fireEvent.click(nodeButton('攻撃者'));
    const dialog = screen.getByRole('dialog', { name: '攻撃者' });
    expect(dialog).toHaveAccessibleDescription('偽のメールやサイトを使って社内情報を狙う悪意ある第三者。');
    expect(within(dialog).getByRole('button', { name: '閉じる' })).toHaveFocus();
    expect(nodeButton('攻撃者')).toHaveAttribute('aria-expanded', 'true');
  });

  it('Esc で閉じ、開いたノードへフォーカスを戻す', () => {
    render(<App loadResult={phishingOnly()} />);
    fireEvent.click(nodeButton('社員のPC'));
    fireEvent.keyDown(document.activeElement ?? document.body, { key: 'Escape' });
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(nodeButton('社員のPC')).toHaveFocus();
  });

  it('「閉じる」で閉じ、開いたノードへフォーカスを戻す', () => {
    render(<App loadResult={phishingOnly()} />);
    fireEvent.click(nodeButton('社内サーバー'));
    click('閉じる');
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(nodeButton('社内サーバー')).toHaveFocus();
  });

  it('同じノードをもう一度押すと閉じ、外側を押しても閉じる', () => {
    render(<App loadResult={phishingOnly()} />);
    fireEvent.click(nodeButton('攻撃者'));
    fireEvent.pointerDown(nodeButton('攻撃者'));
    fireEvent.click(nodeButton('攻撃者'));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();

    fireEvent.click(nodeButton('攻撃者'));
    fireEvent.pointerDown(document.body);
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('装着した防御パーツを押すと、パーツの解説を出す', () => {
    render(<App loadResult={phishingOnly()} />);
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
    render(<App loadResult={phishingOnly()} />);
    fireEvent.keyDown(document.body, { key: ' ' });
    expect(screen.getByRole('button', { name: '一時停止' })).toBeInTheDocument();
    fireEvent.keyDown(document.body, { key: ' ' });
    expect(screen.getByRole('button', { name: '再生' })).toBeInTheDocument();
  });

  it('左右の矢印キーで1ステップずつ移動する', () => {
    render(<App loadResult={phishingOnly()} />);
    fireEvent.keyDown(document.body, { key: 'ArrowRight' });
    expect(screen.getByText('ステップ 2 / 4')).toBeInTheDocument();
    fireEvent.keyDown(document.body, { key: 'ArrowLeft' });
    expect(screen.getByText('ステップ 1 / 4')).toBeInTheDocument();
  });

  it('ボタンにフォーカスがあるときは画面全体のキー操作を無視する（二重動作の防止）', () => {
    render(<App loadResult={phishingOnly()} />);
    const resetButton = screen.getByRole('button', { name: 'リセット' });
    resetButton.focus();
    fireEvent.keyDown(resetButton, { key: 'ArrowRight' });
    fireEvent.keyDown(resetButton, { key: ' ' });
    expect(screen.getByText('ステップ 1 / 4')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: '再生' })).toBeInTheDocument();
  });

  it('防御配置フェーズでは Space を横取りしない（ページのスクロールを妨げない）', () => {
    render(<App loadResult={phishingOnly()} />);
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
    render(<App loadResult={phishingOnly()} />);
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
    render(<App loadResult={phishingOnly()} />);
    media.set(WIDE_SCREEN_QUERY, true);
    expect(stage().querySelector('[data-orientation]')).toHaveAttribute('data-orientation', 'horizontal');
  });
});

describe('動きを減らす設定', () => {
  it('移動を省略し、着いた位置でフェードインさせる', async () => {
    mockMediaQueries({ [REDUCED_MOTION_QUERY]: true });
    render(<App loadResult={phishingOnly()} />);
    click('再生');
    expect(stage().querySelector('[data-asset="fake_mail"]')).toHaveAttribute('data-motion', 'fade');
    await waitFor(() => expect(nodeButton('社員のPC')).toHaveAttribute('data-status', 'danger'));
  });

  it('揺れ・弾みは出さず、輪のフェードと結果パネルは出す', async () => {
    mockMediaQueries({ [REDUCED_MOTION_QUERY]: true });
    render(<App loadResult={phishingOnly()} />);
    verifyUntil(/定期的なパスワード変更/, DECISIVE_STEP);
    await waitFor(() => expect(stage().querySelector('[data-impact="damaged"]')).not.toBeNull());
    expect(stage().querySelector('[data-shake]')).toBeNull();
    expect(slotButton().querySelector('[data-impact]')).toBeNull();
    click('進む');
    expect(await screen.findByRole('status')).toHaveTextContent('防御失敗');
  });

  it('しぐさの吹き出しは、入力し終えた姿を動かさずに出す', () => {
    mockMediaQueries({ [REDUCED_MOTION_QUERY]: true });
    render(<App loadResult={phishingOnly()} />);
    click('進む');
    const bubble = stage().querySelector('[data-step-gesture]');
    expect(bubble?.querySelector('[data-typing="static"]')).not.toBeNull();
    expect(bubble?.querySelectorAll('[data-password-dot]')).toHaveLength(3);
  });
});

describe('クリア済みバッジ（進捗の保存）', () => {
  const badge = () => screen.queryByText('クリア済み');

  it('初めて開いたときは出さない', () => {
    render(<App loadResult={phishingOnly()} />);
    expect(badge()).not.toBeInTheDocument();
  });

  it('防御に成功すると出し、このブラウザに保存して、開き直しても出す', async () => {
    const { unmount } = render(<App loadResult={phishingOnly()} />);
    verifyWith(/多要素認証（MFA）/);
    // 記録は結果パネルを出した後に行うため、バッジが出るまで待つ
    expect(await screen.findByText('クリア済み')).toBeInTheDocument();
    await expectClearedRecord('phishing-mfa');

    unmount();
    render(<App loadResult={phishingOnly()} />);
    expect(badge()).toBeInTheDocument();
  });

  it('防御に失敗しても記録しない', async () => {
    render(<App loadResult={phishingOnly()} />);
    verifyWith(/定期的なパスワード変更/);
    await screen.findByRole('status');
    expect(badge()).not.toBeInTheDocument();
    expect(window.localStorage.getItem(PROGRESS_STORAGE_KEY)).toBeNull();
  });

  it('一度クリアすれば、その後に失敗してもクリア済みのまま', async () => {
    window.localStorage.setItem(PROGRESS_STORAGE_KEY, JSON.stringify({ schemaVersion: 1, clearedScenarioIds: ['phishing-mfa'] }));
    render(<App loadResult={phishingOnly()} />);
    verifyWith(/定期的なパスワード変更/);
    await screen.findByRole('status');
    expect(badge()).toBeInTheDocument();
  });

  it('保存データが壊れていても、学習画面は動き、バッジは出さない', () => {
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    window.localStorage.setItem(PROGRESS_STORAGE_KEY, '{壊れたデータ');
    render(<App loadResult={phishingOnly()} />);
    expect(screen.getByRole('heading', { level: 2, name: 'フィッシング詐欺と多要素認証（MFA）' })).toBeInTheDocument();
    expect(badge()).not.toBeInTheDocument();
  });

  it('保存できない環境でも、クリアした画面ではバッジを出す', async () => {
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new DOMException('いっぱいです', 'QuotaExceededError');
    });
    render(<App loadResult={phishingOnly()} />);
    verifyWith(/多要素認証（MFA）/);
    expect(await screen.findByText('クリア済み')).toBeInTheDocument();
  });
});

describe('読み込み失敗・開発用画面', () => {
  it('シナリオの検証に失敗したら、クラッシュせずにエラー画面と開発者向けの情報を出す', () => {
    render(
      <App
        loadResult={{
          scenarios: [],
          errors: [{ file: 'phishing-mfa.json', issues: [{ path: 'steps.2.to', message: '存在しないノードです' }] }],
        }}
      />,
    );
    const alert = screen.getByRole('alert', { name: 'シナリオを読み込めませんでした' });
    expect(within(alert).getByRole('button', { name: '再読み込み' })).toBeInTheDocument();
    expect(within(alert).getByText('phishing-mfa.json：steps.2.to：存在しないノードです')).toBeInTheDocument();
  });

  it('シナリオが1件も無ければ、その旨を出す', () => {
    render(<App loadResult={{ scenarios: [], errors: [] }} />);
    expect(screen.getByRole('alert', { name: '表示できるシナリオがありません' })).toBeInTheDocument();
  });

  it('一部のシナリオだけが壊れていても、使えるシナリオで学習を続けられる', () => {
    render(
      <App
        loadResult={{
          scenarios: [toScenario(createPhishingInputWith(() => {}))],
          errors: [{ file: 'broken.json', issues: [{ path: 'id', message: '違います' }] }],
        }}
      />,
    );
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    expect(screen.getByRole('heading', { level: 2, name: 'フィッシング詐欺と多要素認証（MFA）' })).toBeInTheDocument();
  });

  it('開発時は #icons でイラスト見本を開ける', async () => {
    window.location.hash = '#icons';
    render(<App loadResult={phishingOnly()} />);
    expect(await screen.findByRole('heading', { name: 'イラスト見本（開発用）' })).toBeInTheDocument();
  });
});

describe('シナリオ一覧画面（ADR-015）', () => {
  /** 同梱シナリオ（order 1）の後に並ぶ、2つ目のシナリオ */
  const secondScenario = () =>
    toScenario(
      createPhishingInputWith((draft) => {
        draft.id = 'second';
        draft.title = '2つ目のシナリオ';
        draft.description = '2つ目のシナリオの説明です。';
        draft.order = 2;
      }),
    );
  const twoScenarios = (): ScenarioLoadResult => ({
    scenarios: [toScenario(createPhishingInputWith(() => {})), secondScenario()],
    errors: [],
  });
  const listHeading = () => screen.getByRole('heading', { level: 2, name: 'シナリオを選ぶ' });
  const card = (scenarioId: string) => document.querySelector<HTMLElement>(`[data-scenario-card="${scenarioId}"]`);
  const openCard = (name: string) => fireEvent.click(screen.getByRole('link', { name }));

  beforeEach(() => {
    // jsdom には画面のスクロールが無いため差し替え、呼ばれたかだけを確かめる
    vi.spyOn(window, 'scrollTo').mockImplementation(() => {});
    document.title = '';
  });

  it('シナリオが1つだけのときは、一覧を飛ばして学習画面を開き、「シナリオ一覧」を出さない', () => {
    render(<App loadResult={phishingOnly()} />);
    expect(screen.getByRole('heading', { level: 2, name: 'フィッシング詐欺と多要素認証（MFA）' })).toBeInTheDocument();
    expect(screen.queryByRole('heading', { name: 'シナリオを選ぶ' })).not.toBeInTheDocument();
    expect(screen.queryByRole('link', { name: 'シナリオ一覧' })).not.toBeInTheDocument();
    expect(document.title).toBe(APP_TITLE);
  });

  it('シナリオが1つだけのとき、その URL で開き直しても画面は作り直さず、タブの題名だけシナリオ名にする', async () => {
    render(<App loadResult={phishingOnly()} />);
    clickNext(1);
    window.location.hash = '#/scenario/phishing-mfa';
    await waitFor(() => expect(document.title).toBe('フィッシング詐欺と多要素認証（MFA）｜Seflo'));
    // 再生の途中のまま（作り直していない）で、見出しへフォーカスも移さない
    expect(screen.getByText('ステップ 2 / 4')).toBeInTheDocument();
    expect(screen.getByRole('heading', { level: 2, name: 'フィッシング詐欺と多要素認証（MFA）' })).not.toHaveFocus();
  });

  it('2つ以上なら一覧を出し、並べた順に番号・シナリオ名・説明を出す', () => {
    render(<App loadResult={twoScenarios()} />);
    expect(listHeading()).toBeInTheDocument();
    expect(screen.getByText('上から順に進めるのがおすすめです。')).toBeInTheDocument();

    const items = within(screen.getByRole('list')).getAllByRole('listitem');
    expect(items).toHaveLength(2);
    expect(within(items[0]!).getByRole('heading', { level: 3 })).toHaveTextContent('シナリオ1フィッシング詐欺と多要素認証（MFA）');
    expect(within(items[1]!).getByRole('heading', { level: 3 })).toHaveTextContent('シナリオ22つ目のシナリオ');
    expect(within(items[1]!).getByText('2つ目のシナリオの説明です。')).toBeInTheDocument();
    // リンクの名前はシナリオ名だけ（番号や「はじめる」を読み上げで重ねない）
    expect(within(items[0]!).getByRole('link')).toHaveAccessibleName('フィッシング詐欺と多要素認証（MFA）');
    expect(within(items[0]!).getByRole('link')).toHaveAttribute('href', '#/scenario/phishing-mfa');
    expect(document.title).toBe(APP_TITLE);
  });

  it('クリアしたシナリオのカードにだけ、クリア済みの目印を出す', () => {
    window.localStorage.setItem(PROGRESS_STORAGE_KEY, JSON.stringify({ schemaVersion: 1, clearedScenarioIds: ['second'] }));
    render(<App loadResult={twoScenarios()} />);
    expect(within(card('second')!).getByText('クリア済み')).toBeInTheDocument();
    expect(within(card('phishing-mfa')!).queryByText('クリア済み')).not.toBeInTheDocument();
  });

  it('カードを押すと学習画面が開き、先頭へスクロールして見出しへフォーカスを移し、タブの題名をシナリオ名にする', async () => {
    render(<App loadResult={twoScenarios()} />);
    openCard('2つ目のシナリオ');
    const heading = await screen.findByRole('heading', { level: 2, name: '2つ目のシナリオ' });
    await waitFor(() => expect(heading).toHaveFocus());
    expect(window.scrollTo).toHaveBeenCalledWith(0, 0);
    expect(document.title).toBe('2つ目のシナリオ｜Seflo');
    expect(screen.getByRole('link', { name: 'シナリオ一覧' })).toHaveAttribute('href', '#/');
  });

  it('「シナリオ一覧」で一覧へ戻り、一覧の見出しへフォーカスを移す', async () => {
    render(<App loadResult={twoScenarios()} />);
    openCard('2つ目のシナリオ');
    fireEvent.click(await screen.findByRole('link', { name: 'シナリオ一覧' }));
    await waitFor(() => expect(listHeading()).toHaveFocus());
    expect(document.title).toBe(APP_TITLE);
  });

  it('ブラウザの「戻る」で一覧へ戻れる', async () => {
    render(<App loadResult={twoScenarios()} />);
    openCard('2つ目のシナリオ');
    await screen.findByRole('heading', { level: 2, name: '2つ目のシナリオ' });
    window.history.back();
    await waitFor(() => expect(listHeading()).toHaveFocus());
  });

  it('学習画面でクリアしてから一覧へ戻ると、そのカードにクリア済みの目印が増えている', async () => {
    render(<App loadResult={twoScenarios()} />);
    expect(within(card('phishing-mfa')!).queryByText('クリア済み')).not.toBeInTheDocument();
    openCard('フィッシング詐欺と多要素認証（MFA）');
    await screen.findByRole('heading', { level: 2, name: 'フィッシング詐欺と多要素認証（MFA）' });
    verifyWith(/多要素認証（MFA）/);
    expect(await screen.findByText('クリア済み')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('link', { name: 'シナリオ一覧' }));
    await waitFor(() => expect(within(card('phishing-mfa')!).getByText('クリア済み')).toBeInTheDocument());
    expect(within(card('second')!).queryByText('クリア済み')).not.toBeInTheDocument();
  });

  it('URL で直接開いた学習画面では、見出しへフォーカスを移さない（ふつうのページの読み込みと同じ）', () => {
    window.location.hash = '#/scenario/second';
    render(<App loadResult={twoScenarios()} />);
    expect(screen.getByRole('heading', { level: 2, name: '2つ目のシナリオ' })).not.toHaveFocus();
    expect(window.scrollTo).not.toHaveBeenCalled();
    expect(document.title).toBe('2つ目のシナリオ｜Seflo');
  });

  it('見つからないシナリオの URL では、一覧に案内を添える。カードを選べば案内は消える', async () => {
    window.location.hash = '#/scenario/nothing';
    render(<App loadResult={twoScenarios()} />);
    const notice = '指定されたシナリオが見つかりませんでした。下の一覧から選んでください。';
    expect(listHeading()).toBeInTheDocument();
    expect(screen.getByText(notice)).toBeInTheDocument();

    openCard('2つ目のシナリオ');
    await screen.findByRole('heading', { level: 2, name: '2つ目のシナリオ' });
    fireEvent.click(screen.getByRole('link', { name: 'シナリオ一覧' }));
    await waitFor(() => expect(listHeading()).toBeInTheDocument());
    expect(screen.queryByText(notice)).not.toBeInTheDocument();
  });
});

describe('同梱のシナリオ（一覧と、中継型のフィッシングとパスキー：ADR-016）', () => {
  const RELAY_TITLE = '中継型のフィッシングとパスキー';
  /** 攻撃の流れのステップ数（偽メール → 入力 → 中継 → 通行証を写し取る → 入り込む → 持ち出す） */
  const RELAY_STEPS = 6;
  /** 勝敗を決めるステップ（3つ目：偽サイトが本物へ中継する） */
  const RELAY_DECISIVE = 3;

  beforeEach(() => {
    vi.spyOn(window, 'scrollTo').mockImplementation(() => {});
  });

  /** 同梱のデータで開き、一覧から2つ目のシナリオを開く */
  async function openRelay() {
    render(<App />);
    fireEvent.click(screen.getByRole('link', { name: RELAY_TITLE }));
    await screen.findByRole('heading', { level: 2, name: RELAY_TITLE });
  }

  /** 攻撃を最後まで見て防御配置へ進み、指定の防御で検証を始め、再生できる最後のステップまで進める */
  function verifyRelayWith(defense: RegExp) {
    clickNext(RELAY_STEPS - 1);
    click('防御を配置へ');
    fireEvent.click(screen.getByRole('radio', { name: defense }));
    click('防御を検証');
    for (let count = 0; count < RELAY_STEPS; count += 1) {
      const next = screen.getByRole('button', { name: '進む' });
      if ((next as HTMLButtonElement).disabled) return;
      fireEvent.click(next);
    }
    throw new Error('「進む」が押せなくならないまま、ステップの数を超えました');
  }

  it('同梱のデータでは一覧を出し、order の順（1つ目のシナリオの次）に並べる', () => {
    render(<App />);
    const items = within(screen.getByRole('list')).getAllByRole('listitem');
    expect(items.map((item) => within(item).getByRole('link').textContent)).toEqual([
      'フィッシング詐欺と多要素認証（MFA）',
      RELAY_TITLE,
      '差出人を偽るメールと送信元の認証',
      '偽の Wi-Fi の盗み見と通信の暗号化',
      'SQLインジェクションとプレースホルダ',
      'ランサムウェアと切り離したバックアップ',
      'DDoS 攻撃と CDN',
    ]);
  });

  it('攻撃は6ステップで、偽サイトが間に入り、最後に持ち出されるまで見せる', async () => {
    await openRelay();
    expect(screen.getByText(`ステップ 1 / ${RELAY_STEPS}`)).toBeInTheDocument();
    expect(nodeButton('偽サイト')).toBeInTheDocument();
    clickNext(RELAY_DECISIVE - 1);
    expect(caption()).toHaveTextContent('偽サイトが、入力をその場で本物へ送り、ログインが通ってしまいます！');
    await waitFor(() => expect(nodeButton('本物のサービス')).toHaveAttribute('data-status', 'danger'));
    clickNext(RELAY_STEPS - RELAY_DECISIVE);
    expect(caption()).toHaveTextContent('入り込んだ攻撃者が、メールや共有の書類を外へ持ち出します。');
    expect(await screen.findByRole('heading', { name: 'なぜ引っかかってしまうのか' })).toBeInTheDocument();
  });

  it('偽サイトに届いても、偽サイトは揺れない（攻撃する側として扱う）', async () => {
    await openRelay();
    clickNext(1);
    // パスワードが偽サイトに着いたのを待ってから確かめる（着く前は、どちらにしても揺れないため）
    await waitFor(() => expect(stage().querySelector('[data-progress]')).toHaveAttribute('data-progress', 'arrived'));
    expect(nodeButton('偽サイト')).toHaveAttribute('data-status', 'danger');
    expect(stage().querySelector('[data-shake]')).toBeNull();
    expect(stage().querySelector('[data-impact="damaged"]')).toBeNull();
  });

  it('防御の選択肢は3つ（スマホでの承認・パスキー・確認コード）', async () => {
    await openRelay();
    clickNext(RELAY_STEPS - 1);
    click('防御を配置へ');
    expect(screen.getAllByRole('radio')).toHaveLength(3);
    for (const name of [/スマホでの承認/, /パスキー/, /確認コード（SMS など）/]) {
      expect(screen.getByRole('radio', { name })).toBeInTheDocument();
    }
  });

  it('パスキー：中継のステップで止まり、成功の結果と「なぜパスキーで防げたのか」を出し、一覧に目印が付く', async () => {
    await openRelay();
    verifyRelayWith(/パスキー/);
    expect(screen.getByText(`ステップ ${RELAY_DECISIVE} / ${RELAY_STEPS}`)).toBeInTheDocument();
    expect(caption()).toHaveTextContent('パスキーは偽サイトのアドレスでは働かず、ログインできずに止まりました！');
    const result = await screen.findByRole('status');
    expect(result).toHaveTextContent('防御成功！シナリオクリア');
    expect(nodeButton('本物のサービス')).toHaveAttribute('data-status', 'protected');
    expect(nodeButton('偽サイト')).toHaveAttribute('data-status', 'protected');
    expect(screen.getByRole('heading', { name: 'なぜパスキーで防げたのか' })).toBeInTheDocument();
    await expectClearedRecord('relay-phishing-passkey');

    fireEvent.click(screen.getByRole('link', { name: 'シナリオ一覧' }));
    await waitFor(() =>
      expect(
        within(document.querySelector<HTMLElement>('[data-scenario-card="relay-phishing-passkey"]')!).getByText('クリア済み'),
      ).toBeInTheDocument(),
    );
  });

  it.each([
    [/スマホでの承認/, '社員は自分のログインだと思って承認します'],
    [/確認コード（SMS など）/, '社員はそのコードを、目の前の偽サイトの画面に入力します'],
  ])('%s：すり抜けて持ち出しまで進み、失敗の結果とその理由を出す（防げた理由は出さない）', async (defense, reason) => {
    await openRelay();
    verifyRelayWith(defense);
    expect(screen.getByText(`ステップ ${RELAY_STEPS} / ${RELAY_STEPS}`)).toBeInTheDocument();
    const result = await screen.findByRole('status');
    expect(result).toHaveTextContent('防御失敗…攻撃を防げませんでした');
    expect(result).toHaveTextContent(reason);
    expect(slotButton()).toHaveAttribute('data-status', 'danger');
    expect(screen.queryByRole('heading', { name: /^なぜ.*で防げたのか$/ })).not.toBeInTheDocument();
    expect(window.localStorage.getItem(PROGRESS_STORAGE_KEY)).toBeNull();
  });

  it.each([
    [/スマホでの承認/, 'push_approval', 'なぜスマホで承認したのに入られたの？', '疑わずに承認'],
    [/確認コード（SMS など）/, 'one_time_code', 'なぜ確認コードを入れたのに入られたの？', 'すぐ本物へ'],
  ])(
    '%s：失敗したら、結果パネルの下に、防げなかった理由を閉じた欄で出す（ADR-016）',
    async (defense, optionId, summary, thirdStep) => {
      await openRelay();
      verifyRelayWith(defense);
      const result = await screen.findByRole('status');
      const details = document.querySelector<HTMLElement>(`details[data-failure-detail="${optionId}"]`);
      if (!details) throw new Error('防げなかった理由の欄がありません');
      // はじめは閉じている。読み上げの通知（結果パネル）の外に置く
      expect(details).not.toHaveAttribute('open');
      expect(result).not.toContainElement(details);
      expect(within(details).getByText(summary).tagName).toBe('SUMMARY');
      const steps = within(details).getAllByRole('listitem');
      expect(steps).toHaveLength(4);
      expect(steps[2]).toHaveTextContent(`段階3${thirdStep}：`);
      expect(steps[3]).toHaveTextContent('通行証は偽サイトへ：');
      // 誤答で答えを見せない（正解のパーツの名前を出さない）
      expect(details).not.toHaveTextContent('パスキー');
      // 結果パネルのすぐ後ろに並ぶ
      expect(result.nextElementSibling).toBe(details);
      fireEvent.click(within(details).getByText(summary));
      expect(details).toHaveAttribute('open');
      // 勝敗を決めるステップ（3つ目）へ戻ると、解説文は不正解の防御のときの文になる
      click('戻る');
      click('戻る');
      click('戻る');
      expect(screen.getByText(`ステップ ${RELAY_DECISIVE} / ${RELAY_STEPS}`)).toBeInTheDocument();
      expect(caption()).toHaveTextContent('偽サイトは本人確認まで社員に済ませさせ、その結果ごと本物へ送ってログインします！');
    },
  );

  it('パスキーで成功したとき・再挑戦で防御配置へ戻ったときは、防げなかった理由の欄を出さない', async () => {
    await openRelay();
    verifyRelayWith(/スマホでの承認/);
    await screen.findByRole('status');
    expect(document.querySelector('details[data-failure-detail]')).not.toBeNull();
    click('再挑戦');
    expect(document.querySelector('details[data-failure-detail]')).toBeNull();
    fireEvent.click(screen.getByRole('radio', { name: /パスキー/ }));
    click('防御を検証');
    for (let count = 1; count < RELAY_DECISIVE; count += 1) clickNext(1);
    expect(await screen.findByRole('status')).toHaveTextContent('防御成功');
    expect(document.querySelector('details[data-failure-detail]')).toBeNull();
  });
});

describe('同梱のシナリオ：差出人を偽るメールと送信元の認証（ADR-017）', () => {
  const TITLE = '差出人を偽るメールと送信元の認証';
  /** 攻撃の流れのステップ数（偽メールがメールサーバーに届く → 社員へ配られる → 振り込む） */
  const STEPS = 3;
  const SENDER_AUTH = /送信元の認証（SPF・DKIM・DMARC）/;

  beforeEach(() => {
    vi.spyOn(window, 'scrollTo').mockImplementation(() => {});
  });

  /** 同梱のデータで開き、一覧から3つ目のシナリオを開く */
  async function openSenderAuth() {
    render(<App />);
    fireEvent.click(screen.getByRole('link', { name: TITLE }));
    await screen.findByRole('heading', { level: 2, name: TITLE });
  }

  /** 攻撃を最後まで見て防御配置へ進み、指定の防御で検証を始める（ステップ1のまま） */
  function startVerifyWith(defense: RegExp) {
    clickNext(STEPS - 1);
    click('防御を配置へ');
    fireEvent.click(screen.getByRole('radio', { name: defense }));
    click('防御を検証');
  }

  /** 指定の防御で検証し、再生できる最後のステップまで進める */
  function verifySenderAuthWith(defense: RegExp) {
    startVerifyWith(defense);
    for (let count = 0; count < STEPS; count += 1) {
      const next = screen.getByRole('button', { name: '進む' });
      if ((next as HTMLButtonElement).disabled) return;
      fireEvent.click(next);
    }
    throw new Error('「進む」が押せなくならないまま、ステップの数を超えました');
  }

  it('攻撃は3ステップ：偽メールはまずメールサーバーを通って社員へ配られ、最後にお金が攻撃者へ渡る', async () => {
    await openSenderAuth();
    expect(screen.getByText(`ステップ 1 / ${STEPS}`)).toBeInTheDocument();
    clickNext(1);
    expect(caption()).toHaveTextContent('偽メールは、いつもの取引先からのメールとして、経理の社員の受信箱に届きます。');
    await waitFor(() => expect(nodeButton('経理のPC')).toHaveAttribute('data-status', 'danger'));
    // 偽メールを通してしまったメールサーバーも、被害の状態のまま残る
    expect(nodeButton('会社のメールサーバー')).toHaveAttribute('data-status', 'danger');
    clickNext(1);
    expect(caption()).toHaveTextContent('社員は疑わずに新しい口座へ振り込み、代金は攻撃者の手に渡ってしまいます。');
    expect(stage().querySelector('[data-asset="payment"]')).not.toBeNull();
    const lure = await screen.findByRole('region', { name: 'なぜ引っかかってしまうのか' });
    // 文だけで頼むメールなので、見本にボタンとリンク先の行を出さない
    expect(within(lure).getByText('振込先口座変更のお願い')).toBeInTheDocument();
    expect(within(lure).queryByText(/ボタンのリンク先/)).not.toBeInTheDocument();
  });

  it('防御の選択肢は3つ（ウイルス検査・送信元の認証・暗号化）', async () => {
    await openSenderAuth();
    clickNext(STEPS - 1);
    click('防御を配置へ');
    expect(screen.getAllByRole('radio')).toHaveLength(3);
    for (const name of [/添付ファイルのウイルス検査/, SENDER_AUTH, /通信の暗号化（TLS）/]) {
      expect(screen.getByRole('radio', { name })).toBeInTheDocument();
    }
  });

  it('送信元の認証：1つ目で止まり、偽メールが着いてから成功の結果と「なぜ〜で防げたのか」を出す', async () => {
    await openSenderAuth();
    startVerifyWith(SENDER_AUTH);
    // 勝敗を決めるステップが1つ目なので、検証を始めた時点で再生できる最後のステップにいる
    expect(screen.getByText(`ステップ 1 / ${STEPS}`)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: '進む' })).toBeDisabled();
    expect(caption()).toHaveTextContent('送ってきたサーバーが取引先のものではなく、メールサーバーが受け取りを断りました！');
    // 同じ描画の中ではまだ偽メールが着いていないため、結果を出さない（演出を隠さない）
    expect(screen.queryByRole('status')).not.toBeInTheDocument();

    const result = await screen.findByRole('status');
    expect(result).toHaveTextContent('防御成功！シナリオクリア');
    expect(nodeButton('会社のメールサーバー')).toHaveAttribute('data-status', 'protected');
    expect(nodeButton('攻撃者')).toHaveAttribute('data-status', 'protected');
    // 偽メールは社員まで届かない
    expect(nodeButton('経理のPC')).toHaveAttribute('data-status', 'normal');
    expect(stage().querySelector('[data-asset="payment"]')).toBeNull();
    const panel = screen.getByRole('region', { name: 'なぜ送信元の認証（SPF・DKIM・DMARC）で防げたのか' });
    const detail = panel.querySelector('details[data-caution-detail]');
    expect(detail).not.toHaveAttribute('open');
    expect(detail).toHaveTextContent('なぜ送信元の認証でも気を付けるの？');
    expect(document.querySelector('details[data-failure-detail]')).toBeNull();
    await expectClearedRecord('spoofed-sender-auth');
  });

  it('誤答で1つ目をすり抜けても、振込を見るまでは結果を出さない', async () => {
    await openSenderAuth();
    startVerifyWith(/通信の暗号化（TLS）/);
    expect(caption()).toHaveTextContent('差出人の欄が偽物でも、この守りは確かめません。偽メールはメールサーバーを通ります！');
    await waitFor(() => expect(slotButton()).toHaveAttribute('data-status', 'danger'));
    expect(nodeButton('会社のメールサーバー')).toHaveAttribute('data-status', 'danger');
    expect(screen.getByRole('button', { name: '進む' })).toBeEnabled();
    expect(screen.queryByRole('status')).not.toBeInTheDocument();
  });

  it.each([
    [/添付ファイルのウイルス検査/, 'virus_scan', 'なぜウイルス検査をしたのに届いたの？', 'ウイルス検査が調べるものがなく'],
    [/通信の暗号化（TLS）/, 'tls_encryption', 'なぜ暗号化していたのに届いたの？', '暗号化が守るのは、メールを送る途中の道です'],
  ])('%s：振込まで進み、失敗の結果とその理由、防げなかった理由の閉じた欄を出す', async (defense, optionId, summary, reason) => {
    await openSenderAuth();
    verifySenderAuthWith(defense);
    expect(screen.getByText(`ステップ ${STEPS} / ${STEPS}`)).toBeInTheDocument();
    const result = await screen.findByRole('status');
    expect(result).toHaveTextContent('防御失敗…攻撃を防げませんでした');
    expect(result).toHaveTextContent(reason);
    expect(slotButton()).toHaveAttribute('data-status', 'danger');
    expect(screen.queryByRole('heading', { name: /^なぜ.*で防げたのか$/ })).not.toBeInTheDocument();
    const details = document.querySelector<HTMLElement>(`details[data-failure-detail="${optionId}"]`);
    if (!details) throw new Error('防げなかった理由の欄がありません');
    expect(details).not.toHaveAttribute('open');
    expect(within(details).getByText(summary).tagName).toBe('SUMMARY');
    expect(within(details).getAllByRole('listitem', { hidden: true })).toHaveLength(4);
    // 誤答で答えを見せない（正解のパーツの名前を出さない）
    expect(details).not.toHaveTextContent('送信元の認証');
    expect(result.nextElementSibling).toBe(details);
    expect(window.localStorage.getItem(PROGRESS_STORAGE_KEY)).toBeNull();
  });
});

describe('同梱のシナリオ：偽の Wi-Fi の盗み見と通信の暗号化（ADR-018）', () => {
  const TITLE = '偽の Wi-Fi の盗み見と通信の暗号化';
  /** 攻撃の流れのステップ数（偽の Wi-Fi を通る → 攻撃者へ送る → 不正にログイン → 持ち出す） */
  const STEPS = 4;
  const TLS = /通信の暗号化（TLS）/;

  beforeEach(() => {
    vi.spyOn(window, 'scrollTo').mockImplementation(() => {});
  });

  /** 同梱のデータで開き、一覧から4つ目のシナリオを開く */
  async function openFakeWifi() {
    render(<App />);
    fireEvent.click(screen.getByRole('link', { name: TITLE }));
    await screen.findByRole('heading', { level: 2, name: TITLE });
  }

  /** 攻撃を最後まで見て防御配置へ進み、指定の防御で検証を始める（ステップ1のまま） */
  function startVerifyWith(defense: RegExp) {
    clickNext(STEPS - 1);
    click('防御を配置へ');
    fireEvent.click(screen.getByRole('radio', { name: defense }));
    click('防御を検証');
  }

  /** 指定の防御で検証し、再生できる最後のステップまで進める */
  function verifyFakeWifiWith(defense: RegExp) {
    startVerifyWith(defense);
    for (let count = 0; count < STEPS; count += 1) {
      const next = screen.getByRole('button', { name: '進む' });
      if ((next as HTMLButtonElement).disabled) return;
      fireEvent.click(next);
    }
    throw new Error('「進む」が押せなくならないまま、ステップの数を超えました');
  }

  it('攻撃は4ステップ：通信が偽の Wi-Fi を通り、盗み見た ID とパスワードで入られ、情報が持ち出される', async () => {
    await openFakeWifi();
    expect(screen.getByText(`ステップ 1 / ${STEPS}`)).toBeInTheDocument();
    click('再生');
    await waitFor(() => expect(stage().querySelector('[data-progress]')).toHaveAttribute('data-progress', 'arrived'));
    // 着いた場面で止めて確かめる（自動再生で次のステップへ進ませない）
    click('一時停止');
    expect(screen.getByText(`ステップ 1 / ${STEPS}`)).toBeInTheDocument();
    // ID とパスワードを盗み見られた社員のPCは被害。偽の Wi-Fi は攻撃する側なので、届いても揺れない（ADR-016）
    expect(nodeButton('社員のPC')).toHaveAttribute('data-status', 'danger');
    expect(nodeButton('偽の Wi-Fi')).toHaveAttribute('data-status', 'danger');
    expect(stage().querySelector('[data-shake]')).toBeNull();
    clickNext(1);
    expect(caption()).toHaveTextContent('偽の Wi-Fi は、読み取った ID とパスワードを攻撃者へ送ります。');
    clickNext(1);
    await waitFor(() => expect(nodeButton('会社の業務システム')).toHaveAttribute('data-status', 'danger'));
    clickNext(1);
    expect(caption()).toHaveTextContent('業務システムに入っていた取引先や顧客の情報が、攻撃者に持ち出されてしまいます。');
    expect(stage().querySelector('[data-asset="leaked_data"]')).not.toBeNull();
    // 手口のふりかえりは、偽メールの見本を付けず、理由だけを並べる
    const lure = await screen.findByRole('region', { name: 'なぜ引っかかってしまうのか' });
    expect(within(lure).getByText('この攻撃がうまくいってしまう理由を、番号で示しました。')).toBeInTheDocument();
    expect(lure.querySelector('[data-lure-mail]')).toBeNull();
    expect(within(lure).getAllByRole('listitem')).toHaveLength(3);
  });

  it('防御の選択肢は3つ（鍵マークの付いた Wi-Fi・定期的なパスワード変更・暗号化）', async () => {
    await openFakeWifi();
    clickNext(STEPS - 1);
    click('防御を配置へ');
    expect(screen.getAllByRole('radio')).toHaveLength(3);
    for (const name of [/鍵マークの付いた Wi-Fi を選ぶ/, /定期的なパスワード変更/, TLS]) {
      expect(screen.getByRole('radio', { name })).toBeInTheDocument();
    }
  });

  it('暗号化：1つ目で止まり、偽の Wi-Fi は「阻止された」、社員のPCと業務システムは無事のまま成功の結果を出す', async () => {
    await openFakeWifi();
    startVerifyWith(TLS);
    // 勝敗を決めるステップが1つ目なので、検証を始めた時点で再生できる最後のステップにいる
    expect(screen.getByText(`ステップ 1 / ${STEPS}`)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: '進む' })).toBeDisabled();
    expect(caption()).toHaveTextContent('通信は暗号のまま！偽の Wi-Fi は、ID とパスワードを読めませんでした！');
    expect(screen.queryByRole('status')).not.toBeInTheDocument();

    const result = await screen.findByRole('status');
    expect(result).toHaveTextContent('防御成功！シナリオクリア');
    // 防御スロットが守るのは攻撃する側のノードの手前。届いた先（偽の Wi-Fi）と攻撃者は「阻止された」になる
    expect(nodeButton('偽の Wi-Fi')).toHaveAttribute('data-status', 'protected');
    expect(nodeButton('攻撃者')).toHaveAttribute('data-status', 'protected');
    expect(slotButton()).toHaveAttribute('data-status', 'protected');
    // 中身を読まれていないので、社員のPCは被害にならず、業務システムにも入られない
    expect(nodeButton('社員のPC')).toHaveAttribute('data-status', 'normal');
    expect(nodeButton('会社の業務システム')).toHaveAttribute('data-status', 'normal');
    expect(stage().querySelector('[data-asset="leaked_data"]')).toBeNull();
    const panel = screen.getByRole('region', { name: 'なぜ通信の暗号化（TLS）で防げたのか' });
    const detail = panel.querySelector('details[data-caution-detail]');
    expect(detail).not.toHaveAttribute('open');
    expect(detail).toHaveTextContent('なぜ暗号化されていても気を付けるの？');
    expect(document.querySelector('details[data-failure-detail]')).toBeNull();
    await expectClearedRecord('fake-wifi-tls');
  });

  it('誤答で1つ目をすり抜けても、持ち出しを見るまでは結果を出さない', async () => {
    await openFakeWifi();
    startVerifyWith(/鍵マークの付いた Wi-Fi を選ぶ/);
    expect(caption()).toHaveTextContent('この守りでは、偽の Wi-Fi の機器が中身をのぞけます。ID とパスワードが読まれます！');
    await waitFor(() => expect(slotButton()).toHaveAttribute('data-status', 'danger'));
    expect(nodeButton('社員のPC')).toHaveAttribute('data-status', 'danger');
    expect(screen.getByRole('button', { name: '進む' })).toBeEnabled();
    expect(screen.queryByRole('status')).not.toBeInTheDocument();
  });

  it.each([
    [/鍵マークの付いた Wi-Fi を選ぶ/, 'wifi_key', 'なぜ鍵マークの Wi-Fi でも盗まれたの？', '偽の Wi-Fi にも鍵マークは付けられます'],
    [/定期的なパスワード変更/, 'password_change', 'なぜパスワードを変えていたのに入られたの？', 'その場ですぐに使います'],
  ])('%s：持ち出しまで進み、失敗の結果とその理由、防げなかった理由の閉じた欄を出す', async (defense, optionId, summary, reason) => {
    await openFakeWifi();
    verifyFakeWifiWith(defense);
    expect(screen.getByText(`ステップ ${STEPS} / ${STEPS}`)).toBeInTheDocument();
    const result = await screen.findByRole('status');
    expect(result).toHaveTextContent('防御失敗…攻撃を防げませんでした');
    expect(result).toHaveTextContent(reason);
    expect(slotButton()).toHaveAttribute('data-status', 'danger');
    expect(nodeButton('会社の業務システム')).toHaveAttribute('data-status', 'danger');
    expect(screen.queryByRole('heading', { name: /^なぜ.*で防げたのか$/ })).not.toBeInTheDocument();
    const details = document.querySelector<HTMLElement>(`details[data-failure-detail="${optionId}"]`);
    if (!details) throw new Error('防げなかった理由の欄がありません');
    expect(details).not.toHaveAttribute('open');
    expect(within(details).getByText(summary).tagName).toBe('SUMMARY');
    expect(within(details).getAllByRole('listitem', { hidden: true })).toHaveLength(4);
    // 誤答で答えを見せない（正解のパーツの名前を出さない）
    expect(details).not.toHaveTextContent('通信の暗号化');
    expect(details).not.toHaveTextContent('TLS');
    expect(result.nextElementSibling).toBe(details);
    expect(window.localStorage.getItem(PROGRESS_STORAGE_KEY)).toBeNull();
  });
});

describe('同梱のシナリオ：SQLインジェクションとプレースホルダ（ADR-019）', () => {
  const TITLE = 'SQLインジェクションとプレースホルダ';
  /** 攻撃の流れのステップ数（検索欄に打つ → 命令文につなげて送る → 会員の情報を返す → 画面に出す） */
  const STEPS = 4;
  const PLACEHOLDER = /命令と入力を分ける（プレースホルダ）/;

  beforeEach(() => {
    vi.spyOn(window, 'scrollTo').mockImplementation(() => {});
  });

  /** 同梱のデータで開き、一覧から5つ目のシナリオを開く */
  async function openSqlInjection() {
    render(<App />);
    fireEvent.click(screen.getByRole('link', { name: TITLE }));
    await screen.findByRole('heading', { level: 2, name: TITLE });
  }

  /** 攻撃を最後まで見て防御配置へ進み、指定の防御で検証を始める（ステップ1のまま） */
  function startVerifyWith(defense: RegExp) {
    clickNext(STEPS - 1);
    click('防御を配置へ');
    fireEvent.click(screen.getByRole('radio', { name: defense }));
    click('防御を検証');
  }

  it('攻撃は4ステップ：届いただけの1つ目では被害にせず、命令文につなげて送った2つ目から被害になる', async () => {
    await openSqlInjection();
    expect(screen.getByText(`ステップ 1 / ${STEPS}`)).toBeInTheDocument();
    click('再生');
    await waitFor(() => expect(stage().querySelector('[data-progress]')).toHaveAttribute('data-progress', 'arrived'));
    // 着いた場面で止めて確かめる（自動再生で次のステップへ進ませない）
    click('一時停止');
    expect(screen.getByText(`ステップ 1 / ${STEPS}`)).toBeInTheDocument();
    // 攻撃の入力が届いただけで、まだ何も起きていない。通販サイトは被害にせず、揺れも出さない（ADR-019）
    expect(nodeButton('通販サイト')).toHaveAttribute('data-status', 'normal');
    expect(nodeButton('攻撃者')).toHaveAttribute('data-status', 'danger');
    expect(stage().querySelector('[data-shake]')).toBeNull();
    clickNext(1);
    expect(caption()).toHaveTextContent('通販サイトは、入力をそのまま命令文につなげて、データベースへ送ります。');
    await waitFor(() => expect(nodeButton('データベース')).toHaveAttribute('data-status', 'danger'));
    expect(nodeButton('通販サイト')).toHaveAttribute('data-status', 'danger');
    clickNext(1);
    expect(caption()).toHaveTextContent('データベースは命令のとおりに、会員全員の名前や住所を探して、通販サイトへ返します。');
    clickNext(1);
    expect(caption()).toHaveTextContent('会員の情報が、攻撃者に抜き出されました。');
    expect(stage().querySelector('[data-asset="leaked_data"]')).not.toBeNull();
    // 手口のふりかえりは、偽メールの見本を付けず、理由だけを並べる
    const lure = await screen.findByRole('region', { name: 'なぜ引っかかってしまうのか' });
    expect(lure.querySelector('[data-lure-mail]')).toBeNull();
    // 人をだます手口ではないため、案内文は「だます」と言わない（ADR-021）
    expect(within(lure).getByText('この攻撃がうまくいってしまう理由を、番号で示しました。')).toBeInTheDocument();
    expect(within(lure).getAllByRole('listitem')).toHaveLength(3);
  });

  it('防御の選択肢は3つ（ファイアウォール・命令と入力を分ける・暗号化）。WAF は選択肢に入れない', async () => {
    await openSqlInjection();
    clickNext(STEPS - 1);
    click('防御を配置へ');
    expect(screen.getAllByRole('radio')).toHaveLength(3);
    for (const name of [/ファイアウォール/, PLACEHOLDER, /通信の暗号化（TLS）/]) {
      expect(screen.getByRole('radio', { name })).toBeInTheDocument();
    }
    expect(screen.queryByRole('radio', { name: /WAF/ })).not.toBeInTheDocument();
  });

  it('命令と入力を分ける：2つ目で止まり、通販サイトは無事のまま、WAF の説明を閉じた欄で添えて成功の結果を出す', async () => {
    await openSqlInjection();
    startVerifyWith(PLACEHOLDER);
    // 1つ目（届いただけ）は、検証でも被害にしない
    await waitFor(() => expect(stage().querySelector('[data-progress]')).toHaveAttribute('data-progress', 'arrived'));
    expect(nodeButton('通販サイト')).toHaveAttribute('data-status', 'normal');
    clickNext(1);
    expect(screen.getByText(`ステップ 2 / ${STEPS}`)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: '進む' })).toBeDisabled();
    expect(caption()).toHaveTextContent('入力は、ただの文字のまま！混ぜた命令は動かず、会員の情報は守られました！');

    const result = await screen.findByRole('status');
    expect(result).toHaveTextContent('防御成功！シナリオクリア');
    expect(nodeButton('データベース')).toHaveAttribute('data-status', 'protected');
    expect(nodeButton('攻撃者')).toHaveAttribute('data-status', 'protected');
    expect(slotButton()).toHaveAttribute('data-status', 'protected');
    // 守れたのに通販サイトが赤いまま残らない（ADR-019）
    expect(nodeButton('通販サイト')).toHaveAttribute('data-status', 'normal');
    expect(stage().querySelector('[data-asset="leaked_data"]')).toBeNull();
    const panel = screen.getByRole('region', { name: 'なぜ命令と入力を分ける（プレースホルダ）で防げたのか' });
    const detail = panel.querySelector<HTMLElement>('details[data-caution-detail]');
    if (!detail) throw new Error('気を付けることの詳しい説明の欄がありません');
    expect(detail).not.toHaveAttribute('open');
    expect(within(detail).getByText('WAF があれば、書き方を直さなくてよいの？').tagName).toBe('SUMMARY');
    expect(within(detail).getAllByRole('listitem', { hidden: true })).toHaveLength(4);
    expect(detail).toHaveTextContent('WAF（Web アプリケーションファイアウォール）');
    expect(detail).toHaveTextContent('書き方を直すことの代わりにはなりません');
    expect(document.querySelector('details[data-failure-detail]')).toBeNull();
    await expectClearedRecord('sql-injection-placeholder');
  });

  it('誤答で2つ目をすり抜けても、抜き出しを見るまでは結果を出さない', async () => {
    await openSqlInjection();
    startVerifyWith(/ファイアウォール/);
    clickNext(1);
    expect(caption()).toHaveTextContent('この守りでは、入力が命令文に混ざったままです。混ぜた命令が、そのまま動きます！');
    await waitFor(() => expect(slotButton()).toHaveAttribute('data-status', 'danger'));
    expect(nodeButton('通販サイト')).toHaveAttribute('data-status', 'danger');
    expect(nodeButton('データベース')).toHaveAttribute('data-status', 'danger');
    expect(screen.getByRole('button', { name: '進む' })).toBeEnabled();
    expect(screen.queryByRole('status')).not.toBeInTheDocument();
  });

  it.each([
    [/ファイアウォール/, 'firewall', 'なぜファイアウォールがあったのに抜き出されたの？', 'Web の通り道を開けておく必要があります'],
    [/通信の暗号化（TLS）/, 'tls_encryption', 'なぜ暗号化していたのに抜き出されたの？', '守れるのは運ぶ途中だけです'],
  ])('%s：抜き出しまで進み、失敗の結果とその理由、防げなかった理由の閉じた欄を出す', async (defense, optionId, summary, reason) => {
    await openSqlInjection();
    startVerifyWith(defense);
    clickNext(STEPS - 1);
    expect(screen.getByText(`ステップ ${STEPS} / ${STEPS}`)).toBeInTheDocument();
    const result = await screen.findByRole('status');
    expect(result).toHaveTextContent('防御失敗…攻撃を防げませんでした');
    expect(result).toHaveTextContent(reason);
    expect(slotButton()).toHaveAttribute('data-status', 'danger');
    expect(nodeButton('データベース')).toHaveAttribute('data-status', 'danger');
    expect(screen.queryByRole('heading', { name: /^なぜ.*で防げたのか$/ })).not.toBeInTheDocument();
    const details = document.querySelector<HTMLElement>(`details[data-failure-detail="${optionId}"]`);
    if (!details) throw new Error('防げなかった理由の欄がありません');
    expect(details).not.toHaveAttribute('open');
    expect(within(details).getByText(summary).tagName).toBe('SUMMARY');
    expect(within(details).getAllByRole('listitem', { hidden: true })).toHaveLength(4);
    // 誤答で答えを見せない（正解のパーツの名前を出さない）
    expect(details).not.toHaveTextContent('命令と入力を分ける');
    expect(details).not.toHaveTextContent('プレースホルダ');
    expect(result.nextElementSibling).toBe(details);
    expect(window.localStorage.getItem(PROGRESS_STORAGE_KEY)).toBeNull();
  });

  it('ファイアウォールの欄では、名前の似た WAF が別の仕組みであることを添える', async () => {
    await openSqlInjection();
    startVerifyWith(/ファイアウォール/);
    clickNext(STEPS - 1);
    await screen.findByRole('status');
    expect(document.querySelector('details[data-failure-detail="firewall"]')).toHaveTextContent(
      '名前の似た WAF（Web アプリケーションファイアウォール）は、通信の中身まで調べる、別の仕組みです。',
    );
  });
});

describe('同梱のシナリオ：ランサムウェアと切り離したバックアップ（ADR-020）', () => {
  const TITLE = 'ランサムウェアと切り離したバックアップ';
  /** 攻撃の流れのステップ数（入口から入る → 持ち出す → 暗号化 → バックアップも暗号化 → 脅迫文）。守れたときも同じ数 */
  const STEPS = 5;
  /** 勝敗を決めるステップ（4つ目：ファイルサーバー → バックアップ） */
  const DECISIVE = 4;
  const OFFLINE = /ネットワークから切り離したバックアップ/;

  beforeEach(() => {
    vi.spyOn(window, 'scrollTo').mockImplementation(() => {});
  });

  /** 同梱のデータで開き、一覧から6つ目のシナリオを開く */
  async function openRansomware() {
    render(<App />);
    fireEvent.click(screen.getByRole('link', { name: TITLE }));
    await screen.findByRole('heading', { level: 2, name: TITLE });
  }

  /** 攻撃を最後まで見て防御配置へ進み、指定の防御で検証を始める（ステップ1のまま） */
  function startVerifyWith(defense: RegExp) {
    clickNext(STEPS - 1);
    click('防御を配置へ');
    fireEvent.click(screen.getByRole('radio', { name: defense }));
    click('防御を検証');
  }

  it('攻撃は5ステップ：持ち出し（2つ目）ではファイルサーバーの見た目は変わらず、3つ目で暗号化され、脅迫文で終わる', async () => {
    await openRansomware();
    expect(screen.getByText(`ステップ 1 / ${STEPS}`)).toBeInTheDocument();
    click('再生');
    await waitFor(() => expect(nodeButton('VPN機器')).toHaveAttribute('data-status', 'danger'));
    click('一時停止');
    clickNext(1);
    expect(caption()).toHaveTextContent('ファイルサーバーの情報を、気付かれないように外へ持ち出します。');
    await waitFor(() => expect(stage().querySelector('[data-progress]')).toHaveAttribute('data-progress', 'arrived'));
    // 持ち出されても、ファイルは今までどおり開ける（気付けない）。揺れも警告の輪も出さない
    expect(nodeButton('ファイルサーバー')).toHaveAttribute('data-status', 'normal');
    expect(stage().querySelector('[data-shake]')).toBeNull();
    clickNext(1);
    expect(caption()).toHaveTextContent('ファイルサーバーのファイルを暗号化します。');
    await waitFor(() => expect(nodeButton('ファイルサーバー')).toHaveAttribute('data-status', 'danger'));
    clickNext(1);
    await waitFor(() => expect(nodeButton('バックアップ')).toHaveAttribute('data-status', 'danger'));
    clickNext(1);
    expect(screen.getByText(`ステップ ${STEPS} / ${STEPS}`)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: '進む' })).toBeDisabled();
    expect(stage().querySelector('[data-asset="ransom_note"]')).not.toBeNull();
    // 攻撃フェーズでは、元に戻す場面を見せない
    expect(stage().querySelector('[data-asset="restored_data"]')).toBeNull();
    const lure = await screen.findByRole('region', { name: 'なぜ引っかかってしまうのか' });
    expect(lure.querySelector('[data-lure-mail]')).toBeNull();
    // 人をだます手口ではないため、案内文は「だます」と言わない（ADR-021）
    expect(within(lure).getByText('この攻撃がうまくいってしまう理由を、番号で示しました。')).toBeInTheDocument();
    expect(within(lure).getAllByRole('listitem')).toHaveLength(4);
    expect(lure).toHaveTextContent('約3分の2は、VPN 機器でした');
  });

  it('防御の選択肢は3つ（切り離したバックアップ・毎日のバックアップ・クラウドと同期するフォルダ）', async () => {
    await openRansomware();
    clickNext(STEPS - 1);
    click('防御を配置へ');
    expect(screen.getAllByRole('radio')).toHaveLength(3);
    for (const name of [OFFLINE, /毎日のバックアップ/, /クラウドと同期するフォルダ/]) {
      expect(screen.getByRole('radio', { name })).toBeInTheDocument();
    }
  });

  it('切り離したバックアップ：4つ目で止め、元に戻す場面を見てから成功の結果を出す。VPN機器は被害のまま残る', async () => {
    await openRansomware();
    startVerifyWith(OFFLINE);
    clickNext(DECISIVE - 1);
    expect(screen.getByText(`ステップ ${DECISIVE} / ${STEPS}`)).toBeInTheDocument();
    expect(caption()).toHaveTextContent('バックアップには届きません！控えのファイルは、暗号化されずに残りました！');
    await waitFor(() => expect(nodeButton('バックアップ')).toHaveAttribute('data-status', 'protected'));
    expect(nodeButton('ファイルサーバー')).toHaveAttribute('data-status', 'danger');
    // 止めた場面では、まだ結果を出さない（元に戻す場面が残っている）
    expect(screen.getByRole('button', { name: '進む' })).toBeEnabled();
    expect(screen.queryByRole('status')).not.toBeInTheDocument();

    clickNext(1);
    expect(screen.getByText(`ステップ ${STEPS} / ${STEPS}`)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: '進む' })).toBeDisabled();
    expect(caption()).toHaveTextContent('暗号化される前の控えから、ファイルを元に戻せました。ただ、持ち出された情報は戻りません。');
    expect(stage().querySelector('[data-asset="restored_data"]')).not.toBeNull();
    // 元に戻す通り道は、攻撃の赤い破線ではなく、防御と同じ緑の実線（色だけに頼らない）
    const trail = stage().querySelector('[data-trail="recovery"]');
    expect(trail).toHaveAttribute('stroke', PALETTE.safe.line);
    expect(trail).not.toHaveAttribute('stroke-dasharray');
    const result = await screen.findByRole('status');
    expect(result).toHaveTextContent('防御成功！シナリオクリア');
    expect(nodeButton('ファイルサーバー')).toHaveAttribute('data-status', 'protected');
    expect(nodeButton('バックアップ')).toHaveAttribute('data-status', 'protected');
    expect(nodeButton('攻撃者')).toHaveAttribute('data-status', 'protected');
    expect(nodeButton('VPN機器')).toHaveAttribute('data-status', 'danger');
    expect(stage().querySelector('[data-asset="ransom_note"]')).toBeNull();

    const panel = screen.getByRole('region', { name: 'なぜネットワークから切り離したバックアップで防げたのか' });
    expect(panel).toHaveTextContent('持ち出された情報は戻らず、公開するという脅しは止められません。');
    const detail = panel.querySelector<HTMLElement>('details[data-caution-detail]');
    if (!detail) throw new Error('気を付けることの詳しい説明の欄がありません');
    expect(detail).not.toHaveAttribute('open');
    expect(within(detail).getByText('バックアップがあれば、ほかの守りは要らないの？').tagName).toBe('SUMMARY');
    expect(within(detail).getAllByRole('listitem', { hidden: true })).toHaveLength(4);
    expect(detail).toHaveTextContent('身代金を払っても、データが戻る保証はありません。');
    await expectClearedRecord('ransomware-offline-backup');
  });

  it.each([
    [/毎日のバックアップ/, 'daily_backup', 'なぜ毎日取っていたのに、戻せなかったの？', 'ネットワークにつながったままでした'],
    [/クラウドと同期するフォルダ/, 'cloud_sync', 'なぜクラウドにもあったのに、戻せなかったの？', 'クラウドの中身も置き換わりました'],
  ])('%s：控えまで暗号化され、脅迫文まで進んでから、失敗の結果と閉じた理由の欄を出す', async (defense, optionId, summary, reason) => {
    await openRansomware();
    startVerifyWith(defense);
    clickNext(DECISIVE - 1);
    expect(caption()).toHaveTextContent('この備えでは、控えにも届いてしまいます。控えのファイルまで暗号化されます！');
    await waitFor(() => expect(slotButton()).toHaveAttribute('data-status', 'danger'));
    expect(nodeButton('バックアップ')).toHaveAttribute('data-status', 'danger');
    expect(screen.queryByRole('status')).not.toBeInTheDocument();
    clickNext(1);
    expect(screen.getByText(`ステップ ${STEPS} / ${STEPS}`)).toBeInTheDocument();
    expect(stage().querySelector('[data-asset="ransom_note"]')).not.toBeNull();
    const result = await screen.findByRole('status');
    expect(result).toHaveTextContent('防御失敗…攻撃を防げませんでした');
    expect(result).toHaveTextContent(reason);
    expect(nodeButton('ファイルサーバー')).toHaveAttribute('data-status', 'danger');
    const details = document.querySelector<HTMLElement>(`details[data-failure-detail="${optionId}"]`);
    if (!details) throw new Error('防げなかった理由の欄がありません');
    expect(details).not.toHaveAttribute('open');
    expect(within(details).getByText(summary).tagName).toBe('SUMMARY');
    expect(within(details).getAllByRole('listitem', { hidden: true })).toHaveLength(4);
    // 誤答で答えを見せない（正解のパーツの名前を出さない）
    expect(details).not.toHaveTextContent('切り離した');
    expect(window.localStorage.getItem(PROGRESS_STORAGE_KEY)).toBeNull();
  });
});

describe('同梱のシナリオ：DDoS 攻撃と CDN（ADR-022）', () => {
  const TITLE = 'DDoS 攻撃と CDN';
  /** 攻撃の流れのステップ数（指令 → 一斉に押し寄せる → お客さんがつながらない）。守れたときも同じ数 */
  const STEPS = 3;
  /** 勝敗を決めるステップ（2つ目：乗っ取られた機器 → 通販サイト） */
  const DECISIVE = 2;
  const CDN = /CDN（配信を肩代わりする仕組み）/;
  const requests = () => stage().querySelectorAll('[data-asset="access_request"]');

  beforeEach(() => {
    vi.spyOn(window, 'scrollTo').mockImplementation(() => {});
  });

  /** 同梱のデータで開き、一覧から7つ目のシナリオを開く */
  async function openDdos() {
    render(<App />);
    fireEvent.click(screen.getByRole('link', { name: TITLE }));
    await screen.findByRole('heading', { level: 2, name: TITLE });
  }

  /** 攻撃を最後まで見て防御配置へ進み、指定の防御で検証を始める（ステップ1のまま） */
  function startVerifyWith(defense: RegExp) {
    clickNext(STEPS - 1);
    click('防御を配置へ');
    fireEvent.click(screen.getByRole('radio', { name: defense }));
    click('防御を検証');
  }

  it('攻撃は3ステップ：指令は乗っ取られた機器を被害にせず、2つ目でアクセスが5つ一斉に押し寄せ、3つ目でお客さんがつながらない', async () => {
    await openDdos();
    expect(screen.getByText(`ステップ 1 / ${STEPS}`)).toBeInTheDocument();
    expect(stage().querySelectorAll('[data-asset="attack_order"]')).toHaveLength(1);
    click('再生');
    await waitFor(() => expect(nodeButton('攻撃者')).toHaveAttribute('data-status', 'danger'));
    click('一時停止');
    await waitFor(() => expect(stage().querySelector('[data-progress]')).toHaveAttribute('data-progress', 'arrived'));
    // 乗っ取られた機器は攻撃する側（攻撃者と同じ規則）。指令が届いても「被害」にしない
    expect(nodeButton('乗っ取られた機器')).toHaveAttribute('data-status', 'danger');
    expect(stage().querySelector('[data-impact="damaged"]')).toBeNull();

    clickNext(1);
    expect(caption()).toHaveTextContent('たくさんの機器から、アクセスが一斉に押し寄せます。');
    expect(requests()).toHaveLength(5);
    await waitFor(() => expect(nodeButton('通販サイト')).toHaveAttribute('data-status', 'danger'));
    // 5つ届いても、被害の輪は通販サイトに1つだけ出す
    expect(stage().querySelectorAll('[data-impact="damaged"]')).toHaveLength(1);
    expect(nodeButton('お客さん')).toHaveAttribute('data-status', 'normal');

    clickNext(1);
    expect(screen.getByText(`ステップ ${STEPS} / ${STEPS}`)).toBeInTheDocument();
    expect(caption()).toHaveTextContent('お客さんが通販サイトを開こうとしても、返事が来ません。');
    // お客さんのアクセスは1つだけ（一斉に動かすのは、押し寄せるステップだけ）
    expect(requests()).toHaveLength(1);
    await waitFor(() => expect(nodeButton('お客さん')).toHaveAttribute('data-status', 'danger'));
    expect(screen.getByRole('button', { name: '進む' })).toBeDisabled();
    // 攻撃フェーズでは、守れたときの場面（緑の通り道）を見せない
    expect(stage().querySelector('[data-trail="recovery"]')).toBeNull();

    const lure = await screen.findByRole('region', { name: 'なぜ引っかかってしまうのか' });
    expect(lure.querySelector('[data-lure-mail]')).toBeNull();
    expect(within(lure).getByText('この攻撃がうまくいってしまう理由を、番号で示しました。')).toBeInTheDocument();
    expect(within(lure).getAllByRole('listitem')).toHaveLength(4);
    expect(lure).toHaveTextContent('送り元の約99％が海外の IP アドレスでした');
  });

  it('防御の選択肢は3つ（サーバーを性能の高いものに替える・ファイアウォール・CDN）', async () => {
    await openDdos();
    clickNext(STEPS - 1);
    click('防御を配置へ');
    expect(screen.getAllByRole('radio')).toHaveLength(3);
    for (const name of [/サーバーを性能の高いものに替える/, /ファイアウォール/, CDN]) {
      expect(screen.getByRole('radio', { name })).toBeInTheDocument();
    }
  });

  it('CDN：2つ目で5つとも止め、お客さんのアクセスが届く場面を見てから成功の結果を出す', async () => {
    await openDdos();
    startVerifyWith(CDN);
    clickNext(DECISIVE - 1);
    expect(screen.getByText(`ステップ ${DECISIVE} / ${STEPS}`)).toBeInTheDocument();
    expect(caption()).toHaveTextContent('押し寄せたアクセスを、CDN のたくさんのサーバーが、手前で分けて受け止めました！');
    expect(requests()).toHaveLength(5);
    await waitFor(() => expect(nodeButton('通販サイト')).toHaveAttribute('data-status', 'protected'));
    expect(slotButton()).toHaveAttribute('data-status', 'protected');
    // 止めた場面では、まだ結果を出さない（お客さんが使える場面が残っている）
    expect(screen.getByRole('button', { name: '進む' })).toBeEnabled();
    expect(screen.queryByRole('status')).not.toBeInTheDocument();

    clickNext(1);
    expect(screen.getByText(`ステップ ${STEPS} / ${STEPS}`)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: '進む' })).toBeDisabled();
    expect(caption()).toHaveTextContent('お客さんのアクセスは CDN を通って届き、いつもどおり買い物ができます。');
    expect(requests()).toHaveLength(1);
    const trail = stage().querySelector('[data-trail="recovery"]');
    expect(trail).toHaveAttribute('stroke', PALETTE.safe.line);
    expect(trail).not.toHaveAttribute('stroke-dasharray');
    const result = await screen.findByRole('status');
    expect(result).toHaveTextContent('防御成功！シナリオクリア');
    expect(nodeButton('通販サイト')).toHaveAttribute('data-status', 'protected');
    expect(nodeButton('お客さん')).toHaveAttribute('data-status', 'normal');
    expect(nodeButton('乗っ取られた機器')).toHaveAttribute('data-status', 'protected');

    const panel = screen.getByRole('region', { name: 'なぜCDN（配信を肩代わりする仕組み）で防げたのか' });
    expect(panel).toHaveTextContent('どんな攻撃でも止められるわけではなく、ほかの守りと組み合わせて使います。');
    const detail = panel.querySelector<HTMLElement>('details[data-caution-detail]');
    if (!detail) throw new Error('気を付けることの詳しい説明の欄がありません');
    expect(detail).not.toHaveAttribute('open');
    expect(within(detail).getByText('送り元ごとに回数を制限すれば、足りるのでは？').tagName).toBe('SUMMARY');
    expect(within(detail).getAllByRole('listitem', { hidden: true })).toHaveLength(4);
    await expectClearedRecord('ddos-cdn');
  });

  it.each([
    [/サーバーを性能の高いものに替える/, 'server_upgrade', 'なぜサーバーを強くしたのに、止まったの？', '回線が先にあふれ', 3],
    [/ファイアウォール/, 'firewall', 'なぜファイアウォールがあったのに、止まったの？', 'Web の通り道を開けておく必要があります', 4],
  ])('%s：押し寄せたアクセスでサイトが止まり、お客さんがつながらないところまで進んでから、失敗の結果と閉じた理由の欄を出す', async (defense, optionId, summary, reason, steps) => {
    await openDdos();
    startVerifyWith(defense);
    clickNext(DECISIVE - 1);
    expect(caption()).toHaveTextContent('この守りでは、押し寄せるアクセスを受け止めきれません。');
    expect(requests()).toHaveLength(5);
    await waitFor(() => expect(slotButton()).toHaveAttribute('data-status', 'danger'));
    expect(nodeButton('通販サイト')).toHaveAttribute('data-status', 'danger');
    expect(screen.queryByRole('status')).not.toBeInTheDocument();
    clickNext(1);
    expect(screen.getByText(`ステップ ${STEPS} / ${STEPS}`)).toBeInTheDocument();
    await waitFor(() => expect(nodeButton('お客さん')).toHaveAttribute('data-status', 'danger'));
    const result = await screen.findByRole('status');
    expect(result).toHaveTextContent('防御失敗…攻撃を防げませんでした');
    expect(result).toHaveTextContent(reason);
    const details = document.querySelector<HTMLElement>(`details[data-failure-detail="${optionId}"]`);
    if (!details) throw new Error('防げなかった理由の欄がありません');
    expect(details).not.toHaveAttribute('open');
    expect(within(details).getByText(summary).tagName).toBe('SUMMARY');
    expect(within(details).getAllByRole('listitem', { hidden: true })).toHaveLength(steps);
    // 誤答で答えを見せない（正解のパーツの名前を出さない）
    expect(details).not.toHaveTextContent('CDN');
    expect(result).not.toHaveTextContent('CDN');
    expect(window.localStorage.getItem(PROGRESS_STORAGE_KEY)).toBeNull();
  });

  it('動きを減らす設定でも、押し寄せるアクセスは5つとも、着いた位置でフェードインさせる', async () => {
    mockMediaQueries({ [REDUCED_MOTION_QUERY]: true });
    await openDdos();
    clickNext(1);
    const faded = [...requests()];
    expect(faded).toHaveLength(5);
    for (const element of faded) expect(element).toHaveAttribute('data-motion', 'fade');
    await waitFor(() => expect(nodeButton('通販サイト')).toHaveAttribute('data-status', 'danger'));
  });
});
