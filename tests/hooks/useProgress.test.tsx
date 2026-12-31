import { act, renderHook } from '@testing-library/react';
import { StrictMode, type ReactNode } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { PROGRESS_STORAGE_KEY, serializeProgress, type ProgressStorage } from '../../src/data/progressStorage.ts';
import { useProgress } from '../../src/hooks/useProgress.ts';

/**
 * 進捗フックのテスト
 *
 * 観点: 保存済みの記録を読み込む / クリアを記録して保存する / 別タブが先に保存した記録を消さない /
 *       保存できなくても画面の状態は更新する / StrictMode でも保存が二重にならない
 */

function createMemoryStorage(initial: Record<string, string> = {}) {
  const values = new Map(Object.entries(initial));
  const storage: ProgressStorage = {
    getItem: vi.fn((key: string) => values.get(key) ?? null),
    setItem: vi.fn((key: string, value: string) => {
      values.set(key, value);
    }),
  };
  return { storage, values };
}

const saved = (ids: string[]) => ({ [PROGRESS_STORAGE_KEY]: serializeProgress({ clearedScenarioIds: ids }) });

describe('useProgress', () => {
  it('保存済みのクリア記録を読み込む', () => {
    const { storage } = createMemoryStorage(saved(['phishing-mfa']));
    const { result } = renderHook(() => useProgress(storage));
    expect(result.current.isCleared('phishing-mfa')).toBe(true);
    expect(result.current.isCleared('other')).toBe(false);
  });

  it('クリアを記録すると、画面の状態と保存先の両方に残る', () => {
    const { storage, values } = createMemoryStorage();
    const { result } = renderHook(() => useProgress(storage));
    act(() => result.current.markCleared('phishing-mfa'));
    expect(result.current.isCleared('phishing-mfa')).toBe(true);
    expect(values.get(PROGRESS_STORAGE_KEY)).toBe(serializeProgress({ clearedScenarioIds: ['phishing-mfa'] }));
  });

  it('別のタブが後から保存した記録を、このタブの記録で消さない', () => {
    const { storage, values } = createMemoryStorage();
    const { result } = renderHook(() => useProgress(storage));
    // このタブを開いた後に、別のタブが別のシナリオをクリアした
    values.set(PROGRESS_STORAGE_KEY, serializeProgress({ clearedScenarioIds: ['other-tab'] }));

    act(() => result.current.markCleared('phishing-mfa'));
    expect(values.get(PROGRESS_STORAGE_KEY)).toBe(serializeProgress({ clearedScenarioIds: ['other-tab', 'phishing-mfa'] }));
    expect(result.current.isCleared('other-tab')).toBe(true);
  });

  it('保存できない環境でも、画面の状態はクリア済みにする', () => {
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    const { result } = renderHook(() => useProgress(null));
    act(() => result.current.markCleared('phishing-mfa'));
    expect(result.current.isCleared('phishing-mfa')).toBe(true);
  });

  it('StrictMode でも1回の記録で保存は1回だけ', () => {
    const { storage } = createMemoryStorage();
    const wrapper = ({ children }: { children: ReactNode }) => <StrictMode>{children}</StrictMode>;
    const { result } = renderHook(() => useProgress(storage), { wrapper });
    act(() => result.current.markCleared('phishing-mfa'));
    expect(storage.setItem).toHaveBeenCalledTimes(1);
  });
});
