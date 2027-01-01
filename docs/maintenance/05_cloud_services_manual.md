# 05. 利用するサービスと保守の手引き（Seflo）

- **作成日**：2026-12-31 / **最終更新日**：2027-01-01
- 専門家でなくても保守できるよう、「何に使っているか」「どこで何をするか」だけをまとめる。費用は [06 コスト内訳](06_cost_breakdown_and_unit_economics.md)。

## 1. サービスの一覧

| サービス | 何に使うか | プラン | 状態 |
|---|---|---|---|
| GitHub（リポジトリ） | ソースコードと変更履歴の保管 | Free | 利用中 |
| GitHub Actions | 変更のたびの自動検査（秘密情報・脆弱性・型・テスト・ビルド） | Free | 利用中 |
| Cloudflare Pages | 完成した静的ファイルの公開 | Free（`*.pages.dev`） | 利用中（https://seflo.pages.dev 。設定の記録は [DEPLOYMENT_CHECKLIST](../../DEPLOYMENT_CHECKLIST.md)） |

使わないもの：Firebase・GCP・データベース・認証・アクセス解析・エラー監視（Sentry 等）・Web フォント・CDN（ADR-001 / ADR-002）。

## 2. GitHub
- **見る場所**：リポジトリの「Actions」タブで、自動検査の結果（緑＝合格、赤＝不合格）を見る。赤のときは [02 トラブル対応](02_troubleshooting_playbook.md) の 3。
- **守ること**：アカウントの二要素認証を有効にする。課金の利用上限（spending limit）は $0 のまま変えない（超えても請求されず、実行が止まるだけ）。
- **設定済み**：`main` ブランチの保護（CI が通らない変更を入れない。ruleset `protect-main`）。
- **年1回**：CI のアクションの版を見直す（実行結果に Node.js の非推奨の警告が出ていないか：[01 運用手順](01_operations_runbook.md) の 2-C）。

## 3. Cloudflare Pages
- **仕組み**：GitHub の `main` に変更が入ると、Cloudflare が自動で `npm run build` を実行し、`dist` の中身を公開する。
- **見る場所**：管理画面のプロジェクトのデプロイ一覧で、成功・失敗と、公開中の版を見る。
- **困ったとき**：新しい版で問題が出たら、デプロイ一覧から前の正常な版へ戻す（[01 運用手順](01_operations_runbook.md) の 3）。
- **守ること**：アカウントの二要素認証を有効にする。作業ブランチのプレビュー用ビルドは止め、無料枠（ビルド月500回）に収める。
- **レスポンスヘッダー**：`public/_headers` に書いたヘッダー（CSP など）を、Cloudflare が静的ファイルの応答に付ける。管理画面での設定は要らない（ADR-014）。上限は規則 100 件・1 行 2,000 文字。Pages Functions（今は使っていない）の応答には付かない。
- **Cloudflare が既定で付けるヘッダー**（2027-01-01 に本番の応答で確認）：`x-content-type-options: nosniff`・`referrer-policy`・`access-control-allow-origin: *`・NEL と Report-To。NEL は、ページの読み込みに失敗したとき、利用者のブラウザから Cloudflare へ報告を送らせる頼み（成功したときは送らない設定）。Seflo は `_headers` で取り消している。2027-01-01 に本番の応答で、Cloudflare の NEL の代わりに `nel: {"max_age":0}` だけが付き、Report-To も付かなくなったことを確かめた（ADR-014）。
- **ほかのアプリと共有**：Cloudflare のアカウントと GitHub との連携は、ほかのアプリと共通。ビルドの順番待ち・無料枠・連携の一覧・権限がほかのアプリの影響を受ける（[06 コスト内訳](06_cost_breakdown_and_unit_economics.md) の 3・[08 権限と引き継ぎ](08_access_and_handover_checklist.md)）。

## 4. 鍵・秘密情報
- アプリにも CI にも、自分で管理する秘密情報はない。CI の `GITHUB_TOKEN` は GitHub が実行のたびに自動で発行・失効させるもので、保管・更新の作業はない。
