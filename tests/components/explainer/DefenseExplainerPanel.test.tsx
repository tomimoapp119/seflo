import { fireEvent, render, screen, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { DefenseExplainerPanel } from '../../../src/components/explainer/DefenseExplainerPanel.tsx';
import type { DefenseExplanation } from '../../../src/domain/scenarioPlayer.ts';
import type { DefenseExplainer } from '../../../src/schemas/scenario.ts';
import { phishingScenario } from '../../fixtures/scenarioFixtures.ts';

/**
 * 防げた理由の説明（DefenseExplainerPanel）のテスト
 *
 * 観点: 見出し / 関門の順番と「通ってしまう／ここで止まる」の札と線の種類 / 番号付きの理由 /
 *       気を付けること / 関門が1つのとき / 押せる要素を作らないこと / プレーンテキストで描くこと
 */

function mfaExplanation(override: Partial<DefenseExplainer> = {}): DefenseExplanation {
  const option = phishingScenario().defenseOptions.find((candidate) => candidate.id === 'mfa');
  if (!option?.explainer) throw new Error('同梱シナリオに MFA の explainer がありません');
  return { option, explainer: { ...option.explainer, ...override } };
}

const panel = () => screen.getByRole('region', { name: 'なぜ多要素認証（MFA）で防げたのか' });
const gates = () => within(screen.getByRole('list', { name: '攻撃者が通る関門' })).getAllByRole('listitem');

describe('DefenseExplainerPanel', () => {
  it('防御パーツの名前を入れた見出しを出す', () => {
    render(<DefenseExplainerPanel explanation={mfaExplanation()} />);
    expect(screen.getByRole('heading', { level: 2, name: 'なぜ多要素認証（MFA）で防げたのか' })).toBeInTheDocument();
  });

  it('関門を順に並べ、前の関門は「通ってしまう」（破線）、最後の関門は「ここで止まる」（実線）にする', () => {
    render(<DefenseExplainerPanel explanation={mfaExplanation()} />);
    const [first, second] = gates();
    expect(first).toHaveAttribute('data-gate', 'pass');
    expect(first).toHaveTextContent('関門1IDとパスワード通ってしまう盗んだパスワードは本物と同じなので');
    expect(first?.querySelector('.border-dashed')).not.toBeNull();
    expect(second).toHaveAttribute('data-gate', 'stop');
    expect(second).toHaveTextContent('関門2スマホでの承認ここで止まる社員のスマホに承認の通知が届きます。');
    expect(second?.querySelector('.border-solid')).not.toBeNull();
  });

  it('理由を番号付きで並べる（読み上げでは「理由1」）', () => {
    render(<DefenseExplainerPanel explanation={mfaExplanation()} />);
    const reasons = within(panel()).getAllByRole('list')[1];
    const items = within(reasons as HTMLElement).getAllByRole('listitem');
    expect(items).toHaveLength(4);
    expect(items[0]).toHaveTextContent('理由1知っているもの＋持っているもの：パスワードは「知っているもの」');
    expect(items[3]).toHaveTextContent('盗まれたことに気付ける：身に覚えのない承認の通知が届けば');
  });

  it('「それでも気を付けること」を添え、無いときは出さない', () => {
    const { unmount } = render(<DefenseExplainerPanel explanation={mfaExplanation()} />);
    expect(within(panel()).getByText('それでも気を付けること：')).toBeInTheDocument();
    unmount();
    render(<DefenseExplainerPanel explanation={mfaExplanation({ caution: undefined })} />);
    expect(within(panel()).queryByText('それでも気を付けること：')).toBeNull();
  });

  it('気を付けることの詳しい説明は、はじめは閉じた欄に入れ、押すと開く（ADR-012 の改訂）', () => {
    render(<DefenseExplainerPanel explanation={mfaExplanation()} />);
    const details = panel().querySelector('details[data-caution-detail]');
    expect(details).not.toBeNull();
    expect(details).not.toHaveAttribute('open');
    const summary = within(details as HTMLElement).getByText('なぜMFAでも防げないことがあるの？');
    expect(summary.tagName).toBe('SUMMARY');

    fireEvent.click(summary);
    expect(details).toHaveAttribute('open');
  });

  it('詳しい説明の段階は、手口と同じ赤い番号の印で並べ（読み上げでは「段階1」）、最後の一文を添える', () => {
    render(<DefenseExplainerPanel explanation={mfaExplanation()} />);
    const steps = within(panel()).getByRole('list', { name: 'この手口の流れ' });
    const items = within(steps).getAllByRole('listitem');
    expect(items).toHaveLength(4);
    expect(items[0]).toHaveTextContent('段階1偽サイトが代わりに入力：偽サイトは、社員が入力したIDとパスワードを');
    expect(items[2]).toHaveTextContent('通行証を写し取られる：');
    expect(items[0]?.querySelector('[data-mark="1"]')).toHaveClass('bg-red-700');
    expect(panel().querySelector('details[data-caution-detail]')).toHaveTextContent(
      'パスキーは、登録した本物のサイトのアドレスでしか働かないため',
    );
  });

  it('詳しい説明が無いとき・気を付けることが無いときは、閉じた欄を出さない', () => {
    const { unmount } = render(<DefenseExplainerPanel explanation={mfaExplanation({ cautionDetail: undefined })} />);
    expect(panel().querySelector('details')).toBeNull();
    expect(within(panel()).getByText('それでも気を付けること：')).toBeInTheDocument();
    unmount();
    // スキーマが拒否する組み合わせだが、画面でも置き場所の無い説明は出さない
    render(<DefenseExplainerPanel explanation={mfaExplanation({ caution: undefined })} />);
    expect(panel().querySelector('details')).toBeNull();
  });

  it('詳しい説明の最後の一文は省略できる', () => {
    const base = mfaExplanation().explainer.cautionDetail;
    if (!base) throw new Error('同梱シナリオに cautionDetail がありません');
    render(<DefenseExplainerPanel explanation={mfaExplanation({ cautionDetail: { ...base, note: undefined } })} />);
    expect(panel().querySelector('details')).not.toHaveTextContent('パスキー');
  });

  it('関門が1つなら「ここで止まる」だけを出す', () => {
    render(<DefenseExplainerPanel explanation={mfaExplanation({ gates: [{ label: 'スマホでの承認', text: '止まる。' }] })} />);
    expect(gates()).toHaveLength(1);
    expect(gates()[0]).toHaveAttribute('data-gate', 'stop');
    expect(within(panel()).queryByText('通ってしまう')).toBeNull();
  });

  it('押せる要素を作らず、HTML のような文字列もそのまま文字として描く', () => {
    render(
      <DefenseExplainerPanel explanation={mfaExplanation({ points: [{ label: '理由', text: '<b>太字</b><a href="x">リンク</a>' }] })} />,
    );
    expect(panel()).toHaveTextContent('理由：<b>太字</b><a href="x">リンク</a>');
    expect(panel().querySelector('a, button, b, [href]')).toBeNull();
  });
});
