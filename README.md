# Seflo（セフロ）

`Seflo` ｜ 動きでわかるサイバーセキュリティ入門

情シス部門の初心者がつまずきやすい「目に見えない攻撃と防御の動き」を、親しみやすいイラストとアニメーションで見せる学習 Web アプリです。1つのシナリオを「1. 攻撃を見る → 2. 防御を配置 → 3. 防御を検証」の順に体験し、防御なし／ありの違いを体感します。

## 特徴（MVP）
- **シナリオ**：フィッシング詐欺と多要素認証（MFA）／（Phase 2）中継型のフィッシングとパスキー（偽サイトが入力と本人確認を本物へ中継する手口を、パスキーが止める：[ADR-016](docs/maintenance/03_decision_records_adr.md)）／（Phase 2）差出人を偽るメールと送信元の認証（取引先になりすました振込先の変更の偽メールを、受け取る側のサーバーが SPF・DKIM・DMARC で止める：[ADR-017](docs/maintenance/03_decision_records_adr.md)）／（Phase 2）偽の Wi-Fi の盗み見と通信の暗号化（店と同じ名前の偽の Wi-Fi で ID とパスワードを盗み見る手口を、通信の暗号化が止める：[ADR-018](docs/maintenance/03_decision_records_adr.md)）／（Phase 2）SQLインジェクションとプレースホルダ（通販サイトの検索欄に混ぜた命令が動いてしまう手口を、命令と入力を分ける書き方が止める。WAF の役割と限りも説明する：[ADR-019](docs/maintenance/03_decision_records_adr.md)）／（Phase 2）ランサムウェアと切り離したバックアップ（VPN 機器から入り込み、ファイルと控えまで暗号化しようとする手口に対し、ネットワークから切り離した控えが無事に残り、元に戻せる。持ち出された情報は戻らないことも見せる：[ADR-020](docs/maintenance/03_decision_records_adr.md)）／（Phase 2）DDoS 攻撃と CDN（乗っ取られたたくさんの機器から一斉に押し寄せるアクセスを、CDN が会社の回線に入る前で分けて受け止め、お客さんが使い続けられる。送り元ごとの回数の制限の役割と限りも説明する：[ADR-022](docs/maintenance/03_decision_records_adr.md)）
- **なぜ引っかかるのかが分かる**：攻撃を見終えたら、偽メールの見本に番号の印を付けて「本物そっくり」「急がせる」「見分けにくいアドレス」などの手口を解説する（[ADR-011](docs/maintenance/03_decision_records_adr.md)）。
- **なぜ防げるのかが分かる**：防御に成功したら、攻撃者が通る関門（「IDとパスワード」は通ってしまい、「スマホでの承認」で止まる）と、防げる理由・それでも気を付けることを解説する（[ADR-012](docs/maintenance/03_decision_records_adr.md)）。
- **防御を選んで確かめる**：正しい防御なら攻撃が弾かれ、間違った防御ならすり抜けて被害が出る。どちらも「なぜそうなったか」を解説する。中継型・送信元の認証・偽の Wi-Fi・SQLインジェクション・ランサムウェア・DDoS のシナリオでは、防げなかった理由を、押すと開く欄で段階に分けても説明する（[ADR-016](docs/maintenance/03_decision_records_adr.md)・[ADR-017](docs/maintenance/03_decision_records_adr.md)・[ADR-018](docs/maintenance/03_decision_records_adr.md)・[ADR-019](docs/maintenance/03_decision_records_adr.md)・[ADR-020](docs/maintenance/03_decision_records_adr.md)・[ADR-022](docs/maintenance/03_decision_records_adr.md)）。
- **データ駆動**：シナリオは JSON ファイルで定義し、読み込み時に Zod で検証する（[ADR-003](docs/maintenance/03_decision_records_adr.md)）。
- **PC は横並び・スマホは縦並び**：画面幅 768px を境にレイアウトを自動で切り替える。
- **解説を読まなくても分かる演出**：攻撃が届いた瞬間・弾かれた瞬間に、警告の輪や衝撃波・揺れで「どこで何が起きたか」を示す。社員が偽のログイン画面に入力するしぐさ（吹き出し）と、入り込んだ攻撃者が情報を持ち出す動きも見せる（[ADR-013](docs/maintenance/03_decision_records_adr.md)）。
- **クリア済みバッジ**：防御に成功したシナリオは、ヘッダーに「クリア済み」と表示する。
- **シナリオ一覧**：シナリオが2つ以上になると、トップに一覧が出て、番号順に選べる（クリアしたものに目印）。学習画面は `#/scenario/<id>` の URL で直接開ける。シナリオが1つだけの間は、一覧を飛ばして学習画面を開く（[ADR-015](docs/maintenance/03_decision_records_adr.md)）。
- **外部通信ゼロ・維持費ゼロ**：サーバー・DB・認証・解析・エラー監視サービスを持たない完全静的サイト。進捗（クリア状態）はこのブラウザの `localStorage` だけに保存する（[ADR-001](docs/maintenance/03_decision_records_adr.md)）。

