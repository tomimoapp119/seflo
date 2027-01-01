import { MotionConfig } from 'motion/react';
import { Suspense, lazy, useEffect, useState } from 'react';
import { MainScreen } from './components/MainScreen.tsx';
import { ScenarioListScreen } from './components/ScenarioListScreen.tsx';
import { ErrorScreen } from './components/errors/ErrorScreen.tsx';
import { loadBundledScenarios, type ScenarioLoadError, type ScenarioLoadResult } from './data/loadScenarios.ts';
import { useLocationHash } from './hooks/useLocationHash.ts';
import { useProgress } from './hooks/useProgress.ts';
import { parseRoute, resolveScreen, screenKey, screenTitle } from './navigation/appRoute.ts';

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
 * - どの画面を出すかは URL の # の後ろだけで決める（src/navigation/appRoute.ts：ADR-015）。
 *   シナリオが1つだけのときは一覧を飛ばして学習画面を出す
 * - 進捗（クリアの記録）は App が持ち、一覧と学習画面へ配る。どちらの画面でも同じ記録を見せるため（ADR-010 の再評価トリガー）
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

export function App({ loadResult = bundledScenarios }: { loadResult?: ScenarioLoadResult }) {
  const hash = useLocationHash();
  const { isCleared, markCleared } = useProgress();
  const screen = resolveScreen(parseRoute(hash), loadResult.scenarios, { allowIcons: DevIconGallery !== null });

  // 画面が切り替わったか。ページを開いた最初の画面では見出しへフォーカスを移さず、切り替えた後だけ移す
  // （描画中に前の値と比べて更新する React の定石。MainScreen の「着いたか」と同じ形）
  const currentKey = screenKey(screen);
  const [navigation, setNavigation] = useState({ key: currentKey, navigated: false });
  if (navigation.key !== currentKey) setNavigation({ key: currentKey, navigated: true });
  const focusHeadingOnMount = navigation.key === currentKey ? navigation.navigated : true;

  // タブの題名。ブラウザの履歴・ブックマークで、どの画面かが分かるようにする
  const title = screenTitle(screen);
  useEffect(() => {
    document.title = title;
  }, [title]);

  if (screen.kind === 'icons' && DevIconGallery) {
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
      {screen.kind === 'scenario' ? (
        <MainScreen
          key={screen.scenario.id}
          scenario={screen.scenario}
          cleared={isCleared(screen.scenario.id)}
          onCleared={markCleared}
          showBackToList={loadResult.scenarios.length > 1}
          focusHeadingOnMount={focusHeadingOnMount}
        />
      ) : screen.kind === 'list' ? (
        <ScenarioListScreen
          scenarios={loadResult.scenarios}
          isCleared={isCleared}
          notFound={screen.notFound}
          focusHeadingOnMount={focusHeadingOnMount}
        />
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
