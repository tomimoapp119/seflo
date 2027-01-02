# Seflo（プロジェクト固有ルール）

共通ルールは `~/.claude/CLAUDE.md` に従う。ここにはこのリポジトリ固有の情報だけを書く。

## 作業開始時に読む文書
- [docs/requirements.md](docs/requirements.md)：要件定義書。「（改訂）」の付いた項目が最新の確定仕様
- [seflo_ai.md](seflo_ai.md)：Step 1〜4 の実装依頼。要件定義書と食い違う場合は要件定義書を優先
- [docs/maintenance/03_decision_records_adr.md](docs/maintenance/03_decision_records_adr.md)：設計判断（最新の ADR から読む）
- [docs/maintenance/00_architecture_and_code_map.md](docs/maintenance/00_architecture_and_code_map.md)：構成とコード地図

## 技術スタック・開発フェーズ
- React 19 + TypeScript 7 + Vite 8 + Tailwind CSS v4 + Motion 15 + Zod 4
- テスト：Vitest 5 + Testing Library + jsdom。CI は Node.js 24
- 完全静的サイト（Cloudflare Pages 無料枠想定）。**Stage 2**（公開済み：https://seflo.pages.dev 。公開前ゲートは [DEPLOYMENT_CHECKLIST.md](DEPLOYMENT_CHECKLIST.md) で完了）。`main` はブランチ保護（CI 必須）のため、作業ブランチ → プルリクエストで入れる。Phase 2 の Issue（#4 のしぐさ・シナリオ一覧画面・#6 の中継型のフィッシングとパスキー・#5 の送信元の認証）と、2-2 の4つ（中間者攻撃＝偽の Wi-Fi と通信の暗号化・SQLインジェクション＝プレースホルダ・ランサムウェア＝切り離したバックアップ・DDoS＝CDN）は対応済み（ADR-013・ADR-015・ADR-016・ADR-017・ADR-018・ADR-019・ADR-020・ADR-022）

## 主なファイル
- `src/schemas/scenario.ts`：シナリオの Zod スキーマ・相互チェック・SVG が用意されている値の一覧（`NODE_TYPES` 等）・攻撃する側のノードの種類（`ATTACKER_SIDE_NODE_TYPES`）
- `src/data/scenarios/*.json`：シナリオ本体（置くだけで自動登録。ファイル名＝`id`。一覧の並びは `order`）／`src/data/loadScenarios.ts`：読み込みと検証・`order` の順に並べる
- `src/domain/scenarioPlayer.ts`：再生の状態遷移（純粋な reducer）と、勝敗・解説文などのセレクター。再生するステップの一覧（`getPlaySequence`）とステップの表示（`getStepCounter`）も置く（ADR-020）
- `src/hooks/useScenarioPlayer.ts`：タイマーだけを持つ薄いフック
- `src/components/icons/`：SVG イラスト。`IconFrame.tsx`（共通の外枠・状態の目印）、`palette.ts`（使ってよい色）、`registry.ts`（名前→SVG の対応表。しぐさの吹き出しは `GESTURE_VISUALS`）
- `src/App.tsx`：URL の `#` で一覧・学習画面・エラー画面を出し分け、進捗（`useProgress`）を持って両方の画面へ配る／`src/navigation/appRoute.ts`：`#` の読み取り・出す画面・タブの題名（純粋関数：ADR-015）
- `src/components/ScenarioListScreen.tsx`：シナリオ一覧（シナリオが2つ以上のときのトップ）
- `src/components/MainScreen.tsx`：メイン学習画面。表示だけの状態（再生を始めたか・アセットが着いたか・ポップアップ）を持つ。クリアの記録は `App` から受け取る
- `src/components/stage/`：ステージ。`stageGeometry.ts`（座標・弧・スロット位置・アセットの経路・しぐさの吹き出しの位置・「防御スロット」の名札の置き場所と、文字の大きさの見積もり `TEXT_ESTIMATES`・一斉に押し寄せるステップの5つのアセット `getAssetCopies`）、`stageStatus.ts`（イラストの状態と、着いた瞬間の演出・しぐさを出すかの規則）は純粋関数（ADR-009 / ADR-010 / ADR-013）。`StepGesture.tsx`：しぐさの吹き出し
- `src/components/controls/`：再生バー・防御パーツの選択・結果パネル／`src/components/layout/`：ヘッダー・フェーズ表示・フッター（情報の扱い・窓口）／`src/config/support.ts`：問題報告の窓口（Issue の URL）／`src/components/ui/`：ボタンの見た目・フォーカス
- `src/hooks/useMediaQuery.ts`（画面幅・動きを減らす設定）、`src/hooks/usePlayerKeyboard.ts`（Space・←→）、`src/hooks/useLocationHash.ts`（`#` の購読）、`src/hooks/useScreenEntryFocus.ts`（画面を切り替えた後の見出しへのフォーカス）
- `src/data/progressStorage.ts`（進捗の保存形式・検証・読み書き）／`src/hooks/useProgress.ts`（`App` から使うフック）
- `src/components/lure/LurePanel.tsx`：手口のふりかえり「なぜ引っかかってしまうのか」（シナリオの `lure` から、偽メールの見本と番号付きの理由を描く：ADR-011。リンクの無い見本ではボタンとリンク先を出さない：ADR-017。見出しの下の案内文は全シナリオ共通で、見本の有無で出し分ける：ADR-021）
- `src/components/ui/ExplanationDetails.tsx`：開け閉めできる詳しい説明の欄（気を付けること `cautionDetail` と、防げなかった理由 `failureDetail` で共通。出す条件は `getFailureDetails`：ADR-016）
- `src/components/explainer/DefenseExplainerPanel.tsx`：防げた理由「なぜ〇〇で防げたのか」（防御パーツの `explainer` から関門と理由を描く。出す条件は `getDefenseExplanations`：ADR-012）／`src/components/ui/NumberBadge.tsx`（番号の印）
- `src/components/errors/`（エラー画面・ErrorBoundary）／`src/utils/errorReporting.ts`（例外の要約と記録。`main.tsx` で3層を登録）
- `src/components/dev/IconGallery.tsx`：イラスト見本。開発サーバーの `/#icons` でだけ開く（本番ビルドに含めない）
- `public/_headers`：本番のレスポンスヘッダー（CSP など。Cloudflare Pages が付ける）／`tests/config/securityHeaders.test.ts`（緩んでいないかの検査：ADR-014）

