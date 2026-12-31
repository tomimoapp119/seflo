import { MotionConfig } from 'motion/react';
import { Suspense, lazy, useSyncExternalStore } from 'react';
import { MainScreen } from './components/MainScreen.tsx';
import { ErrorScreen } from './components/errors/ErrorScreen.tsx';
import { loadBundledScenarios, type ScenarioLoadError, type ScenarioLoadResult } from './data/loadScenarios.ts';

/**
 * アプリのルートコンポーネント
 *
 * 設計意図:
 * - 同梱シナリオの検証はモジュール読み込み時に1回だけ行う。描画のたびに検証・ログ出力しないため
 *   （StrictMode の二重描画でエラーログが重複するのも防ぐ）
 * - テストから任意の読み込み結果を渡せるよう、読み込み結果を props で差し替えられるようにする
 * - MotionConfig reducedMotion="user"：OS で「動きを減らす」が有効なら、拡大・移動などの変形アニメーションを
 *   Motion 側でも止める（アセットの移動は MainScreen が別途フェードに切り替える：要件定義書 4.3）
 * - 表示できるシナリオが無いときは、フォールバックのエラー画面を出す（要件定義書 3.5・6-1 の Error / Empty）。
 *   一部のシナリオだけが壊れている場合は、使えるシナリオで学習を続けられるようにする（壊れた分はコンソールに記録済み）
 */
const bundledScenarios = loadBundledScenarios();

/** 検証エラーを「ファイル名：場所：理由」の行にする（開発者へ知らせるときに添えてもらう情報） */
function toErrorDetails(errors: readonly ScenarioLoadError[]): string[] {
  return errors.flatMap((error) =>
    error.issues.length > 0 ? error.issues.map((issue) => `${error.file}：${issue.path}：${issue.message}`) : [error.file],
  );
}

/**
 * イラスト見本（開発時だけ `/#icons` で開く）
 * 設計意図: 本番ビルドでは import.meta.env.DEV が false に置き換わり、読み込み処理ごと取り除かれる
 */
const DevIconGallery = import.meta.env.DEV
  ? lazy(() => import('./components/dev/IconGallery.tsx').then((module) => ({ default: module.IconGallery })))
  : null;

function subscribeHash(onChange: () => void) {
  window.addEventListener('hashchange', onChange);
  return () => window.removeEventListener('hashchange', onChange);
}

function useLocationHash(): string {
  return useSyncExternalStore(subscribeHash, () => window.location.hash, () => '');
}

export function App({ loadResult = bundledScenarios }: { loadResult?: ScenarioLoadResult }) {
  const hash = useLocationHash();
  const scenario = loadResult.scenarios[0];

  if (DevIconGallery && hash === '#icons') {
    return (
      <main className="mx-auto max-w-3xl p-6">
        <Suspense fallback={null}>
          <DevIconGallery />
        </Suspense>
      </main>
    );
  }

  return (
    <MotionConfig reducedMotion="user">
      {scenario ? (
        <MainScreen key={scenario.id} scenario={scenario} />
      ) : loadResult.errors.length > 0 ? (
        <ErrorScreen
          title="シナリオを読み込めませんでした"
          message="学習用のデータ（シナリオ）に問題があり、画面を表示できません。"
          details={toErrorDetails(loadResult.errors)}
        />
      ) : (
        <ErrorScreen title="表示できるシナリオがありません" message="学習用のデータ（シナリオ）が見つかりませんでした。" />
      )}
    </MotionConfig>
  );
}
