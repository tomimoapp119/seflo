# 02. トラブル対応（Seflo）

- **作成日**：2026-12-31 / **最終更新日**：2027-01-01
- コンソールのログは `[Seflo:場所]` で始まる。開発者ツールのコンソールで `Seflo:` と絞り込むと探しやすい。

## 1. 画面に出る症状

| 症状 | 主な原因 | 確かめ方 | 対処 |
|---|---|---|---|
| 「シナリオを読み込めませんでした」 | シナリオ JSON がスキーマに合わない（存在しないノード名・文字数超過・正解の食い違い等） | 画面の「開発者向けの情報」（`ファイル名：場所：理由`）、コンソールの `[Seflo:ScenarioLoader]` | 示された場所を直す。`npm test` で同梱シナリオの検証テストを通す |
| 「表示できるシナリオがありません」 | `src/data/scenarios/` に JSON が無い | ファイルの有無 | シナリオを置く |
| 「問題が発生しました」 | 描画中の例外（プログラムの不具合） | 画面のエラーの種類、コンソールの `[Seflo:ErrorBoundary]`（コンポーネント階層の先頭5行付き） | 階層から部品を特定し、再現するテストを書いてから直す |
| クリア済みバッジが次に開いたとき消えている | プライベートブラウズ・保存の禁止・サイトデータの削除 | コンソールの `[Seflo:Progress] 進捗を保存できませんでした`（`error` に種類） | 仕様どおり（そのタブの間だけ表示）。利用者には通常のウィンドウでの利用を案内する（09） |
| バッジが出ない・進捗が戻った | 保存データが壊れている・別の形式 | コンソールの `[Seflo:Progress] 保存された進捗の形式が正しくないため…`（`problem` に理由） | 仕様どおり初期状態に戻る。次にクリアすると正しい形で保存し直される |
| アセットが動かず、その場でふわっと出る | OS の「視差効果を減らす／アニメーションを減らす」設定 | OS の設定 | 仕様どおり（要件定義書 4.3） |
| 結果パネルが出ない | 着いた瞬間の演出の合図が届いていない | `getStepImpact` が輪のない演出を返していないか（テスト「必ず輪を1つ以上含める」） | 規則を直し、テストを足す（ADR-010） |
| Space を押しても再生しない | ボタンや選択肢にフォーカスがある | — | 仕様どおり（二重動作の防止：要件定義書 4.3）。ステージの外の余白を押してから操作する |
| 公開後に画面が白い・見た目が崩れる・一部が動かない（手元の開発サーバーでは動く） | CSP が読み込みを止めている。インラインの script・style や外部の資源を足した、または依存の更新でライブラリが `<style>` の差し込みや `eval` の類を始めた | 本番のコンソールの「Refused to load / execute / apply … because it violates the following Content Security Policy directive: "…"」。止められた指示（`script-src` など）と読み込み先が書かれている | まず前の正常なデプロイへロールバックする（[01 運用手順](01_operations_runbook.md) の 3）。そのうえで、CSP を緩めずに済むようコードを直す。どうしても要るときは ADR-014 を見直してから `_headers` を変える（01 の 2-D） |

## 2. 開発時の症状

| 症状 | 原因 | 対処 |
|---|---|---|
| コンソールに「You have Reduced Motion enabled on your device…」 | Motion が開発時だけに出す案内。OS の「動きを減らす」が有効なとき | 対処不要（本番ビルドでは出ない） |
| 進捗の警告が2回出る | 開発時の StrictMode で初期化が2回走る | 対処不要（本番では1回） |
| `npm run dev` で「Port 5173 is already in use」 | 別のアプリ（姉妹アプリ等）の開発サーバーが同じポートを使っている | `npx vite --port 5174` のように別のポートで起動する |
| テストが jsdom まわりで失敗する | 奇数版の Node.js（例：v25）は jsdom の依存の対応外 | LTS 版（22 / 24 / 26）を使う（ADR-006） |
| `/#icons` で見本が開かない | 本番ビルド（`vite preview`）では含めない | `npm run dev` で開く |

## 3. CI の失敗

| ジョブ | 原因 | 対処 |
|---|---|---|
| Secret Scan（gitleaks） | 秘密情報らしき文字列をコミットした | 実際の秘密情報なら、まず発行元で無効化する。その後、履歴から消し、`.env*` に移す |
| Dependency vulnerability audit | 依存に高深刻度の脆弱性 | `npm audit` で該当パッケージを確かめ、更新を判断する（01 の 2-B） |
| Unit tests / Typecheck / Build | コードの不具合 | 手元で同じコマンドを実行して直す |
| Verify no public source maps | `dist/` に `.map` が出た | `vite.config.ts` の `build.sourcemap: false` を確かめる |
| Verify security headers file in dist | ビルドの出力に `_headers` が無い、または CSP の行が無い | `public/_headers` があるか、CSP の行が「2 文字の字下げ＋`Content-Security-Policy: `」で始まっているかを確かめる（ADR-014） |
| （警告）Annotations に「Node.js XX is deprecated … being forced to run on Node.js YY」 | CI のアクションが、サポートの終わる版の Node.js を対象にしている。今は新しい版で無理に動かされているだけで、いつ動かなくなってもおかしくない | 失敗する前に、そのアクションを新しいメジャー版へ上げる（[01 運用手順](01_operations_runbook.md) の 2-C） |

## 4. 公開（Cloudflare Pages）の症状

| 症状 | 原因 | 対処 |
|---|---|---|
| `main` へ入れたのに、ビルドがなかなか始まらない（順番待ちのまま） | 同時に動くビルドは、アカウントで1つ。アカウントを共有しているほかのアプリのビルドが動いている | 待てば順に動く。急ぎの不具合なら、先に前の正常なデプロイへロールバックする（[01 運用手順](01_operations_runbook.md) の 3・[06 コスト内訳](06_cost_breakdown_and_unit_economics.md) の 3） |
| `main` へ入れても、ビルドが始まらない（一覧に出てこない） | GitHub との連携の対象リポジトリの一覧から `seflo` が外れた（ほかのアプリの設定を変えたときなど） | GitHub の Settings → Applications → Installed GitHub Apps の「Cloudflare Workers and Pages」→ Configure で、`seflo` が選ばれているかを確かめる（画面名は変わることがある）（[08 権限と引き継ぎ](08_access_and_handover_checklist.md)） |