## コマンド
```bash
npm run dev                              # 開発サーバー（http://localhost:5173）
npm run typecheck                        # 型チェック
npm test                                 # 全テスト
npm run build                            # 型チェック＋本番ビルド
npm audit --omit=dev --audit-level=high  # 依存の脆弱性監査
```

## このプロジェクトの制約
- 維持コストは金額・保守の手間ともに限りなくゼロ（ADR-001）。費用や定常作業が新たに発生する仕組みは、導入前に理由とコストを示して判断を仰ぐ。
- アプリ本体は外部通信ゼロ。Sentry・アクセス解析・Webフォント・CDN を使わない（ADR-001 / ADR-002）。
- シナリオは `src/data/scenarios/<id>.json` に置き、型の付いていない値として読み込んで Zod で検証する。正解パーツをコードに書き込まない（ADR-003）。
- 防御パーツの `tooltip` に答えのヒントを書かない。理由は `feedback` に書く（要件定義書 3.5）。手口のふりかえり（`lure`）にも、どの防御が効くかは書かない。
- 防げなかった理由の詳しい説明（`failureDetail`）は正解ではないパーツにだけ書き、失敗したときだけ、結果パネル（`role="status"`）の外に閉じた欄で出す。正解のパーツの名前は書かない（ADR-016）。
- 防げた理由（`explainer`）は正解のパーツにだけ書き、成功したときだけ出す（誤答で答えを見せない）。防御が万能だと誤解させないよう `caution` を添える。`caution` の「なぜ？」を掘り下げる `cautionDetail` は、はじめは閉じた欄で出す（ADR-012）。
- 偽メールの見本のアドレス・リンク先は、例示用のドメイン（example.com・〇〇.example など）だけを使う。スキーマが検査する。見本は押せる要素にしない（ADR-011）。リンク（`linkLabel`・`linkUrl`）は2つとも書くか、2つとも省く（ADR-017）。
- 防御を選ぶ前に見える文と、誤答のときに出す文に、正解のパーツの名前（かっこの中の略語も）を書かない。同梱の全シナリオで `tests/data/loadScenarios.test.ts` が検査する。全シナリオ共通の部品の文言（結果パネルの見出し・手口のふりかえりの案内文など）は、どのシナリオの被害にも当てはまる言い方にする（ADR-017・ADR-021）。
- 攻撃者が用意したノード（偽サイト・偽の Wi-Fi など）は攻撃する側の種類にし、状態は攻撃者と同じ規則にする（届いても被害にしない）。防御スロットは攻撃する側のノードの手前にも置ける（ADR-018）。縦並びの高さはノード3つ分で止め、4つ以上は段とイラストを同じ割合で縮める。同梱の全シナリオで重ならないことをテストで確かめる（ADR-016）。テストは名前の幅を見積もりで測るため、名前の長いノードはブラウザのスマホの幅でも確かめる（ADR-017）。ノードの絵は右上（状態の目印の場所）を空ける（ADR-018）。防御配置の「防御スロット」の名札は、一番狭いステージでの見積もり（`TEXT_ESTIMATES`）で、ノードの絵の枠・名前・ほかのスロットに重ならない場所を計算で選び、同梱の全シナリオでテストする。ステージの余白や、名札・名前の文字の大きさを変えたら、見積もりをブラウザで測り直す（ADR-020）。
- 攻撃の入力が届いただけで、まだ何も起きていないステップには `harmOnArrival: false` を付け、届いても被害にしない（状態も演出も変えない）。書けるのは防御で止まりうるステップではない通常のステップだけ。どのステップに付けるかはシナリオ JSON で決める（ADR-019）。元のデータを変えずに写し取るだけで、被害を受けた側が気付けないステップ（ランサムウェアの持ち出し）にも使える（ADR-020）。
- 防げたときに「元に戻す」ところを見せるステップは `recovery: true`（復旧のステップ）にする。勝敗を決めるステップで止まったときだけ再生し、攻撃フェーズと失敗では飛ばす。次へ・前へ・自動再生・ステップの表示は、再生するステップの一覧（`getPlaySequence`）で決め、`stepIndex` は `steps` の位置のまま。分母は攻撃の流れのステップ数で、守れたときの流れはそれを超えられない（スキーマが検査する）。復旧のステップが無いシナリオでは、一覧が今までの順番と同じになることを全シナリオでテストする（ADR-020）。「守れたので、お客さんがいつもどおり使える」のような、守れたときだけ見せるその後の様子にも使う（ADR-022）。
- たくさんの機器から一斉に押し寄せるステップは `swarm: true` にする。同じアセットを5つ（数は固定）、出発を少しずつずらして動かし、最後の1つが1つのときと同じ時刻に着く（1ステップの長さ・着いた合図・結果パネルの時刻を変えない）。着いた合図は最後の1つだけが出す。`gesture` と一緒には書かない（スキーマが検査する）。同梱の全シナリオで、5つがステージに収まり、両端ではないノードとその名前に重ならないことをテストする。乗っ取られた機器（`botnet`）は攻撃する側の種類にする（ADR-022）。
- しぐさ（ステップの `gesture`）はシナリオ JSON で指定し、吹き出しは移動の時間の中で見せる（1ステップの長さ・着いた後の時間を変えない）。偽のログイン画面の見本には、文字・実在のロゴ・アドレスを描かない（ADR-013）。
- ステップ再生の状態遷移は純粋な reducer に置き、`useScenarioPlayer` はタイマーだけを持つ（ADR-004）。
- 画面は URL の `#` の後ろだけで決める（一覧 `#/`・学習画面 `#/scenario/<id>`）。ルーターのライブラリは使わない。シナリオが1つだけの間は一覧を飛ばす。シナリオの `order`（一覧の並び）はファイルをまたいで重ねない。`id` は進捗と URL に使うため公開後に変えない（ADR-015）。
- 勝敗・解説文・ボタンの活性は状態に保存せず、セレクターで計算する。結果パネルは検証の再生の終わりに出す（ADR-007）。
- 文字・線・輪郭には濃い色、塗りにはパレットの色を使う。ライトモードのみ（ADR-005）。
- SVG は `IconFrame` で包み、色は `PALETTE` からだけ取る。線幅は 2.5〜3。規格違反は `tests/components/icons.test.tsx` が検出する（ADR-008）。ロゴの形を変えたら `public/favicon.svg` も直す。
- `dangerouslySetInnerHTML` は使わない。
- 本番は `public/_headers` の CSP で、読み込みを同じ置き場所だけに絞っている。インラインの script・style（`<style>` の差し込み・`setAttribute('style', …)` を含む）、外部のスクリプト・スタイル・画像・フォント、`eval` の類を足すと本番で止まる。ヘッダーは開発サーバーでは付かないため、変えたら 01 運用手順の 2-D で確かめる。Zod のスキーマを作るファイルは、先頭で `src/schemas/zodConfig.ts` を読み込む（ADR-014）。
- 進捗は `localStorage`（`seflo_progress_v1`）に「クリアしたシナリオの ID」だけを保存し、読み込み時に Zod で検証する。読み書きの失敗でアプリを止めない。形式を変えるときは `schemaVersion` を上げる（ADR-010）。
- 例外は外部へ送らない。ログは `logger` / `reportError` を通し、保存値・シナリオ本文を出さない（ADR-002 / ADR-010）。
- コードを変えたら、要件定義書・ADR・README の進み具合を同じ変更で更新する。
