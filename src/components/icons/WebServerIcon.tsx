import { FINE_STROKE_WIDTH, GroundShadow, IconFrame, StatusBadge } from './IconFrame.tsx';
import { PALETTE } from './palette.ts';
import type { IconStatus, StatusIconProps } from './types.ts';

/**
 * 会社が公開している Web サイト（通販サイトなど：ADR-019）
 *
 * 設計意図:
 * - ブラウザの窓と検索欄で「お客さんが文字を打って使う Web サイト」だと分かるようにし、下に小さなサーバーの台を置いて
 *   「会社の機器」であることを、社内サーバー（VaultServerIcon）・メールサーバーと同じ灰色の筐体でそろえる
 * - 文字・実在のロゴ・アドレスは描かない（偽のログイン画面・偽サイトと同じ：ADR-013）。検索欄の中身は丸で表す
 * - 被害のときは、検索欄に混ざった記号（引用符の形）と命令のかけら（出っ張りのある部品）を赤で描き、データベースへ送り出す
 *   赤い破線を出す。「打たれた文字を、そのまま命令として送ってしまった」ことを、色だけでなく形でも示す
 *
 * 状態ごとの見た目:
 * - normal：白い検索欄に、ふつうの文字（灰色の丸）。ランプは青
 * - danger（命令の混ざった入力を送ってしまった）：検索欄が赤みになり、記号と命令のかけらが赤で出る。送り出す破線。ランプは赤
 * - protected：検索欄はふつうのまま。ランプは緑
 */
export function WebServerIcon({ status = 'normal', className, title }: StatusIconProps) {
  const ledFill = { normal: PALETTE.brand.fill, danger: PALETTE.danger.fill, protected: PALETTE.safe.fill }[status];

  return (
    <IconFrame status={status} className={className} title={title}>
      <GroundShadow />
      {/* サーバーの台（会社の機器であることを示す） */}
      <rect x="30" y="86" width="60" height="18" rx="5" fill={PALETTE.neutral.fill} />
      <path d="M40 95 H62" strokeWidth={FINE_STROKE_WIDTH} />
      <circle cx="78" cy="95" r="2.8" fill={ledFill} stroke="none" data-led={status} />
      {/* ブラウザの窓 */}
      <rect x="14" y="16" width="84" height="68" rx="8" fill={PALETTE.paper} />
      <path d="M14 30 H98" strokeWidth={FINE_STROKE_WIDTH} />
      {[24, 32, 40].map((cx) => (
        <circle key={cx} cx={cx} cy="23" r="2.4" fill={PALETTE.neutral.fill} stroke="none" />
      ))}
      <SearchBox status={status} />
      {/* 検索の結果の行 */}
      <path d="M24 66 H76 M24 75 H60" stroke={PALETTE.neutral.dark} strokeWidth={FINE_STROKE_WIDTH} />
      <StatusBadge status={status} />
    </IconFrame>
  );
}

function SearchBox({ status }: { status: IconStatus }) {
  const isHarmed = status === 'danger';
  const boxFill = isHarmed ? PALETTE.danger.pale : PALETTE.neutral.pale;
  const boxLine = isHarmed ? PALETTE.danger.line : PALETTE.ink;

  return (
    <g data-site={status}>
      {/* 検索欄と、虫眼鏡のボタン */}
      <rect x="24" y="40" width="50" height="14" rx="7" fill={boxFill} stroke={boxLine} strokeWidth={FINE_STROKE_WIDTH} />
      <circle cx="84" cy="46" r="5" strokeWidth={FINE_STROKE_WIDTH} />
      <path d="M87.5 49.5 L91 53" strokeWidth={FINE_STROKE_WIDTH} />
      {/* 打たれたふつうの文字（文字そのものは描かず、丸で表す） */}
      {[32, 39, 46].map((cx) => (
        <circle key={cx} cx={cx} cy="47" r="2" fill={PALETTE.neutral.dark} stroke="none" />
      ))}
      {isHarmed && (
        <g data-injected="true">
          {/*
            文字の区切りを終わらせる記号（引用符の形）と、書き足された命令のかけら。
            かけらは、運ばれる入力（InjectedInputAsset）と同じ「出っ張りのある部品」の形にし、同じものだと分かるようにする
            （ぎざぎざの線にすると、文字の「M」に見えてしまうため）
          */}
          <path d="M53 43 L51.5 49 M57 43 L55.5 49" stroke={PALETTE.danger.line} strokeWidth={FINE_STROKE_WIDTH} />
          <path
            d="M60 45 H62.5 A2.5 2.5 0 0 1 67.5 45 H70 V51.5 H60 Z"
            fill={PALETTE.danger.fill}
            stroke={PALETTE.danger.line}
            strokeWidth={FINE_STROKE_WIDTH}
          />
          {/* データベースへ送り出す破線 */}
          <path
            d="M101 58 L116 54 M101 72 L116 76"
            stroke={PALETTE.danger.fill}
            strokeWidth={FINE_STROKE_WIDTH}
            strokeDasharray="4 5"
            data-site-forward="true"
          />
        </g>
      )}
    </g>
  );
}
