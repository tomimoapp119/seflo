/**
 * アプリのルートコンポーネント（Step 0 時点の仮画面）
 *
 * 設計意図:
 * - Step 0 では土台（ビルド・テスト・CI）が通ることだけを確認するため、ヘッダー文言のみを表示する
 * - Step 1 以降で、シナリオ読み込み・学習画面に置き換える
 */
export function App() {
  return (
    <main className="mx-auto flex min-h-screen max-w-3xl flex-col items-center justify-center gap-2 p-6 text-center">
      <h1 className="text-2xl font-bold text-blue-900">Seflo</h1>
      <p className="text-slate-700">動きでわかるサイバーセキュリティ入門</p>
    </main>
  );
}
