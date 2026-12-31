/**
 * 問題報告の窓口（GitHub の Issue：09 問い合わせ対応・ITGC-08）
 *
 * 設計意図:
 * - 窓口は GitHub の公開リポジトリの Issue に決めた。費用ゼロで、01 の障害記録（Issue に書く）とつながるため
 * - URL が null の間は案内の文言だけを出す（壊れたリンクを出さない）
 * - リポジトリを作ったら ISSUES_URL に `https://github.com/<アカウント>/<リポジトリ>/issues/new/choose` を入れる
 * - リンクは利用者が押したときだけ開く普通のリンクで、アプリから外部への通信は増えない（ADR-001 / ADR-002）
 */
export const ISSUES_URL: string | null = 'https://github.com/tomimoapp119/seflo/issues/new/choose';

/** 案内に出す窓口の名前 */
export const SUPPORT_CHANNEL_LABEL = 'GitHub の Issue';
