import { useCallback, useState } from 'react';
import {
  loadProgress,
  markScenarioCleared,
  mergeProgress,
  saveProgress,
  type Progress,
  type ProgressStorage,
} from '../data/progressStorage.ts';

/**
 * 学習の進捗（クリア状態）を画面で使うフック
 *
 * 設計意図:
 * - 初回の描画で1回だけ localStorage から読み込み、以降は画面の状態として持つ
 * - クリアを記録するときは、保存先の最新の値を読み直して合わせてから書く。別のタブで先にクリアした
 *   記録を、このタブの古い状態で上書きして消さないため
 * - 保存に失敗しても画面の状態は更新する（このタブを開いている間はクリア済みとして表示する）
 * - 読み書きは状態の更新関数の外で行う。StrictMode で更新関数が2回呼ばれても、保存が二重にならないようにするため
 */
export function useProgress(storage?: ProgressStorage | null) {
  const [progress, setProgress] = useState<Progress>(() => loadProgress(storage));

  const markCleared = useCallback(
    (scenarioId: string) => {
      const latest = markScenarioCleared(loadProgress(storage), scenarioId);
      saveProgress(latest, storage);
      setProgress((previous) => mergeProgress(previous, latest));
    },
    [storage],
  );

  const isCleared = useCallback((scenarioId: string) => progress.clearedScenarioIds.includes(scenarioId), [progress]);

  return { progress, isCleared, markCleared };
}