## 情報の扱い
Seflo は、お名前・メールアドレスなどの情報を集めず、外部へ送信もしません。アクセス解析・広告もありません。ブラウザにも、この置き場所以外からの読み込みや外部への通信をしないよう、CSP（Content-Security-Policy）で指示しています。クリアの記録は、お使いのブラウザの `localStorage` にだけ保存します。不具合は GitHub の Issue からお知らせください（個人情報は書かないでください）。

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

開発サーバーでは `http://localhost:5173/#icons` でイラスト見本（12点 × 3状態と、しぐさの吹き出し）を開けます。本番ビルドには含めません。

環境変数は現時点で不要です（[.env.example](.env.example)）。

## 開発の進み具合
- [x] **Step 0**：土台（Git・CI・Vite 雛形・要件定義書の改訂・ADR・コスト内訳）
- [x] **Step 1**：シナリオのスキーマと検証・ステップ再生ロジック・ユニットテスト（109件）・動作確認画面
- [x] **Step 2**：統一仕様のフラット SVG イラスト（8点 × 3状態・名前→SVG の対応表・ファビコン。テスト計181件）
- [x] **Step 3**：メイン学習画面（横並び／縦並びのステージ・通信の弧とアセットの移動・防御配置・正解／誤答の演出・用語ポップアップ・下部の再生バー・キー操作。テスト計274件）
- [x] **Step 4**：進捗保存（クリア済みバッジ）・フォールバックのエラー画面と例外の捕捉・着いた瞬間の演出とテンポの調整・受け入れ基準の確認（テスト計355件。結果は [DEPLOYMENT_CHECKLIST.md](DEPLOYMENT_CHECKLIST.md)）
- [x] **追加**：手口のふりかえり「なぜ引っかかってしまうのか」（偽メールの見本・例示用ドメインの検査・解説文の書き直し：ADR-011。見本が無いときの案内文を、どの手口にも当てはまる言い方にした：ADR-021）
- [x] **追加**：防げた理由「なぜ MFA で防げたのか」（関門の図・理由・気を付けること。成功したときだけ：ADR-012。テスト計417件）

