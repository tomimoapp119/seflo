/**
 * イラスト用カラーパレット（SVG で使ってよい色の一覧）
 *
 * 設計意図:
 * - SVG コンポーネントはこの一覧の色だけを使う。テストで一覧外の色を検出し、世界観の統一を保つ
 * - 要件定義書 4.2 のパレットを「塗り（fill）」に、同系統の濃い色を「文字・線・輪郭（line）」に使う（ADR-005）。
 *   line の色はいずれも白背景で 4.5:1 以上。輪郭線（ink）は 14:1 以上で、図形の基準（3:1）を十分に満たす
 * - 色だけに頼らない：攻撃・危険は「ギザギザ・ドクロ・!」、防御・安全は「盾・チェック」の形を必ず併用する
 */
export const PALETTE = {
  /** 輪郭線（slate-800） */
  ink: '#1E293B',
  /** 白（紙・画面のハイライト） */
  paper: '#FFFFFF',
  /** ブランドベース（ネイビー） */
  brandBase: '#1E3A8A',
  brand: { fill: '#3B82F6', line: '#1D4ED8', pale: '#DBEAFE' },
  /** 攻撃・危険 */
  danger: { fill: '#EF4444', line: '#B91C1C', pale: '#FEE2E2' },
  /** 攻撃・警告 */
  warning: { fill: '#F97316', line: '#C2410C', pale: '#FFEDD5' },
  /** 防御・安全 */
  safe: { fill: '#10B981', line: '#047857', pale: '#D1FAE5' },
  /** 防御・通信 */
  info: { fill: '#0EA5E9', line: '#0369A1', pale: '#E0F2FE' },
  /** 無彩色（機器の筐体・影・無効化された状態） */
  neutral: { dark: '#475569', fill: '#CBD5E1', shadow: '#E2E8F0', pale: '#F1F5F9' },
  /** 肌 */
  skin: '#FCD9B8',
  /** 鍵（金色） */
  gold: '#FBBF24',
} as const;

/** パレットに含まれる全色（テストでの一覧外検出用） */
export const PALETTE_COLORS: ReadonlySet<string> = new Set(
  Object.values(PALETTE).flatMap((value) => (typeof value === 'string' ? [value] : Object.values(value))),
);
