import { act, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { PlaybackSpeed } from '../../src/domain/scenarioPlayer.ts';
import { useScenarioPlayer } from '../../src/hooks/useScenarioPlayer.ts';
import { phishingScenario, recoveryScenario } from '../fixtures/scenarioFixtures.ts';

/**
 * useScenarioPlayer（タイマー部分）のテスト
 *
 * 観点: 自動再生の間隔 / 速度の反映 / 最終ステップでの停止 / 割り込み後に勝手に進まない / 後片付け / 不正な入力のログ /
 *       復旧のステップへ進む自動再生と、ステップの表示（ADR-020）
 * 状態遷移そのものの網羅は reducer のテスト（tests/domain/scenarioPlayer.test.ts）で行う
 */

const scenario = phishingScenario();

beforeEach(() => {
  vi.useFakeTimers();
});

afterEach(() => {
  vi.useRealTimers();
});

function renderPlayer() {
  return renderHook(() => useScenarioPlayer(scenario));
}

describe('useScenarioPlayer：自動再生', () => {
  it('等倍では2.4秒ごとに1ステップ進み、最終ステップで止まる', () => {
    const { result } = renderPlayer();
    act(() => result.current.actions.play());

    act(() => vi.advanceTimersByTime(2399));
    expect(result.current.state.stepIndex).toBe(0);
    act(() => vi.advanceTimersByTime(1));
    expect(result.current.state.stepIndex).toBe(1);

    act(() => vi.advanceTimersByTime(2400));
    expect(result.current.state).toMatchObject({ stepIndex: 2, isPlaying: true });
    expect(result.current.derived.canGoToDefend).toBe(false);

    // 最後のステップ（情報の持ち出し）で止まる
    act(() => vi.advanceTimersByTime(2400));
    expect(result.current.state).toMatchObject({ stepIndex: 3, isPlaying: false });
    expect(result.current.derived.canGoToDefend).toBe(true);

    act(() => vi.advanceTimersByTime(10000));
    expect(result.current.state.stepIndex).toBe(3);
  });

  it('1.5x では1.6秒ごとに進む', () => {
    const { result } = renderPlayer();
    act(() => {
      result.current.actions.setSpeed(1.5);
      result.current.actions.play();
    });
    expect(result.current.derived.stepDurationMs).toBe(1600);
    act(() => vi.advanceTimersByTime(1600));
    expect(result.current.state.stepIndex).toBe(1);
  });

  it('再生中に「進む」を押すと止まり、その後は時間がたっても進まない', () => {
    const { result } = renderPlayer();
    act(() => result.current.actions.play());
    act(() => vi.advanceTimersByTime(1000));
    act(() => result.current.actions.next());
    expect(result.current.state).toMatchObject({ stepIndex: 1, isPlaying: false });

    act(() => vi.advanceTimersByTime(10000));
    expect(result.current.state.stepIndex).toBe(1);
  });

  it('アンマウントするとタイマーが解除される', () => {
    const { result, unmount } = renderPlayer();
    act(() => result.current.actions.play());
    expect(vi.getTimerCount()).toBe(1);
    unmount();
    expect(vi.getTimerCount()).toBe(0);
  });
});

describe('useScenarioPlayer：復旧のステップ（ADR-020）', () => {
  it('守れた検証では、止めたステップの次に復旧のステップへ進み、ステップの表示は一覧の中の位置になる', () => {
    const { result } = renderHook(() => useScenarioPlayer(recoveryScenario()));
    expect(result.current.derived).toMatchObject({ stepNumber: 1, totalSteps: 4 });
    act(() => {
      for (let count = 0; count < 3; count += 1) result.current.actions.next();
    });
    act(() => result.current.actions.goToDefend());
    act(() => result.current.actions.selectDefense('auth_gate', 'mfa'));
    act(() => result.current.actions.startVerify());
    // タイマーはステップごとに張り直すため、1ステップずつ進める
    act(() => vi.advanceTimersByTime(2400));
    act(() => vi.advanceTimersByTime(2400));
    expect(result.current.state).toMatchObject({ stepIndex: 2, isPlaying: true });
    expect(result.current.derived.verifyResult).toBeNull();
    act(() => vi.advanceTimersByTime(2400));
    // 4つ目（守れたときは再生しない攻撃のステップ）を飛ばし、5つ目（元に戻す）で止まる
    expect(result.current.state).toMatchObject({ stepIndex: 4, isPlaying: false });
    expect(result.current.derived).toMatchObject({ stepNumber: 4, totalSteps: 4, canGoNext: false });
    expect(result.current.derived.verifyResult?.outcome).toBe('protected');
  });
});

describe('useScenarioPlayer：不正な入力', () => {
  it('存在しない防御パーツを選ぶと警告ログを出し、状態は変えない', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const { result } = renderPlayer();
    act(() => {
      result.current.actions.next();
      result.current.actions.next();
      result.current.actions.goToDefend();
    });
    const before = result.current.state;
    act(() => result.current.actions.selectDefense('auth_gate', 'vpn'));

    expect(result.current.state).toBe(before);
    expect(warn).toHaveBeenCalledWith(
      '[Seflo:ScenarioPlayer] 存在しない防御スロットまたは防御パーツが指定されました',
      expect.objectContaining({ slotId: 'auth_gate', defenseId: 'vpn' }),
    );
  });

  it('対応していない速度を指定すると警告ログを出し、速度は変えない', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const { result } = renderPlayer();
    act(() => result.current.actions.setSpeed(3 as PlaybackSpeed));

    expect(result.current.state.speed).toBe(1);
    expect(warn).toHaveBeenCalledTimes(1);
  });
});
