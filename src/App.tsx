import { MotionConfig } from 'motion/react';
import { Suspense, lazy, useSyncExternalStore } from 'react';
import { MainScreen } from './components/MainScreen.tsx';
import { AppHeader } from './components/layout/AppHeader.tsx';
import { loadBundledScenarios, type ScenarioLoadResult } from './data/loadScenarios.ts';

/**
 * アプリのルートコンポーネント
 *
 * 設計意図:
 * - 同梱シナリオの検証はモジュール読み込み時に1回だけ行う。描画のたびに検証・ログ出力しないため
 *   （StrictMode の二重描画でエラーログが重複するのも防ぐ）
 * - テストから任意の読み込み結果を渡せるよう、読み込み結果を props で差し替えられるようにする
 * - MotionConfig reducedMotion="user"：OS で「動きを減らす」が有効なら、拡大・移動などの変形アニメーションを
 *   Motion 側でも止める（アセットの移動は MainScreen が別途フェードに切り替える：要件定義書 4.3）
 * - 検証エラー時の本番のフォールバック画面は Step 4 で作る。ここでは最低限の案内だけを出す
 */
const bundledScenarios = loadBundledScenarios();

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
      ) : (
        <div className="min-h-screen">
          <AppHeader />
          <main className="mx-auto max-w-5xl p-4">
            <p role="alert" className="rounded-md border-2 border-red-700 bg-red-50 p-4 text-sm text-slate-900">
              シナリオを読み込めませんでした。ページを再読み込みしても直らない場合は、開発者へお知らせください。
            </p>
          </main>
        </div>
      )}
    </MotionConfig>
  );
}