- [x] **Stage 2（公開前ゲート）**：「情報を収集・送信しない」旨のフッター（LEGAL-02）・問題報告の窓口（GitHub の Issue とテンプレート）・二要素認証・`main` のブランチ保護・Cloudflare Pages での公開（https://seflo.pages.dev ）・ロールバックの試行・初心者による確認まで完了。確認の結果で、防げた理由の言い過ぎを直し（ADR-012 の改訂）、結果パネルを画面に入れるようにした。中継型の手口で MFA でも防げない理由を、開け閉めできる欄で4段階に説明した（テスト計429件）
- [x] **Phase 2：演出のしぐさ**（[Issue #4](https://github.com/tomimoapp119/seflo/issues/4)）：偽のログイン画面に入力するしぐさ（吹き出し）と、情報を持ち出すステップ4を追加し、手口のふりかえりに気付けるかを確かめ直した（ADR-013。テスト計482件）
- [x] **Phase 2：セキュリティヘッダー**：CSP（読み込みを同じ置き場所だけに絞る）・枠への埋め込みの禁止などを `public/_headers` で付け、テストと CI で緩みを検査する。Zod は文字列からコードを作らない設定で動かす（ADR-014。テスト計502件）
- [x] **Phase 2：シナリオ一覧画面**：URL の `#` で一覧と学習画面を切り替え、並びはシナリオ JSON の `order` で決める。進捗を一覧と学習画面で共有し、切り替えたら見出しへフォーカスを移す。シナリオが1つの間は一覧を飛ばす（ADR-015。テスト計546件）

- [x] **Phase 2：中継型のフィッシングとパスキー**（[Issue #6](https://github.com/tomimoapp119/seflo/issues/6)）：偽サイトが入力と本人確認を本物へ中継し、通行証を写し取る流れを6ステップで見せる。選択肢はスマホでの承認・パスキー・確認コードの3つで、パスキーだけが止める。偽サイトを攻撃する側として扱い、スマホの縦並びはノードが4つでも1画面に収める。防げなかった理由を、押すと開く欄で段階に分けて説明する。2つ目のシナリオのため、トップにシナリオ一覧が出る（ADR-016。テスト計627件）
- [x] **Phase 2：差出人を偽るメールと送信元の認証**（[Issue #5](https://github.com/tomimoapp119/seflo/issues/5)）：取引先になりすました「振込先口座変更のお願い」が会社のメールサーバーを通って届き、振り込んでしまう流れを3ステップで見せる。選択肢はウイルス検査・送信元の認証・暗号化の3つで、送信元の認証だけが1つ目で止める。よく似たドメインなど、認証を通る偽メールがあることも伝える。偽メールの見本はリンクを省けるようにし、同梱の全シナリオで答えを見せない決まりをテストで確かめる（ADR-017。テスト計695件）
- [x] **Phase 2：偽の Wi-Fi の盗み見と通信の暗号化**（[11 カテゴリ要件一覧](docs/requirements_11cat.md) 2-2 の中間者攻撃）：出張先のカフェで、店と同じ名前の偽の Wi-Fi を通った ID とパスワードが盗み見られ、業務システムから情報を持ち出される流れを4ステップで見せる。選択肢は鍵マークの付いた Wi-Fi・定期的なパスワード変更・暗号化の3つで、暗号化だけが1つ目で止める。Wi-Fi の鍵マークとブラウザの鍵マークは守る範囲が違うこと、暗号化されていても似たアドレスの偽サイトや警告に気を付けることも伝える。偽の Wi-Fi は攻撃する側として扱い、防御スロットをその手前に置く（ADR-018。テスト計730件）
- [x] **Phase 2：SQLインジェクションとプレースホルダ**（[11 カテゴリ要件一覧](docs/requirements_11cat.md) 2-2）：入力をそのまま命令文につなげている通販サイトの検索欄から、会員全員の情報を抜き出される流れを4ステップで見せる。選択肢はファイアウォール・命令と入力を分ける・暗号化の3つで、命令と入力を分ける書き方だけが2つ目で止める。WAF は選択肢に入れず（正解が2つになるため）、成功したときの詳しい説明で、補助の守りとしての役割と限りを IPA の資料に沿って説明する。攻撃の入力が届いただけのステップは、届いても被害にしない印で表す（ADR-019。テスト計791件）
- [x] **Phase 2：ランサムウェアと切り離したバックアップ**（[11 カテゴリ要件一覧](docs/requirements_11cat.md) 2-2）：更新されていない VPN 機器から入り込んだ攻撃者が、ファイルサーバーの情報を持ち出し、ファイルと控えまで暗号化しようとして身代金を求める流れを5ステップで見せる。選択肢は切り離したバックアップ・毎日のバックアップ・クラウドと同期するフォルダの3つで、切り離したバックアップだけが4つ目で止める。守れたときだけ再生する「復旧のステップ」を足し、控えからファイルを元に戻すところを見せる（入口の機器は被害のまま、持ち出された情報は戻らない）。あわせて、防御配置の「防御スロット」の名札を、ノードの絵と名前に重ならない場所へ計算で置くようにした（ADR-020。テスト計931件）
- [x] **Phase 2：DDoS 攻撃と CDN**（[11 カテゴリ要件一覧](docs/requirements_11cat.md) 2-2）：攻撃者が乗っ取ったたくさんの機器から、通販サイトへアクセスを一斉に送りつけ、お客さんが買い物できなくなる流れを3ステップで見せる。同じアセットを5つ、少しずつずらして一斉に動かすステップ（`swarm`）を足した。選択肢はサーバーを性能の高いものに替える・ファイアウォール・CDN の3つで、CDN だけが2つ目で止める。守れたときは、お客さんのアクセスが届き、いつもどおり買い物ができる場面を見せる。送り元ごとの回数の制限（レート制限）は選択肢に入れず、成功したときの詳しい説明で、役立つ場面と限りを説明する（ADR-022。テスト計1054件）

Phase 2 の Issue（#4〜#6）と、2-2 の4つのシナリオ（中間者攻撃・SQLインジェクション・ランサムウェア・DDoS）は、すべて対応済み。偽メールの見本が無いときの手口のふりかえりの案内文は、ADR-021 で直した（テスト計938件）。ほかの候補は、ADR-017〜ADR-022 の再評価トリガー（よく似たドメインの偽メールを動きで見せる・届いても被害にしないステップに中立の演出を出す・守れたときにお客さんの側にも目印を付けるなど）。

各 Step の依頼内容は [seflo_ai.md](seflo_ai.md) にあります（要件定義書と食い違う場合は要件定義書を優先）。

## ドキュメント
| 文書 | 内容 |
|---|---|
| [docs/requirements.md](docs/requirements.md) | 要件定義書（機能・画面・シナリオ JSON・非機能要件・受け入れ基準） |
| [docs/requirements_11cat.md](docs/requirements_11cat.md) | 11 カテゴリ要件一覧（対象外の項目と理由を含む） |
| [DEPLOYMENT_CHECKLIST.md](DEPLOYMENT_CHECKLIST.md) | 公開前チェックリスト（Stage 1〜3）と受け入れ基準の確認記録 |
| [docs/specs/01_business_and_pricing.md](docs/specs/01_business_and_pricing.md) | 事業・料金（無償・広告なし） |
| [docs/specs/02_data_model_and_privacy.md](docs/specs/02_data_model_and_privacy.md) | データの置き場所・進捗の保存形式・プライバシー |
| [docs/specs/03_api_and_ai_prompts.md](docs/specs/03_api_and_ai_prompts.md) | 外部 API・AI（対象外の理由と内部の入力の契約） |
| [docs/specs/04_ui_ux_and_workflows.md](docs/specs/04_ui_ux_and_workflows.md) | 画面の一覧・学習の流れ・エッジ状態 |
| [docs/maintenance/00_architecture_and_code_map.md](docs/maintenance/00_architecture_and_code_map.md) | 構成とコード地図・テストの地図 |
| [docs/maintenance/01_operations_runbook.md](docs/maintenance/01_operations_runbook.md) | 運用手順（変更・シナリオ追加・公開・ロールバック・定期点検） |
| [docs/maintenance/02_troubleshooting_playbook.md](docs/maintenance/02_troubleshooting_playbook.md) | トラブル対応（画面・開発時・CI） |
| [docs/maintenance/03_decision_records_adr.md](docs/maintenance/03_decision_records_adr.md) | 設計判断の記録（ADR） |
| [docs/maintenance/04_audit_and_controls_rcm.md](docs/maintenance/04_audit_and_controls_rcm.md) | 監査統制マトリクス（ITGC / ITAC / LEGAL）と公開前のギャップ |
| [docs/maintenance/05_cloud_services_manual.md](docs/maintenance/05_cloud_services_manual.md) | 利用するサービスと保守の手引き |
| [docs/maintenance/06_cost_breakdown_and_unit_economics.md](docs/maintenance/06_cost_breakdown_and_unit_economics.md) | コスト内訳・費用が発生しうる箇所と回避策 |
| [docs/maintenance/07_developer_onboarding.md](docs/maintenance/07_developer_onboarding.md) | 開発者向けの始め方 |
| [docs/maintenance/08_access_and_handover_checklist.md](docs/maintenance/08_access_and_handover_checklist.md) | 権限と引き継ぎ |
| [docs/maintenance/09_customer_support_playbook.md](docs/maintenance/09_customer_support_playbook.md) | 問い合わせ対応（返信のひな形） |
