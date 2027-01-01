import { motion } from 'motion/react';
import type { ReactNode } from 'react';
import { BOLD_STROKE_WIDTH, FINE_STROKE_WIDTH, IconFrame } from './IconFrame.tsx';
import { PALETTE } from './palette.ts';
import type { GestureTail, GestureVisualProps } from './types.ts';

/**
 * 偽のログイン画面に ID・パスワードを入力するしぐさ（吹き出し）
 *
 * 設計意図:
 * - 社員のPCの画面の中だけを変えると、スマホでは約 17×12px になり見分けられない。そこでノードの横に
 *   大きめの吹き出しとして出す（ADR-013）
 * - 文字を使わず、入力欄・伏せ字（●）・ボタン・矢印のカーソルの形だけで「ログイン画面に入力している」と分かるようにする
 * - アドレスの欄は赤にし、ステージの「攻撃＝赤」と合わせて、本物ではない画面であることを示す
 * - 入力のしぐさ：ID → 伏せ字が1つずつ増える → カーソルがボタンへ、の順に出す。時間は playDurationS の中に収める
 *   （アセットはこの間だけ出発点で待つ：stageGeometry.ts の GESTURE_PRELUDE_SHARE）
 * - 動きを減らす設定（playDurationS が null）では、入力し終えた姿をはじめから出す
 */

/** 入力のしぐさの順番（playDurationS に対する、出し始める時刻の割合） */
const TYPING_SCHEDULE = {
  id: 0.05,
  dots: [0.3, 0.5, 0.7],
  cursor: 0.85,
} as const;
/** 1つの部品が現れるのにかける時間（秒） */
const APPEAR_S = 0.12;

/** 吹き出しのしっぽ（ノードへ向ける三角）と、窓の縁を消して吹き出しとつなげる線 */
const TAILS: Record<GestureTail, { shape: string; cover: string }> = {
  bottom: { shape: 'M52 104 L60 116 L68 104', cover: 'M54.5 104 H65.5' },
  top: { shape: 'M52 12 L60 2 L68 12', cover: 'M54.5 12 H65.5' },
  left: { shape: 'M12 50 L2 58 L12 66', cover: 'M12 52.5 V63.5' },
  right: { shape: 'M108 50 L118 58 L108 66', cover: 'M108 52.5 V63.5' },
};

const PASSWORD_DOTS_X = [50, 61, 72] as const;

export function FakeLoginScreen({ className, title, tail = 'bottom', playDurationS = null }: GestureVisualProps) {
  const isTyping = playDurationS !== null && playDurationS > 0;

  /** 入力のしぐさの1部品。動かさないときはそのまま出す */
  const typed = (key: string, at: number, element: ReactNode) =>
    isTyping ? (
      <motion.g
        key={key}
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ delay: playDurationS * at, duration: APPEAR_S }}
        data-typed={key}
      >
        {element}
      </motion.g>
    ) : (
      <g key={key} data-typed={key}>
        {element}
      </g>
    );

  return (
    <IconFrame className={className} title={title}>
      <g data-gesture="enter_credentials" data-typing={isTyping ? 'animate' : 'static'}>
        {/* 窓と吹き出しのしっぽ */}
        <rect x="12" y="12" width="96" height="92" rx="8" fill={PALETTE.paper} />
        <path d={TAILS[tail].shape} fill={PALETTE.paper} data-tail={tail} />
        <path d={TAILS[tail].cover} stroke={PALETTE.paper} strokeWidth={BOLD_STROKE_WIDTH} />
        {/* アドレスの欄（赤：本物ではないサイト） */}
        <rect x="20" y="17" width="80" height="10" rx="5" fill={PALETTE.danger.pale} stroke={PALETTE.danger.line} strokeWidth={FINE_STROKE_WIDTH} />
        <circle cx="26" cy="22" r="2" fill={PALETTE.danger.line} stroke="none" />
        <path d="M31 22 H70" stroke={PALETTE.danger.line} strokeWidth={FINE_STROKE_WIDTH} />
        <path d="M12 32 H108" strokeWidth={FINE_STROKE_WIDTH} />
        {/* ID の欄（人の形） */}
        <circle cx="26" cy="42" r="4" fill={PALETTE.brand.pale} strokeWidth={FINE_STROKE_WIDTH} />
        <path d="M19 53 C19 48.5 22 46.5 26 46.5 C30 46.5 33 48.5 33 53" fill={PALETTE.brand.pale} strokeWidth={FINE_STROKE_WIDTH} />
        <rect x="38" y="38" width="62" height="15" rx="4" fill={PALETTE.neutral.pale} strokeWidth={FINE_STROKE_WIDTH} />
        {typed('id', TYPING_SCHEDULE.id, <path d="M44 45.5 H72" strokeWidth={FINE_STROKE_WIDTH} />)}
        {/* パスワードの欄（鍵の形）と伏せ字 */}
        <circle cx="23" cy="66" r="4" fill={PALETTE.gold} strokeWidth={FINE_STROKE_WIDTH} />
        <path d="M27 66 H34 M31 66 V70" strokeWidth={FINE_STROKE_WIDTH} />
        <rect x="38" y="58.5" width="62" height="15" rx="4" fill={PALETTE.neutral.pale} strokeWidth={FINE_STROKE_WIDTH} />
        {PASSWORD_DOTS_X.map((cx, index) =>
          typed(
            `dot-${index + 1}`,
            TYPING_SCHEDULE.dots[index] ?? 0,
            <circle cx={cx} cy="66" r="3" fill={PALETTE.ink} stroke="none" data-password-dot="true" />,
          ),
        )}
        {/* ログインのボタン */}
        <rect x="38" y="80" width="62" height="15" rx="5" fill={PALETTE.brand.fill} stroke={PALETTE.brand.line} />
        <path d="M61 87.5 H76 M71 83 L76 87.5 L71 92" stroke={PALETTE.paper} strokeWidth={FINE_STROKE_WIDTH} />
        {/* ボタンを押す矢印のカーソル */}
        {typed(
          'cursor',
          TYPING_SCHEDULE.cursor,
          <path
            d="M86 86 L86 101 L89.5 97.5 L92.5 104 L95.5 102.5 L92.5 96 L97.5 96 Z"
            fill={PALETTE.paper}
            strokeWidth={FINE_STROKE_WIDTH}
          />,
        )}
      </g>
    </IconFrame>
  );
}
