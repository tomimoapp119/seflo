import { BOLD_STROKE_WIDTH, FINE_STROKE_WIDTH, GroundShadow, IconFrame, StatusBadge } from './IconFrame.tsx';
import { PALETTE } from './palette.ts';
import type { IconStatus, StatusIconProps } from './types.ts';

/**
 * 偽の Wi-Fi（攻撃者が置いた、店と同じ名前の Wi-Fi の機器。攻撃する側のノード：ADR-018）
 *
 * 設計意図:
 * - 電波の形とアンテナ付きの箱で「Wi-Fi の機器」と分かるようにする。文字（名前・SSID）は描かない
 * - 機器の前面に目を描き、「通る通信をのぞき見る機器」であることを示す。目の輪郭を赤にし、
 *   偽サイトのアドレスの欄と同じく、ふだんの姿でも本物ではないことを形と色の両方で示す
 * - 右上（x 72 より右・y 56 より上）には何も描かない。状態の目印を置く場所で、スマホの縦並び（ノードが4つで縮むとき）
 *   では防御配置の「防御スロット」の名札もここに来るため。アンテナを左の1本にし、電波を小さめにして左へ寄せた
 *
 * 状態ごとの見た目:
 * - normal：ふつうの Wi-Fi に見える青い電波と、のぞく目
 * - danger（攻撃中）：電波と瞳が赤くなり、読み取った伏せ字（●）と、写し取って送る赤い破線が出る
 * - protected（阻止された）：機器が灰色になり、目を閉じる（中身を何も読めていない）
 */
export function FakeWifiIcon({ status = 'normal', className, title }: StatusIconProps) {
  const isBlocked = status === 'protected';
  const waveColor = status === 'danger' ? PALETTE.danger.line : isBlocked ? PALETTE.neutral.dark : PALETTE.info.line;
  const bodyFill = isBlocked ? PALETTE.neutral.pale : PALETTE.neutral.fill;

  return (
    <IconFrame status={status} className={className} title={title}>
      <GroundShadow />
      {/* 電波（中心から3本の弧。右上を空けるため、小さめにして左へ寄せる） */}
      <g stroke={waveColor} strokeWidth={BOLD_STROKE_WIDTH} data-waves="true">
        <path d="M51 48.6 A8 8 0 0 1 63 48.6" />
        <path d="M46.6 44.6 A14 14 0 0 1 67.4 44.6" />
        <path d="M42.1 40.6 A20 20 0 0 1 71.9 40.6" />
      </g>
      <circle cx="57" cy="54" r="3.5" fill={waveColor} stroke="none" />
      {/* アンテナ（左の1本） */}
      <path d="M26 60 V45" />
      <circle cx="26" cy="43" r="3" fill={bodyFill} />
      {/* 機器の箱 */}
      <rect x="16" y="60" width="88" height="34" rx="9" fill={bodyFill} />
      <WifiState status={status} />
      <StatusBadge status={status} />
    </IconFrame>
  );
}

function WifiState({ status }: { status: IconStatus }) {
  if (status === 'protected') {
    // 目を閉じる：暗号化された中身は読めず、何も写し取れていない
    return (
      <g data-wifi="protected">
        <path d="M30 77 Q46 85 62 77" stroke={PALETTE.neutral.dark} data-eye="closed" />
      </g>
    );
  }

  const isAttacking = status === 'danger';
  return (
    <g data-wifi={status}>
      {/* のぞく目（輪郭は赤：本物ではない機器） */}
      <path
        d="M30 77 Q46 65 62 77 Q46 89 30 77 Z"
        fill={PALETTE.paper}
        stroke={PALETTE.danger.line}
        strokeWidth={FINE_STROKE_WIDTH}
        data-eye="open"
      />
      <circle
        cx="46"
        cy="77"
        r={isAttacking ? 5.5 : 4.5}
        fill={isAttacking ? PALETTE.danger.fill : PALETTE.ink}
        stroke="none"
      />
      {isAttacking ? (
        <g data-copied="true">
          {/* 読み取った ID・パスワード（伏せ字）と、写し取って送る破線 */}
          {[74, 83, 92].map((cx) => (
            <circle key={cx} cx={cx} cy="77" r="2.6" fill={PALETTE.danger.fill} stroke="none" />
          ))}
          <path
            d="M106 70 L117 63 M106 84 L117 91"
            stroke={PALETTE.danger.fill}
            strokeWidth={FINE_STROKE_WIDTH}
            strokeDasharray="4 5"
          />
        </g>
      ) : (
        // ふだんは動作中のランプだけを灯す
        [78, 90].map((cx) => <circle key={cx} cx={cx} cy="77" r="2.6" fill={PALETTE.info.fill} stroke="none" />)
      )}
    </g>
  );
}
