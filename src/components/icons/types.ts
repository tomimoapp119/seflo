/**
 * イラストコンポーネント共通の型
 *
 * 状態の意味（要件定義書 4.2 の status Props）:
 * - `normal`：通常
 * - `danger`：危険（攻撃者なら攻撃中、社員・サーバーなら被害、防御パーツなら突破された、アセットなら脅威の強調）
 * - `protected`：防御・安全（攻撃者なら阻止された、社員・サーバーなら守られた、防御パーツなら作動中、アセットなら無効化された）
 */
export type IconStatus = 'normal' | 'danger' | 'protected';

export const ICON_STATUSES: readonly IconStatus[] = ['normal', 'danger', 'protected'];

export interface StatusIconProps {
  status?: IconStatus;
  className?: string;
  /**
   * 読み上げ用の名前
   * 設計意図: 既定では装飾扱い（aria-hidden）。ノードはボタン側にラベルを付けるため、
   * 単独で意味を持たせたいときだけ渡す
   */
  title?: string;
}

/** しぐさの吹き出しの「しっぽ」の向き（しぐさをしているノードのある側） */
export type GestureTail = 'top' | 'bottom' | 'left' | 'right';

/**
 * しぐさの吹き出し（偽のログイン画面など）の共通の型
 * 設計意図: しぐさは「何をしているか」を見せる絵で、状態（status）を持たない。
 * 代わりに、しぐさを動かす時間を受け取る（ADR-013）
 */
export interface GestureVisualProps {
  className?: string;
  /** 読み上げ用の名前（既定は装飾扱い。何が起きたかは解説文で伝える） */
  title?: string;
  tail?: GestureTail;
  /** しぐさを動かす時間（秒）。null なら、しぐさを終えた姿を動かさずに出す（動きを減らす設定） */
  playDurationS?: number | null;
}
