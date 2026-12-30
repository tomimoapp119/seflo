# Seflo（セフロ）

`Seflo` ｜ 動きでわかるサイバーセキュリティ入門

情シス部門の初心者がつまずきやすい「目に見えない攻撃と防御の動き」を、親しみやすいイラストとアニメーションで見せる学習 Web アプリです。1つのシナリオを「1. 攻撃を見る → 2. 防御を配置 → 3. 防御を検証」の順に体験し、防御なし／ありの違いを体感します。

## 特徴（MVP）
- **シナリオ**：フィッシング詐欺と多要素認証（MFA）
- **防御を選んで確かめる**：正しい防御なら攻撃が弾かれ、間違った防御ならすり抜けて侵入される。どちらも「なぜそうなったか」を解説する。
- **データ駆動**：シナリオは JSON ファイルで定義し、読み込み時に Zod で検証する（[ADR-003](docs/maintenance/03_decision_records_adr.md)）。
- **PC は横並び・スマホは縦並び**：画面幅 768px を境にレイアウトを自動で切り替える。
- **外部通信ゼロ・維持費ゼロ**：サーバー・DB・認証・解析・エラー監視サービスを持たない完全静的サイト。進捗（クリア状態）はこのブラウザの `localStorage` だけに保存する（[ADR-001](docs/maintenance/03_decision_records_adr.md)）。

## 技術スタック
- **UI**：React 19 + TypeScript 7 + Vite 8 + Tailwind CSS v4
- **アニメーション**：Motion 15（`motion/react`）
- **スキーマ検証**：Zod 4
- **テスト**：Vitest 5 + Testing Library + jsdom
- **ホスティング想定**：Cloudflare Pages 無料枠（`*.pages.dev`）

## クイックスタート

> 前提：Node.js の LTS 版（`^22.22.2 || ^24.15.0 || >=26.0.0`）。CI は Node.js 24 で実行する。

```bash
# 1. 依存パッケージ導入
npm install

# 2. 開発サーバー起動（http://localhost:5173）
npm run dev

# 3. 品質・セキュリティゲート
npm run typecheck
npm test
npm run build
npm audit --omit=dev --audit-level=high
```

開発サーバーでは `http://localhost:5173/#icons` でイラスト見本（8点 × 3状態）を開けます。本番ビルドには含めません。

環境変数は現時点で不要です（[.env.example](.env.example)）。

## 開発の進み具合
- [x] **Step 0**：土台（Git・CI・Vite 雛形・要件定義書の改訂・ADR・コスト内訳）
- [x] **Step 1**：シナリオのスキーマと検証・ステップ再生ロジック・ユニットテスト（109件）・動作確認画面
- [x] **Step 2**：統一仕様のフラット SVG イラスト（8点 × 3状態・名前→SVG の対応表・ファビコン。テスト計181件）
- [x] **Step 3**：メイン学習画面（横並び／縦並びのステージ・通信の弧とアセットの移動・防御配置・正解／誤答の演出・用語ポップアップ・下部の再生バー・キー操作。テスト計274件）
- [ ] **Step 4**：進捗保存・エラー画面・演出調整・受け入れ基準の確認

各 Step の依頼内容は [seflo_ai.md](seflo_ai.md) にあります（要件定義書と食い違う場合は要件定義書を優先）。

## ドキュメント
| 文書 | 内容 |
|---|---|
| [docs/requirements.md](docs/requirements.md) | 要件定義書（機能・画面・シナリオ JSON・非機能要件・受け入れ基準） |
| [docs/requirements_11cat.md](docs/requirements_11cat.md) | 11 カテゴリ要件一覧（対象外の項目と理由を含む） |
| [docs/maintenance/03_decision_records_adr.md](docs/maintenance/03_decision_records_adr.md) | 設計判断の記録（ADR） |
| [docs/maintenance/06_cost_breakdown_and_unit_economics.md](docs/maintenance/06_cost_breakdown_and_unit_economics.md) | コスト内訳・費用が発生しうる箇所と回避策 |

`docs/specs/`、`docs/maintenance/` の残り（00〜02, 04, 05, 07〜09）と `DEPLOYMENT_CHECKLIST.md` は Step 4 で作成します。
