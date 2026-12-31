import { fireEvent, render, screen, within } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { AppErrorBoundary } from '../../../src/components/errors/AppErrorBoundary.tsx';
import { ErrorScreen } from '../../../src/components/errors/ErrorScreen.tsx';
import { MAX_LOG_ARRAY_ITEMS, MAX_LOG_STRING_LENGTH } from '../../../src/utils/logger.ts';

/**
 * フォールバックのエラー画面と ErrorBoundary のテスト（要件定義書 3.5・4.4、ADR-002）
 *
 * 観点: 何が起きたか・再読み込み・知らせ方を出す / 開発者向けの情報は折りたたみで、長さと件数を切り詰める /
 *       文字はプレーンテキスト / 描画中の例外でフォールバックへ切り替わる（白い画面にしない）
 */

function Thrower({ error }: { error: unknown }): never {
  throw error;
}

describe('ErrorScreen', () => {
  it('見出し・説明・再読み込みボタン・知らせ方を出す', () => {
    const onReload = vi.fn();
    render(<ErrorScreen title="見出し" message="説明文" onReload={onReload} />);
    const alert = screen.getByRole('alert', { name: '見出し' });
    expect(alert).toHaveTextContent('説明文');
    expect(alert).toHaveTextContent('開発者へお知らせください');
    // 問題報告の窓口と、個人情報を書かない注意を案内する（ITGC-08）
    expect(alert).toHaveTextContent('GitHub の Issue');
    expect(alert).toHaveTextContent('個人情報は書かないでください');
    // エラー画面でも、情報を集めない旨のフッターを出す（LEGAL-02）
    expect(screen.getByRole('contentinfo')).toHaveTextContent('情報を集めず、外部へ送信もしません');
    fireEvent.click(within(alert).getByRole('button', { name: '再読み込み' }));
    expect(onReload).toHaveBeenCalledTimes(1);
    // ヘッダー（ロゴ・アプリ名）も出し、どのアプリの画面かを分かるようにする
    expect(screen.getByRole('heading', { level: 1, name: 'Seflo' })).toBeInTheDocument();
  });

  it('開発者向けの情報は折りたたみで出し、無ければ出さない', () => {
    const { rerender } = render(<ErrorScreen title="見出し" message="説明" details={['a.json：id：違います']} />);
    const summary = screen.getByText('開発者向けの情報');
    expect(summary.closest('details')).not.toHaveAttribute('open');
    expect(screen.getByText('a.json：id：違います')).toBeInTheDocument();

    rerender(<ErrorScreen title="見出し" message="説明" />);
    expect(screen.queryByText('開発者向けの情報')).not.toBeInTheDocument();
  });

  it('開発者向けの情報の長さと件数を切り詰める', () => {
    const details = [
      'x'.repeat(MAX_LOG_STRING_LENGTH + 10),
      ...Array.from({ length: MAX_LOG_ARRAY_ITEMS + 2 }, (_, index) => `line-${index}`),
    ];
    render(<ErrorScreen title="見出し" message="説明" details={details} />);
    const items = screen.getAllByRole('listitem');
    expect(items).toHaveLength(MAX_LOG_ARRAY_ITEMS + 1);
    expect(items[0]?.textContent).toBe(`${'x'.repeat(MAX_LOG_STRING_LENGTH)}…`);
    expect(items.at(-1)).toHaveTextContent('…ほか3件');
  });

  it('文字は HTML として解釈しない', () => {
    render(<ErrorScreen title="見出し" message="説明" details={['<img src=x onerror="alert(1)">']} />);
    expect(screen.getByText('<img src=x onerror="alert(1)">')).toBeInTheDocument();
    expect(document.querySelector('img')).toBeNull();
  });
});

describe('AppErrorBoundary', () => {
  it('子に問題が無ければ、そのまま描画する', () => {
    render(
      <AppErrorBoundary>
        <p>学習画面</p>
      </AppErrorBoundary>,
    );
    expect(screen.getByText('学習画面')).toBeInTheDocument();
  });

  it('描画中に例外が起きたら、フォールバック画面とエラーの種類を出す', () => {
    // React は捕まえた例外を既定でもコンソールへ出す（本番は createRoot のオプションで置き換える）
    vi.spyOn(console, 'error').mockImplementation(() => {});
    render(
      <AppErrorBoundary>
        <Thrower error={new TypeError('steps を読めません')} />
      </AppErrorBoundary>,
    );
    expect(screen.getByRole('alert', { name: '問題が発生しました' })).toHaveTextContent('再読み込みすると、最初からやり直せます。');
    expect(screen.getByText('種類：TypeError')).toBeInTheDocument();
    expect(screen.getByText('内容：steps を読めません')).toBeInTheDocument();
  });

  it('Error 以外が投げられても、中身を出さずにフォールバックへ切り替える', () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    render(
      <AppErrorBoundary>
        <Thrower error={{ token: 'secret-value' }} />
      </AppErrorBoundary>,
    );
    expect(screen.getByText('種類：object')).toBeInTheDocument();
    expect(document.body).not.toHaveTextContent('secret-value');
  });
});
