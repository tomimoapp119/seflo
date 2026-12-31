import { render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

/**
 * フッターのテスト（LEGAL-02・ITGC-08）
 *
 * 観点: 情報を集めず送らない旨を出す / 窓口の URL が無い間はリンクにしない /
 *       URL があれば新しいタブで、参照元を渡さずに開く
 */

afterEach(() => {
  vi.resetModules();
  vi.doUnmock('../../../src/config/support.ts');
});

async function renderFooter(issuesUrl: string | null) {
  vi.doMock('../../../src/config/support.ts', () => ({ ISSUES_URL: issuesUrl, SUPPORT_CHANNEL_LABEL: 'GitHub の Issue' }));
  const { AppFooter } = await import('../../../src/components/layout/AppFooter.tsx');
  render(<AppFooter />);
  return screen.getByRole('contentinfo');
}

describe('AppFooter', () => {
  it('情報を収集・送信しない旨と、保存先がブラウザの中だけであることを出す', async () => {
    const footer = await renderFooter(null);
    expect(footer).toHaveTextContent('情報を集めず、外部へ送信もしません');
    expect(footer).toHaveTextContent('アクセス解析・広告もありません');
    expect(footer).toHaveTextContent('ブラウザの中にだけ保存');
  });

  it('窓口の URL が無い間は、名前だけを出してリンクにしない', async () => {
    const footer = await renderFooter(null);
    expect(footer).toHaveTextContent('GitHub の Issue');
    expect(footer).toHaveTextContent('個人情報は書かないでください');
    expect(screen.queryByRole('link')).not.toBeInTheDocument();
  });

  it('窓口の URL があれば、新しいタブで参照元を渡さずに開くリンクにする', async () => {
    await renderFooter('https://github.com/example/seflo/issues/new/choose');
    const link = screen.getByRole('link', { name: 'GitHub の Issue' });
    expect(link).toHaveAttribute('href', 'https://github.com/example/seflo/issues/new/choose');
    expect(link).toHaveAttribute('target', '_blank');
    expect(link).toHaveAttribute('rel', 'noopener noreferrer');
  });
});
