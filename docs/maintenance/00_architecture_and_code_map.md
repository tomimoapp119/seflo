# 00. 構成とコード地図（Seflo）

- **作成日**：2026-12-31 / **最終更新日**：2027-01-02
- 設計判断の理由は [03 ADR](03_decision_records_adr.md) を参照（最新の ADR から読む）。

## 1. 全体の構成

```text
[利用者のブラウザ]
  ├─ 静的ファイル（HTML・JS・CSS・SVG）… 静的ホスティング（Cloudflare Pages 無料枠を想定）から配信
  ├─ 学習の進捗 … localStorage（seflo_progress_v1）
  ├─ 開いている画面 … URL の # の後ろ（#/・#/scenario/<id>。サーバーへは送られない：ADR-015）
  └─ エラーの記録 … コンソールだけ
外部への通信：なし（サーバー・DB・認証・解析・監視サービスを持たない：ADR-001 / ADR-002）
配信の設定：public/_headers … CSP などのレスポンスヘッダー。外部の読み込み・通信・枠への埋め込みをブラウザに止めさせる（ADR-014）
```

## 2. アプリ内の層と責務

| 層 | 主なファイル | 責務 | 守ること |
|---|---|---|---|
| 入口 | `src/main.tsx` | 例外の捕捉の登録・ErrorBoundary・描画 | 例外は3層で捕捉（ADR-010） |
| ルート | `src/App.tsx` | URL の `#` と読み込み結果で、一覧・学習画面・エラー画面を出す。進捗（`useProgress`）を持ち、両方の画面へ配る。タブの題名と、切り替えたかどうか | 画面の状態を別に持たず、URL を元にする（ADR-015） |
| 画面の切り替え | `src/navigation/appRoute.ts`・`src/hooks/useLocationHash.ts`・`src/hooks/useScreenEntryFocus.ts` | `#` の後ろの読み取り・出す画面の決め方・タブの題名（純粋関数）、`hashchange` の購読、切り替えた後の見出しへのフォーカス | シナリオが1つだけなら一覧を飛ばす。最初の画面ではフォーカスを動かさない（ADR-015） |
| シナリオデータ | `src/data/scenarios/*.json`・`src/data/loadScenarios.ts` | 同梱 JSON を集めて検証し、`order` の順に並べる | 型の付いていない値として受け取り Zod で検証（ADR-003）。`id`・`order` はファイルをまたいで重複させない（ADR-015） |
| スキーマ | `src/schemas/scenario.ts`・`src/schemas/zodConfig.ts` | シナリオの形・相互チェック・SVG がある値の一覧・攻撃する側のノードの種類（`ATTACKER_SIDE_NODE_TYPES`：ADR-016。乗っ取られた機器 `botnet` も含む：ADR-022）・見本に使えるドメインの検査（`isReservedExampleHost`）・復旧のステップの検査と判定（`isRecoveryStep`：ADR-020）・一斉に押し寄せるステップ `swarm` としぐさを一緒に書かない検査（ADR-022）。Zod の全体の設定（文字列からコードを作らない `jitless`） | 値を足したら対応表（`registry.ts`）も足す。スキーマを作るファイルは先頭で `zodConfig.ts` を読み込む（ADR-014） |
| 再生ロジック | `src/domain/scenarioPlayer.ts` | フェーズ・ステップの状態遷移（純粋な reducer）、再生するステップの一覧（`getPlaySequence`。守れたときだけ復旧のステップを足す）とステップの表示（`getStepCounter`：ADR-020）、勝敗・解説文・防げた理由を出すパーツ・防げなかった理由の詳しい説明を出すパーツ（`getFailureDetails`：ADR-016）のセレクター | タイマーを持たない。勝敗は保存せず計算（ADR-004 / ADR-007）。次へ・前へ・自動再生は一覧の中で動く（ADR-020） |
| フック | `src/hooks/useScenarioPlayer.ts`・`useProgress.ts`・`useMediaQuery.ts`・`usePlayerKeyboard.ts` | 自動再生のタイマー、進捗の読み書き（`App` から使う）、画面幅・動きの設定、キー操作 | `useScenarioPlayer` はタイマーだけ（ADR-004） |
| 進捗 | `src/data/progressStorage.ts` | `localStorage` の読み書きと検証 | 例外を投げない。保存値をログに出さない（ADR-010） |
| 画面 | `src/components/MainScreen.tsx`・`src/components/ScenarioListScreen.tsx` | 学習画面の組み立て。表示だけの状態（再生を始めたか・着いたか・演出が終わったか・ポップアップ）。シナリオ一覧（番号・シナリオ名・説明・クリア済みの目印） | 再生の状態は reducer に任せる（ADR-009）。クリアの記録は `App` から受け取る（ADR-015） |
| ステージ | `src/components/stage/` | 座標の計算（`stageGeometry.ts`：弧・スロット・アセットの経路・しぐさの吹き出しの位置・縦並びの高さの上限・「防御スロット」の名札の置き場所と、その見積もりの値 `TEXT_ESTIMATES`：ADR-020。一斉に押し寄せるステップで動かす5つのアセットの経路・大きさ・出発のずれ `getAssetCopies`：ADR-022）、イラストの状態・演出・しぐさを出すかの規則（`stageStatus.ts`。攻撃する側は攻撃者・偽サイト・偽の Wi-Fi・乗っ取られた機器。届いても被害にしないステップは状態も演出も変えない：ADR-019。復旧のステップは届いた先を元に戻し、緑の輪を出す：ADR-020）、描画（しぐさの吹き出しは `StepGesture.tsx`。復旧の線は緑の実線。一斉に押し寄せるステップでは `MovingAsset` を5つ並べ、着いた合図は最後の1つだけが出す：ADR-022） | 規則は純粋関数でテストする。同梱の全シナリオで重ならないことも確かめる（ADR-009 / ADR-010 / ADR-013 / ADR-016 / ADR-020 / ADR-022） |
| 操作部品 | `src/components/controls/`・`layout/`・`ui/` | 再生バー・防御パーツの選択・結果パネル・ヘッダー・フッター（情報を集めない旨・窓口。URL は `src/config/support.ts`）・ボタンの見た目 | 活性はセレクターの結果をそのまま使う |
| 手口のふりかえり | `src/components/lure/LurePanel.tsx` | 「なぜ引っかかってしまうのか」（偽メールの見本と番号付きの理由）。リンクの無い見本では、ボタンとリンク先の行を出さない（ADR-017）。見出しの下の案内文は全シナリオ共通で、見本の有無で2つを出し分ける（ADR-021） | 中身はシナリオの `lure` だけ。押せる要素を作らない（ADR-011）。案内文は、どの手口にも当てはまる言い方にする（ADR-021） |
| 防げた理由 | `src/components/explainer/DefenseExplainerPanel.tsx`・`src/components/ui/NumberBadge.tsx`・`src/components/ui/ExplanationDetails.tsx`（開け閉めできる詳しい説明の欄。気を付けることと、防げなかった理由で共通：ADR-016） | 「なぜ〇〇で防げたのか」（攻撃者が通る関門と番号付きの理由・気を付けること） | 出す条件はセレクター `getDefenseExplanations`（成功したときだけ：ADR-012） |
| イラスト | `src/components/icons/` | SVG（`IconFrame` で包む）、パレット、名前→SVG の対応表（ノード・防御パーツ・アセット・しぐさの吹き出し `GESTURE_VISUALS`） | 色は `PALETTE` だけ。線幅 2.5〜3（ADR-008） |
| エラー | `src/components/errors/`・`src/utils/errorReporting.ts`・`src/utils/logger.ts` | フォールバック画面、例外の要約と記録、構造化ログ | 外部へ送らない。データ本文を出さない |
| 開発用 | `src/components/dev/IconGallery.tsx` | イラスト見本（`/#icons`） | 本番ビルドに含めない |
| 配信の設定 | `public/_headers` | CSP などのレスポンスヘッダー（Cloudflare Pages が静的ファイルの応答に付ける） | インラインの script・style や外部の資源を足さない（ADR-014） |

