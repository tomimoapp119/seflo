import { fireEvent, render, screen, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { ExplanationDetails } from '../../../src/components/ui/ExplanationDetails.tsx';
import type { ExplanationDetail } from '../../../src/schemas/scenario.ts';

/**
 * 開け閉めできる詳しい説明の欄（ExplanationDetails）のテスト
 *
 * 観点: はじめは閉じている / 見出しを押すと開く / 段階の番号（赤い印・読み上げは「段階1」）/
 *       最後の一文の省略 / 色の種類（気を付けること＝琥珀、防げなかった理由＝赤）/ data 属性の受け渡し /
 *       押せる要素を作らず、HTML のような文字列もそのまま文字として描く
 */

const detail: ExplanationDetail = {
  summary: 'なぜスマホで承認したのに入られたの？',
  steps: [
    { label: '同じ瞬間のログイン', text: '偽サイトも同じ ID とパスワードで、本物へのログインを始めます。' },
    { label: '通行証は偽サイトへ', text: '本物は、ログインを進めていた偽サイトへ通行証を返します。' },
  ],
  note: '中継型では、社員が自分で承認してしまいます。',
};

const detailsElement = () => {
  const element = document.querySelector('details');
  if (!element) throw new Error('details がありません');
  return element;
};

describe('ExplanationDetails', () => {
  it('はじめは閉じていて、見出し（summary）を押すと開く', () => {
    render(<ExplanationDetails detail={detail} tone="danger" listLabel="入り込まれた流れ" />);
    expect(detailsElement()).not.toHaveAttribute('open');
    const summary = screen.getByText('なぜスマホで承認したのに入られたの？');
    expect(summary.tagName).toBe('SUMMARY');
    fireEvent.click(summary);
    expect(detailsElement()).toHaveAttribute('open');
  });

  it('段階を赤い番号の印で順に並べ（読み上げは「段階1」）、最後の一文を添える', () => {
    render(<ExplanationDetails detail={detail} tone="danger" listLabel="入り込まれた流れ" />);
    const items = within(screen.getByRole('list', { name: '入り込まれた流れ', hidden: true })).getAllByRole('listitem', {
      hidden: true,
    });
    expect(items).toHaveLength(2);
    expect(items[0]).toHaveTextContent('段階1同じ瞬間のログイン：偽サイトも同じ ID とパスワードで');
    expect(items[1]).toHaveTextContent('段階2通行証は偽サイトへ：');
    expect(items[0]?.querySelector('[data-mark="1"]')).toHaveClass('bg-red-700');
    expect(detailsElement()).toHaveTextContent('中継型では、社員が自分で承認してしまいます。');
  });

  it('最後の一文は省略できる', () => {
    render(<ExplanationDetails detail={{ ...detail, note: undefined }} tone="danger" listLabel="入り込まれた流れ" />);
    expect(detailsElement().querySelectorAll(':scope > p')).toHaveLength(0);
  });

  it('色の種類で、枠と見出しの色だけを変える（気を付けること＝琥珀、防げなかった理由＝赤）', () => {
    const { unmount } = render(<ExplanationDetails detail={detail} tone="danger" listLabel="流れ" />);
    expect(detailsElement()).toHaveClass('border-red-700');
    expect(screen.getByText(detail.summary)).toHaveClass('text-red-800');
    unmount();
    render(<ExplanationDetails detail={detail} tone="caution" listLabel="流れ" />);
    expect(detailsElement()).toHaveClass('border-amber-700');
    expect(screen.getByText(detail.summary)).toHaveClass('text-amber-900');
  });

  it('data 属性をそのまま欄に付ける（画面のテストとブラウザでの確認で、どの欄かを見分けるため）', () => {
    render(<ExplanationDetails detail={detail} tone="danger" listLabel="流れ" data-failure-detail="push_approval" />);
    expect(detailsElement()).toHaveAttribute('data-failure-detail', 'push_approval');
  });

  it('見出しのほかに押せる要素を作らず、HTML のような文字列もそのまま文字として描く', () => {
    render(
      <ExplanationDetails
        detail={{ summary: '<b>見出し</b>', steps: [{ label: '段階', text: '<a href="x">リンク</a>' }] }}
        tone="danger"
        listLabel="流れ"
      />,
    );
    expect(detailsElement().querySelector('a, button, b')).toBeNull();
    expect(detailsElement()).toHaveTextContent('<b>見出し</b>');
    expect(detailsElement()).toHaveTextContent('<a href="x">リンク</a>');
  });
});
