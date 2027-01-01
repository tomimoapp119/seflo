import { render, screen, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { LurePanel } from '../../../src/components/lure/LurePanel.tsx';
import type { ScenarioLure } from '../../../src/schemas/scenario.ts';
import { createPhishingInput, createPhishingInputWith, toScenario } from '../../fixtures/scenarioFixtures.ts';

/**
 * 手口のふりかえり（LurePanel）のテスト
 *
 * 観点: 偽メールの見本の各欄 / アドレスの折り返し位置 / 見本の場所と説明を結ぶ番号の印 / 見本が無いとき /
 *       リンクの無い見本（ADR-017）/
 *       押せる要素を作らないこと / プレーンテキストで描くこと
 */

const bundledLure = (): ScenarioLure => {
  const lure = toScenario(createPhishingInput()).lure;
  if (!lure) throw new Error('同梱シナリオに lure がありません');
  return lure;
};

const panel = () => screen.getByRole('region', { name: 'なぜ引っかかってしまうのか' });
const mailCard = () => panel().querySelector('[data-lure-mail]') as HTMLElement;

describe('LurePanel：偽メールの見本', () => {
  it('差出人・アドレス・件名・本文・ボタン・リンク先と、架空である旨を出す', () => {
    render(<LurePanel lure={bundledLure()} />);
    const card = within(mailCard());
    expect(card.getByText('情報システム部')).toBeInTheDocument();
    expect(card.getByText('<it-support@example.com.account-check.example>')).toBeInTheDocument();
    expect(card.getByText('【至急】本日中にパスワードの再設定をお願いします')).toBeInTheDocument();
    expect(card.getByText(/期限を過ぎると、アカウントが停止されます。/)).toBeInTheDocument();
    expect(card.getByText('今すぐ再設定する')).toBeInTheDocument();
    expect(card.getByText('https://example.com.account-check.example/reset')).toBeInTheDocument();
    expect(card.getByText(/説明のための架空のメールです/)).toBeInTheDocument();
  });

  it('アドレスとリンク先は、区切り（. @ /）の直後でだけ折り返せるようにし、文字は変えない', () => {
    render(<LurePanel lure={bundledLure()} />);
    const address = within(mailCard()).getByText('<it-support@example.com.account-check.example>');
    expect(address.textContent).toBe('<it-support@example.com.account-check.example>');
    // it-support@ / example. / com. / account-check. / example の5つに分かれ、間に4つ
    expect(address.querySelectorAll('wbr')).toHaveLength(4);
    const url = within(mailCard()).getByText('https://example.com.account-check.example/reset');
    expect(url.textContent).toBe('https://example.com.account-check.example/reset');
  });

  it('説明が指す場所に、説明と同じ番号の印を付ける（場所を指さない説明は見本に印を付けない）', () => {
    render(<LurePanel lure={bundledLure()} />);
    const marksInMail = [...mailCard().querySelectorAll('[data-mark]')].map((mark) => mark.getAttribute('data-mark'));
    expect(marksInMail).toEqual(['1', '2', '3']);
    // 差出人の欄に1、リンク先の欄に3
    expect(within(mailCard()).getByText('情報システム部').closest('dd')?.querySelector('[data-mark="1"]')).not.toBeNull();
    expect(within(mailCard()).getByText(/^ボタンのリンク先/).closest('p')?.querySelector('[data-mark="3"]')).not.toBeNull();
  });

  it('説明を番号順に並べ、指す場所の名前を添える', () => {
    render(<LurePanel lure={bundledLure()} />);
    const items = within(panel()).getAllByRole('listitem');
    expect(items).toHaveLength(4);
    expect(items[0]).toHaveTextContent('手口1本物そっくり（差出人）：差出人の名前は自由に書けます。');
    expect(items[1]).toHaveTextContent('急がせる（件名）');
    expect(items[2]).toHaveTextContent('見分けにくいアドレス（リンク先）');
    expect(items[3]).toHaveTextContent('盗まれても気付かない：');
  });

  it('リンクやボタンなど、押せる要素を作らない', () => {
    render(<LurePanel lure={bundledLure()} />);
    expect(within(panel()).queryAllByRole('link')).toHaveLength(0);
    expect(within(panel()).queryAllByRole('button')).toHaveLength(0);
    expect(panel().querySelector('a, button, [href], [onclick]')).toBeNull();
  });

  it('HTML のような文字列も、そのまま文字として描く', () => {
    const lure = toScenario(
      createPhishingInputWith((draft) => {
        draft.lure.mail.body = '<b>太字</b><img src=x onerror=alert(1)>';
      }),
    ).lure as ScenarioLure;
    render(<LurePanel lure={lure} />);
    expect(within(mailCard()).getByText('<b>太字</b><img src=x onerror=alert(1)>')).toBeInTheDocument();
    expect(panel().querySelector('b, img')).toBeNull();
  });
});

describe('LurePanel：リンクの無い見本（文だけで頼むメール：ADR-017）', () => {
  it('ボタンとリンク先の行を出さず、差出人・件名・本文と印、架空である旨は出す', () => {
    const lure = toScenario(
      createPhishingInputWith((draft) => {
        delete draft.lure.mail.linkLabel;
        delete draft.lure.mail.linkUrl;
        delete draft.lure.points[2].target;
      }),
    ).lure as ScenarioLure;
    render(<LurePanel lure={lure} />);
    const card = within(mailCard());
    expect(card.queryByText(/メールの中のボタン/)).not.toBeInTheDocument();
    expect(card.queryByText(/^ボタンのリンク先/)).not.toBeInTheDocument();
    expect(card.getByText('情報システム部')).toBeInTheDocument();
    expect(card.getByText('【至急】本日中にパスワードの再設定をお願いします')).toBeInTheDocument();
    expect(card.getByText(/説明のための架空のメールです/)).toBeInTheDocument();
    // 印は、差出人（1）と件名（2）だけに付く
    const marksInMail = [...mailCard().querySelectorAll('[data-mark]')].map((mark) => mark.getAttribute('data-mark'));
    expect(marksInMail).toEqual(['1', '2']);
  });
});

describe('LurePanel：見本が無いとき', () => {
  it('説明だけを出し、見本と印は出さない', () => {
    render(<LurePanel lure={{ points: [{ label: '急がせる', text: '確かめる前に押させます。' }] }} />);
    expect(mailCard()).toBeNull();
    expect(within(panel()).getByText('攻撃者は、次のような手口でだまします。')).toBeInTheDocument();
    expect(within(panel()).getByRole('listitem')).toHaveTextContent('急がせる：確かめる前に押させます。');
  });
});
