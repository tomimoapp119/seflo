/**
 * 構造化コンソールロガー
 *
 * 設計意図:
 * - 外部送信はしない（ADR-002）。原因特定に必要な「どこで・何が」だけを、検索しやすい固定の接頭辞付きで出す
 * - ログへデータ全文が流れ込まないよう、値はプリミティブ（とその配列）に限定し、長さと件数を切り詰める
 */

type LogPrimitive = string | number | boolean | null | undefined;
export type LogContext = Record<string, LogPrimitive | readonly LogPrimitive[]>;

/** 1つの文字列値の上限文字数（シナリオ本文などがまるごと出力されるのを防ぐ） */
export const MAX_LOG_STRING_LENGTH = 200;
/** 1つの配列値の上限件数 */
export const MAX_LOG_ARRAY_ITEMS = 20;

function truncate(value: LogPrimitive): LogPrimitive {
  if (typeof value === 'string' && value.length > MAX_LOG_STRING_LENGTH) {
    return `${value.slice(0, MAX_LOG_STRING_LENGTH)}…（${value.length}文字）`;
  }
  return value;
}

/** ログに出す前に値を切り詰める（テストから直接検証するため公開） */
export function sanitizeLogContext(context: LogContext): LogContext {
  const sanitized: LogContext = {};
  for (const [key, value] of Object.entries(context)) {
    if (Array.isArray(value)) {
      const items = value.slice(0, MAX_LOG_ARRAY_ITEMS).map(truncate);
      if (value.length > MAX_LOG_ARRAY_ITEMS) {
        items.push(`…ほか${value.length - MAX_LOG_ARRAY_ITEMS}件`);
      }
      sanitized[key] = items;
    } else {
      sanitized[key] = truncate(value as LogPrimitive);
    }
  }
  return sanitized;
}

function format(scope: string, message: string): string {
  return `[Seflo:${scope}] ${message}`;
}

export const logger = {
  warn(scope: string, message: string, context?: LogContext): void {
    console.warn(format(scope, message), context ? sanitizeLogContext(context) : '');
  },
  error(scope: string, message: string, context?: LogContext): void {
    console.error(format(scope, message), context ? sanitizeLogContext(context) : '');
  },
};
