# 03. API・AI プロンプト（Seflo）

- **作成日**：2026-12-31 / **最終更新日**：2026-12-31

## 1. 外部 API
- **対象外**。アプリ本体は外部へ一切通信しない（ADR-001）。バックエンド・Cloud Functions・外部の Web API を持たない。
- 本番ビルドの通し操作で、外部への通信が 0 件であることを確認済み（2026-12-31、[DEPLOYMENT_CHECKLIST](../../DEPLOYMENT_CHECKLIST.md)）。

## 2. 生成 AI・プロンプト
- **対象外**。シナリオは事前に作った JSON で、実行時に生成 AI を呼ばない。
- 将来、AI でシナリオの作成を手伝わせる場合も、作業は開発者の手元で行い、できた JSON をこれまでどおり Zod で検証して同梱する。アプリから AI を呼ぶ形にする場合は、Vertex AI（ADC・鍵なし）の基準で設計し直し、ADR-001 を見直す。

## 3. アプリ内部の取り決め（参考）
外部 API の代わりに、次の2つがアプリ内部の「入力の契約」にあたる。どちらも型の付いていない値として受け取り、Zod で検証する。

| 入力 | 正本 | 検証の場所 |
|---|---|---|
| シナリオ JSON | [要件定義書 3.5](../requirements.md) | `src/schemas/scenario.ts`・`src/data/loadScenarios.ts` |
| 進捗データ（`localStorage`） | [02 データモデル](02_data_model_and_privacy.md) | `src/data/progressStorage.ts` |
