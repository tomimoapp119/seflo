import { IconGallery } from './components/preview/IconGallery.tsx';
import { ScenarioPlayerPreview } from './components/preview/ScenarioPlayerPreview.tsx';
import { loadBundledScenarios, type ScenarioLoadResult } from './data/loadScenarios.ts';

/**
 * アプリのルートコンポーネント（Step 1 時点：ロジックの動作確認画面）
 *
 * 設計意図:
 * - 同梱シナリオの検証はモジュール読み込み時に1回だけ行う。描画のたびに検証・ログ出力しないため
 *   （StrictMode の二重描画でエラーログが重複するのも防ぐ）
 * - テストから任意の読み込み結果を渡せるよう、読み込み結果を props で差し替えられるようにする
 * - 検証エラー時の本番のフォールバック画面は Step 4 で作る。ここでは最低限の案内だけを出す
 */
const bundledScenarios = loadBundledScenarios();

export function App({ loadResult = bundledScenarios }: { loadResult?: ScenarioLoadResult }) {
  const scenario = loadResult.scenarios[0];

  return (
    <main className="mx-auto flex min-h-screen max-w-3xl flex-col items-center gap-4 p-6 text-center">
      <header>
        <h1 className="text-2xl font-bold text-blue-900">Seflo</h1>
        <p className="text-slate-700">動きでわかるサイバーセキュリティ入門</p>
      </header>

      {scenario ? (
        <ScenarioPlayerPreview key={scenario.id} scenario={scenario} />
      ) : (
        <p role="alert" className="rounded-md border-2 border-red-700 bg-red-50 p-4 text-sm text-slate-900">
          シナリオを読み込めませんでした。ページを再読み込みしても直らない場合は、開発者へお知らせください。
        </p>
      )}

      <IconGallery />
    </main>
  );
}