## 3. データの流れ（1回の検証）

```text
JSON（unknown）─Zod─▶ Scenario ─▶ useScenarioPlayer（reducer＋タイマー）─▶ state
                                                     │
state ＋ 着いたか（Motion の onAnimationComplete）─▶ getStageStatuses / getStepImpact / getStepGesture ─▶ Stage の描画
                                                     │ 演出の輪が消えた
                                                     ▼
                                 getVerifyResult ─▶ 結果パネル ─(成功)─▶ onCleared ─▶ App の useProgress.markCleared ─▶ localStorage
                                                                                   └─▶ 一覧のクリア済みの目印
```

## 4. テストの地図（`tests/`）

| テスト | 確かめること |
|---|---|
| `schemas/scenario.test.ts`・`data/loadScenarios.test.ts` | シナリオの検証（相互参照・上限・`order`・見本のリンクの省略・復旧のステップの置き場所と長さ：ADR-020・一斉に押し寄せるステップとしぐさ：ADR-022）、読み込みの失敗の扱い、`order` の順の並びと重複、同梱の全シナリオの文面で答えを見せないこと（ADR-017） |
| `navigation/appRoute.test.ts` | `#` の読み取り、出す画面の決め方（1つだけなら一覧を飛ばす・見つからないとき）、切り替えとみなす単位、タブの題名（`index.html` と同じ） |
| `domain/scenarioPlayer.test.ts`・`hooks/useScenarioPlayer.test.tsx` | 再生の状態遷移（境界値・割り込み）、判定、自動再生の時間、再生するステップの一覧とステップの表示（復旧のステップが無いシナリオでは今までと同じになること：ADR-020） |
| `components/stage/*.test.ts` | 座標（重なり・弾き返しの位置・しぐさの間の待ち・吹き出しがノード・名前・弧に重ならないこと）、イラストの状態・演出・しぐさを出すかの規則（防御スロットが攻撃する側のノードの手前にあるとき：ADR-018。届いても被害にしないステップ：ADR-019。復旧のステップ：ADR-020）、同梱の全シナリオの名札がステージに収まり、ノードの絵の枠・名前・ほかのスロットに重ならないこと（ADR-020）、一斉に押し寄せるアセット（数・大きさ・出発のずれ・横のずれが狭まること・止められたときにスロットを越えないこと・同梱の全シナリオでステージに収まり、ノードと名前に重ならないこと。群れでないステップは今までと同じこと：ADR-022） |
| `components/icons.test.tsx` | SVG の統一ルール（viewBox・線幅・パレット）、ファビコンとロゴの一致、しぐさの吹き出し（しっぽの向き・入力の動き・動きを減らす設定）、絵ごとの形（文字を描かない・偽の Wi-Fi の目と写し取る破線・鍵マークの Wi-Fi と暗号化の見分け：ADR-018。通販サイトの被害の形・命令を混ぜた入力・文字を描かないこと：ADR-019。VPN 機器の扉・暗号化された書類・抜いたプラグは切り離したバックアップだけ：ADR-020。乗っ取られた機器の操り糸・通販サイトの砂時計・CDN とサーバーの増強の見分け・指令とアクセスの色：ADR-022 など） |
| `data/progressStorage.test.ts`・`hooks/useProgress.test.tsx` | 進捗の検証・破損データ・保存できない環境・別タブとの合流 |
| `utils/*.test.ts`・`components/errors/*.test.tsx` | ログの切り詰め、例外の捕捉、エラー画面・ErrorBoundary |
| `config/securityHeaders.test.ts` | `_headers` の書式と上限、CSP が緩んでいないこと、`index.html` にインラインの script・style が無いこと |
| `app/App.test.tsx` | 画面の通し操作（3フェーズ・持ち出しのステップ・しぐさの吹き出し・ポップアップ・キー操作・横並び／縦並び・動きを減らす・バッジ・エラー画面・シナリオ一覧と切り替え・見出しへのフォーカス・タブの題名・同梱の2つ目〜7つ目のシナリオ。3つ目は勝敗を決めるステップが1つ目：ADR-017。4つ目は防御スロットが偽の Wi-Fi の手前：ADR-018。5つ目は届いても被害にしないステップと WAF の説明：ADR-019。6つ目は守れたときだけ再生する復旧のステップと、緑の実線の復旧の線：ADR-020。7つ目は一斉に押し寄せる5つのアセット・被害の輪は1つだけ・レート制限の説明：ADR-022） |
