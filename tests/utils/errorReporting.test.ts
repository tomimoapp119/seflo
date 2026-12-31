import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  MAX_COMPONENT_STACK_LINES,
  createRootErrorHandlers,
  describeError,
  installGlobalErrorHandlers,
  reportError,
  stripUrlQuery,
  summarizeComponentStack,
} from '../../src/utils/errorReporting.ts';

/**
 * 例外の捕捉と記録のテスト（ADR-002：外部送信なし・コンソールログのみ）
 *
 * 観点: 捕まえた値の要約（Error 以外の中身は出さない）/ URL のクエリ・ハッシュを削る / コンポーネント階層の切り詰め /
 *       createRoot のエラー用オプション / window の error・unhandledrejection の記録と解除
 */

let uninstall: (() => void) | null = null;
afterEach(() => {
  uninstall?.();
  uninstall = null;
});

describe('describeError', () => {
  it('Error は名前とメッセージを取り出す', () => {
    expect(describeError(new TypeError('x is undefined'))).toEqual({ name: 'TypeError', message: 'x is undefined' });
  });

  it('DOMException（容量超過など）も名前とメッセージを取り出す', () => {
    expect(describeError(new DOMException('いっぱいです', 'QuotaExceededError'))).toEqual({
      name: 'QuotaExceededError',
      message: 'いっぱいです',
    });
  });

  it('文字列はそのままメッセージにする', () => {
    expect(describeError('失敗しました')).toEqual({ name: 'string', message: '失敗しました' });
  });

  it.each([
    [{ token: 'secret-value' }, 'object'],
    [null, 'null'],
    [undefined, 'undefined'],
    [42, 'number'],
  ])('Error 以外の値（%j）は種類だけを返し、中身を出さない', (value, name) => {
    expect(describeError(value)).toEqual({ name, message: '' });
  });
});

describe('stripUrlQuery・summarizeComponentStack', () => {
  it('URL のクエリとハッシュを削る', () => {
    expect(stripUrlQuery('https://seflo.pages.dev/assets/index.js?v=1#top')).toBe('https://seflo.pages.dev/assets/index.js');
    expect(stripUrlQuery('https://seflo.pages.dev/assets/index.js')).toBe('https://seflo.pages.dev/assets/index.js');
  });

  it('コンポーネント階層は空行を除き、先頭の数行だけを残す', () => {
    const stack = ['', '    at Stage', '    at MainScreen', '', '    at App', '    at A', '    at B', '    at C'].join('\n');
    expect(summarizeComponentStack(stack)).toEqual(['at Stage', 'at MainScreen', 'at App', 'at A', 'at B']);
    expect(summarizeComponentStack(stack)).toHaveLength(MAX_COMPONENT_STACK_LINES);
    expect(summarizeComponentStack(undefined)).toEqual([]);
  });
});

describe('reportError', () => {
  it('固定の接頭辞と、場所・種類・メッセージを console.error へ出す', () => {
    const error = vi.spyOn(console, 'error').mockImplementation(() => {});
    reportError('Test', new RangeError('範囲外'), { line: 3 });
    expect(error).toHaveBeenCalledWith('[Seflo:Test] 想定外のエラーが発生しました', {
      line: 3,
      name: 'RangeError',
      message: '範囲外',
    });
  });
});

describe('createRootErrorHandlers', () => {
  it('ErrorBoundary が捕まえた例外を、コンポーネント階層付きで記録する', () => {
    const error = vi.spyOn(console, 'error').mockImplementation(() => {});
    createRootErrorHandlers().onCaughtError?.(new Error('描画失敗'), { componentStack: '\n    at Stage\n    at App' });
    expect(error).toHaveBeenCalledWith('[Seflo:ErrorBoundary] 想定外のエラーが発生しました', {
      componentStack: ['at Stage', 'at App'],
      name: 'Error',
      message: '描画失敗',
    });
  });

  it('ErrorBoundary の外の例外も記録する', () => {
    const error = vi.spyOn(console, 'error').mockImplementation(() => {});
    createRootErrorHandlers().onUncaughtError?.(new Error('外側'), {});
    expect(error).toHaveBeenCalledWith(expect.stringContaining('[Seflo:UncaughtRenderError]'), expect.anything());
  });

  it('自動で回復した例外は警告にとどめる', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const error = vi.spyOn(console, 'error').mockImplementation(() => {});
    createRootErrorHandlers().onRecoverableError?.(new Error('回復'), {});
    expect(warn).toHaveBeenCalledWith(expect.stringContaining('[Seflo:RecoverableError]'), expect.anything());
    expect(error).not.toHaveBeenCalled();
  });
});

describe('installGlobalErrorHandlers', () => {
  it('window の error を、ファイル（クエリなし）と行番号付きで記録する', () => {
    const error = vi.spyOn(console, 'error').mockImplementation(() => {});
    uninstall = installGlobalErrorHandlers();
    window.dispatchEvent(
      new ErrorEvent('error', {
        error: new TypeError('null を読めません'),
        message: 'Uncaught TypeError',
        filename: 'http://localhost/assets/index.js?t=123',
        lineno: 10,
        colno: 5,
      }),
    );
    expect(error).toHaveBeenCalledWith('[Seflo:GlobalError] 想定外のエラーが発生しました', {
      source: 'http://localhost/assets/index.js',
      line: 10,
      column: 5,
      name: 'TypeError',
      message: 'null を読めません',
    });
  });

  it('処理されなかった Promise の失敗を記録する', () => {
    const error = vi.spyOn(console, 'error').mockImplementation(() => {});
    uninstall = installGlobalErrorHandlers();
    // jsdom には PromiseRejectionEvent が無いため、同じ形のイベントを作って流す
    const event = Object.assign(new Event('unhandledrejection'), { reason: new Error('通信なしのはず') });
    window.dispatchEvent(event);
    expect(error).toHaveBeenCalledWith('[Seflo:UnhandledRejection] 想定外のエラーが発生しました', {
      name: 'Error',
      message: '通信なしのはず',
    });
  });

  it('解除すると記録しない', () => {
    const error = vi.spyOn(console, 'error').mockImplementation(() => {});
    installGlobalErrorHandlers()();
    // error オブジェクトは付けない（受け手が無いと Vitest が「処理されなかった例外」として扱うため）
    window.dispatchEvent(new ErrorEvent('error', { message: '解除後' }));
    expect(error).not.toHaveBeenCalled();
  });
});
