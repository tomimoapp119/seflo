// スキーマを作る前に Zod の設定（文字列からコードを作らない：ADR-014）を済ませるため、最初に読み込む
import './zodConfig.ts';
import { z } from 'zod';

/**
 * シナリオ JSON の Zod スキーマと型定義
 *
 * 設計意図:
 * - シナリオは JSON ファイルとして追加される外部入力とみなし、読み込み時に必ずここで検証する（ADR-003）
 * - 単体の形（型・必須・文字数・範囲）に加えて、ID の参照先・連番・正解の二重定義の整合まで検証し、
 *   データの誤記をフォールバック画面で即座に検知できるようにする（要件定義書 3.5）
 * - 想定外のキーは拒否する（strictObject）。`captoin` のような書き間違いが「解説が出ない」不具合として
 *   画面で初めて見つかる事態を防ぐため
 */

/** 文字数の上限（レイアウト崩れの防止。要件定義書 3.5 と同じ値を保つこと） */
export const TEXT_LIMITS = {
  title: 40,
  description: 120,
  label: 24,
  tooltip: 100,
  caption: 60,
  feedback: 200,
  /** 番号付きの説明（手口のふりかえり・防げた理由の関門と理由）の見出しと説明 */
  pointLabel: 16,
  pointText: 100,
  /** 手口のふりかえり（lure）：偽メールの見本の各欄 */
  mailSubject: 40,
  mailBody: 120,
  mailLinkLabel: 16,
  mailAddress: 60,
  mailUrl: 80,
  /** 防げた理由の説明（defenseOptions[].explainer）：気を付けること */
  explainerCaution: 100,
  /**
   * 開け閉めできる詳しい説明の欄：見出しと、最後に添える一文
   * 気を付けることの詳しい説明（cautionDetail）と、防げなかった理由の詳しい説明（failureDetail）で共通（ADR-016）
   */
  cautionDetailSummary: 40,
  cautionDetailNote: 100,
} as const;

/** 件数の上限（スマホ縦並びでの表示量と、不正に巨大なデータの読み込みを抑えるため） */
export const COUNT_LIMITS = {
  nodes: { min: 2, max: 8 },
  defenseOptions: { min: 2, max: 5 },
  defenseSlots: { min: 1, max: 3 },
  steps: { min: 1, max: 20 },
  /** 手口の説明。スマホでもパネルが長くなりすぎないよう 4 件までにする */
  lurePoints: { min: 1, max: 4 },
  /** 防げた理由の説明。関門は最後の1つで止まる形にし、理由と同じく 4 件までにする */
  explainerGates: { min: 1, max: 4 },
  explainerPoints: { min: 1, max: 4 },
  /** 開け閉めできる詳しい説明の段階。理由と同じく 4 件までにする（cautionDetail・failureDetail で共通） */
  cautionDetailSteps: { min: 1, max: 4 },
} as const;

/**
 * SVG コンポーネントが用意されている値の一覧
 *
 * 設計意図:
 * - ここに無い値はスキーマ検証で拒否する。描画時に「対応するアイコンが無い」状態を作らないため
 * - 値を追加するときは、Step 2 で作る名前→SVG の対応表にも同時に追加する（型で漏れを検知する）
 */
/**
 * ノードの絵
 * - mail_server：会社のメールサーバー（外から届くメールを受け取り、社員へ配る：ADR-017）
 * - fake_wifi：攻撃者が置いた偽の Wi-Fi（店と同じ名前で待ち受け、通る通信をのぞき見る機器：ADR-018）
 * - web_server：会社が公開している Web サイト（通販サイトなど。入力を受け取り、データベースへの命令文を組み立てる：ADR-019）
 * - vpn_gateway：社外から社内のネットワークへつなぐ入口の機器（VPN 機器：ADR-020）
 * - file_server：社員が共有するファイルを置くサーバー（被害のときは、ファイルが暗号化されて開けない姿：ADR-020）
 * - backup_storage：ファイルの控えを置く保存装置（バックアップ：ADR-020）
 * - botnet：攻撃者に乗っ取られた機器の群れ（ルーター・カメラ・PC。持ち主の知らない間に攻撃に使われる。攻撃する側：ADR-022）
 * - web_service：お客さんが見に来る、会社の Web サイト（被害のときは、押し寄せたアクセスで詰まって返事をしない姿：ADR-022）
 */
export const NODE_TYPES = [
  'attacker',
  'user_pc',
  'vault_server',
  'fake_site',
  'mail_server',
  'fake_wifi',
  'web_server',
  'vpn_gateway',
  'file_server',
  'backup_storage',
  'botnet',
  'web_service',
] as const;
/**
 * 防御パーツの絵
 * - shield_phone：スマホでの承認（盾とスマホ）／key_refresh：パスワードの変更
 * - passkey：パスキー（鍵と指紋）／one_time_code：確認コード（スマホと、数字の代わりの丸）
 * - sender_auth：送信元の認証（封筒と証明の印）／virus_scan：添付ファイルのウイルス検査（書類と虫眼鏡）
 * - tls_encryption：通信の暗号化（通り道の中の封筒と錠前）
 * - wifi_key：鍵マークの付いた Wi-Fi を選ぶ（電波と錠前：ADR-018）
 * - firewall：ファイアウォール（れんがの壁）／placeholder：命令と入力を分ける（空けた場所のある命令文と、値の箱：ADR-019）
 * - offline_backup：ネットワークから切り離したバックアップ（線を抜いた保存装置）／daily_backup：毎日のバックアップ
 *   （保存装置とカレンダー）／cloud_sync：クラウドと同期するフォルダ（フォルダと雲と、行き来する矢印：ADR-020）
 * - cdn：CDN（各地のサーバーが代わりに受け取る。地球と、まわりのサーバー）／server_upgrade：サーバーを性能の高いものに替える
 *   （サーバーと上向きの矢印：ADR-022）
 */
export const DEFENSE_ICONS = [
  'shield_phone',
  'key_refresh',
  'passkey',
  'one_time_code',
  'sender_auth',
  'virus_scan',
  'tls_encryption',
  'wifi_key',
  'firewall',
  'placeholder',
  'offline_backup',
  'daily_backup',
  'cloud_sync',
  'cdn',
  'server_upgrade',
] as const;
/**
 * アセット（ステップで運ばれるもの）
 * - stolen_session：ログイン済みの通行証（セッション）／payment：振込のお金（ADR-017）
 * - injected_input：記号と命令を混ぜた入力（SQLインジェクション：ADR-019）
 * - ransomware：ファイルを暗号化して開けなくするプログラム（ランサムウェア）／ransom_note：身代金を求める脅迫文
 *   （文字は描かない）／restored_data：バックアップから元に戻すファイル（ADR-020）
 * - attack_order：攻撃者が乗っ取った機器へ送る指令（狙う先の照準）／access_request：Web サイトへの「ページを見せて」という要求
 *   （お客さんのアクセスと押し寄せるアクセスで同じ絵を使い、同じ形の要求であることを示す：ADR-022）
 */
export const ASSET_TYPES = [
  'fake_mail',
  'stolen_password',
  'leaked_data',
  'stolen_session',
  'payment',
  'injected_input',
  'ransomware',
  'ransom_note',
  'restored_data',
  'attack_order',
  'access_request',
] as const;

/**
 * 攻撃する側のノードの種類（ADR-016）
 *
 * 設計意図:
 * - 攻撃者が用意した偽サイト（fake_site）と偽の Wi-Fi（fake_wifi：ADR-018）は、攻撃者と同じく「攻撃する側」として扱う。被害を受ける側と同じ規則にすると、
 *   偽サイトに何かが届くたびに「被害を受けた」ように揺れ、赤い警告の輪が出てしまうため
 * - 乗っ取られた機器の群れ（botnet：ADR-022）も、攻撃者の指令で動く道具として同じに扱う。機器の持ち主も被害者だが、
 *   このシナリオで守る相手は Web サイトとお客さんのため、指令が届いても被害にしない（持ち主のことは手口のふりかえりで伝える）
 * - 状態の意味（攻撃中・阻止された）と、着いた瞬間の演出を出さない規則は、ここに挙げた種類に同じく当てはめる
 *   （src/components/stage/stageStatus.ts）。正解の防御を決めるものではない（ADR-003）
 */
export const ATTACKER_SIDE_NODE_TYPES: readonly NodeType[] = ['attacker', 'fake_site', 'fake_wifi', 'botnet'];
/**
 * ステップの初めに、出発するノード（from）の横で見せるしぐさ（ADR-013）
 * - enter_credentials：偽のログイン画面に ID・パスワードを入力する
 */
export const GESTURE_TYPES = ['enter_credentials'] as const;

/** 手口の説明が指せる、偽メールの見本の場所（差出人・件名・本文・リンク先） */
export const LURE_TARGETS = ['sender', 'subject', 'body', 'link'] as const;

/**
 * ID は小文字英数字と区切り（- _）のみ。表示に使わず参照にだけ使うため、揺れを許さない
 * 設計意図: 進捗データ（src/data/progressStorage.ts）のシナリオ ID も同じ規則で検証するため公開する
 */
export const idSchema = z
  .string()
  .max(40)
  .regex(/^[a-z0-9]+(?:[-_][a-z0-9]+)*$/, 'ID は小文字英数字と - _ のみ使えます');

/** 表示用テキスト。前後の空白を除いたうえで、空文字と上限超過を拒否する */
const textSchema = (max: number) => z.string().trim().min(1, '空にできません').max(max, `${max}文字以内にしてください`);

/** ステージ上の座標（%）。PC/タブレットの横並びレイアウトでそのまま使う */
const percentSchema = z.number().min(0).max(100);

const nodeSchema = z.strictObject({
  id: idSchema,
  type: z.enum(NODE_TYPES),
  label: textSchema(TEXT_LIMITS.label),
  x: percentSchema,
  y: percentSchema,
  tooltip: textSchema(TEXT_LIMITS.tooltip),
});

/** 見出しと説明の1組（手口のふりかえりの理由・防げた理由の関門と理由で共通の形） */
const explanationPointShape = {
  label: textSchema(TEXT_LIMITS.pointLabel),
  text: textSchema(TEXT_LIMITS.pointText),
};

/** 攻撃者がログイン等で通る関門1つ。最後の関門で止まり、それより前は通ってしまうものとして描く */
const explainerGateSchema = z.strictObject(explanationPointShape);

/**
 * 開け閉めできる詳しい説明（はじめは閉じておき、押すと開く欄）
 * 設計意図: 「なぜ防げないことがあるのか」を、知識がない人でも分かるよう段階に分けて見せる。
 * いつも開いておくとページが長くなるため、疑問を持った人だけが開ける形にする（ADR-012 の改訂）。
 * 気を付けることの詳しい説明（cautionDetail）と、防げなかった理由の詳しい説明（failureDetail：ADR-016）で同じ形を使う
 */
const explanationDetailSchema = z.strictObject({
  /** 開け閉めの見出し（例：なぜMFAでも防げないことがあるの？） */
  summary: textSchema(TEXT_LIMITS.cautionDetailSummary),
  /** 攻撃の段階（番号付きで、手口と同じ赤い印で並べる） */
  steps: z
    .array(z.strictObject(explanationPointShape))
    .min(COUNT_LIMITS.cautionDetailSteps.min)
    .max(COUNT_LIMITS.cautionDetailSteps.max),
  /** 最後に添える一文（例：それでも止められる方式） */
  note: textSchema(TEXT_LIMITS.cautionDetailNote).optional(),
});

/**
 * 防げた理由の説明（検証で防御に成功したときだけ、結果パネルの下に出す）
 * 設計意図: 誤答のときに出すと答えが分かるため、成功したときだけ出す。そのため防御パーツの名前を書いてよい（ADR-012）
 */
const defenseExplainerSchema = z.strictObject({
  gates: z.array(explainerGateSchema).min(COUNT_LIMITS.explainerGates.min).max(COUNT_LIMITS.explainerGates.max),
  points: z
    .array(z.strictObject(explanationPointShape))
    .min(COUNT_LIMITS.explainerPoints.min)
    .max(COUNT_LIMITS.explainerPoints.max),
  /** それでも気を付けること（防御が万能だと誤解させないための注意） */
  caution: textSchema(TEXT_LIMITS.explainerCaution).optional(),
  /** 気を付けることの詳しい説明（caution があるときだけ書ける） */
  cautionDetail: explanationDetailSchema.optional(),
});

const defenseOptionSchema = z.strictObject({
  id: idSchema,
  label: textSchema(TEXT_LIMITS.label),
  icon: z.enum(DEFENSE_ICONS),
  /** 防御配置フェーズで見える説明。答えのヒントを書かない（要件定義書 3.5） */
  tooltip: textSchema(TEXT_LIMITS.tooltip),
  /** 検証後の結果パネルに出す解説（なぜ防げたか／なぜ防げなかったか） */
  feedback: textSchema(TEXT_LIMITS.feedback),
  /** 防げた理由の詳しい説明（正解のパーツだけに書ける。省略可） */
  explainer: defenseExplainerSchema.optional(),
  /**
   * 防げなかった理由の詳しい説明（正解ではないパーツだけに書ける。省略可）
   * 設計意図: feedback の1段落だけでは「なぜその仕組みでも入られたのか」が知識のない人に届かないため、
   * 段階に分けて掘り下げる。失敗したときに、装着したパーツの分だけ出す。誤答で答えを見せないよう、
   * 正解のパーツの名前や「どの防御なら止まるか」は書かない（ADR-012・ADR-016）
   */
  failureDetail: explanationDetailSchema.optional(),
});

const defenseSlotSchema = z.strictObject({
  id: idSchema,
  targetNode: idSchema,
  correctDefenseId: idSchema,
});

const stepBaseShape = {
  step: z.number().int().min(1),
  from: idSchema,
  to: idSchema,
  asset: z.enum(ASSET_TYPES),
  /**
   * 出発の前に from のノードの横で見せるしぐさ（省略可）
   * 設計意図: どのステップで見せるかをデータに書き、コードに書き込まない（ADR-003）。
   * 時間はアセットの移動の時間の中から取り、着いた後の演出の時間は削らない（ADR-013）
   */
  gesture: z.enum(GESTURE_TYPES).optional(),
  /**
   * 同じアセットを何個も、少しずつずらして一斉に動かす（省略時は、今までどおり1つ。ADR-022）
   * 設計意図:
   * - DDoS 攻撃の「たくさんの機器から、一斉に押し寄せる」ことを、動きで見せるため。個数はここに書かせず固定する
   *   （src/components/stage/stageGeometry.ts の SWARM_COPY_COUNT）。書ける値を増やすと、重ならないことを確かめる組み合わせが増えるため
   * - 最後の1つが、1つのときと同じ時刻に着く。1ステップの長さ・着いた後の演出・結果パネルの出る時刻は変えない（しぐさと同じ考え方：ADR-013）
   * - しぐさ（gesture）と一緒に書けない。群れは出発をずらすため、しぐさを見せ終える前に出発するものが出てしまう
   * - true だけを受け付ける。false は省略と同じ意味になり、書き方が2通りになるため（harmOnArrival・recovery と同じ考え方）
   */
  swarm: z.literal(true).optional(),
};

/** 通常のステップ：常に同じ解説を出す */
const plainStepSchema = z.strictObject({
  ...stepBaseShape,
  caption: textSchema(TEXT_LIMITS.caption),
  /**
   * 届いても、両端のノードを被害にしない（省略時は、今までどおり被害にする。ADR-019）
   * 設計意図:
   * - 攻撃の入力が Web サイトに「届いただけ」で、まだ何も起きていないステップがある（SQLインジェクションの1つ目）。
   *   被害にすると、次のステップで正しい防御が止めても Web サイトが赤いまま残り、「守れたのに被害を受けた」と誤解させる
   * - 書けるのは通常のステップだけにする（防御で止まりうるステップの形には無いため、書くと検証で拒否される）。
   *   勝敗を決めるステップで被害を隠すと、誤答で入られたことが見えなくなるため
   * - false だけを受け付ける。true は省略と同じ意味になり、書き方が2通りになるため
   */
  harmOnArrival: z.literal(false).optional(),
  /**
   * 復旧のステップ（省略時は、今までどおり攻撃の流れのステップ。ADR-020）
   * 設計意図:
   * - 「防げたから、元に戻せた」ことを見せるステップ（ランサムウェアで、つながっていなかったバックアップから
   *   元に戻す場面）。攻撃フェーズと、防げなかった検証では再生せず、勝敗を決めるステップで止めたときだけ再生する
   *   （src/domain/scenarioPlayer.ts の getPlaySequence）
   * - 書けるのは通常のステップだけにする（防御で止まりうるステップの形には無いため、書くと検証で拒否される）。
   *   止める・すり抜ける場面と、元に戻す場面を1つのステップで兼ねると、勝敗と演出が食い違うため
   * - true だけを受け付ける。false は省略と同じ意味になり、書き方が2通りになるため（harmOnArrival と同じ考え方）
   * - 書く場所・両端のノード・長さの決まりは、下の scenarioSchema の superRefine で検査する
   */
  recovery: z.literal(true).optional(),
});

/** 防御で止まりうるステップ：防御の有無・正誤で解説と演出が変わる */
const defendableStepSchema = z.strictObject({
  ...stepBaseShape,
  blockedBy: idSchema,
  captionVulnerable: textSchema(TEXT_LIMITS.caption),
  captionProtected: textSchema(TEXT_LIMITS.caption),
  captionWrongDefense: textSchema(TEXT_LIMITS.caption),
});

const stepSchema = z.union([plainStepSchema, defendableStepSchema]);

/**
 * 例示用に予約されたドメイン（RFC 2606・RFC 6761）かどうか
 *
 * 設計意図:
 * - 偽メールの見本には、実在する組織のドメイン（なりすましになる）や、誰でも取得できるドメイン
 *   （読んだ人が打ち込むと、本物の悪意あるサイトにつながりうる）を載せない
 * - 末尾が .example / .test / .invalid のもの、または example.com / example.net / example.org とそのサブドメインだけを許す。
 *   「example.com.evil.com」のように先頭だけ本物に見せたアドレスは、末尾で判定するため通らない
 */
export function isReservedExampleHost(host: string): boolean {
  return /(?:^|\.)(?:example|test|invalid)$/.test(host) || /(?:^|\.)example\.(?:com|net|org)$/.test(host);
}

const RESERVED_DOMAIN_MESSAGE =
  '例示用のドメイン（example.com・example.net・example.org、または末尾が .example / .test / .invalid）だけを使えます';

/** 偽メールの見本の差出人アドレス。小文字の英数字の形に限り、ドメインは例示用だけを許す */
const exampleMailAddressSchema = textSchema(TEXT_LIMITS.mailAddress).superRefine((value, ctx) => {
  const match = /^[a-z0-9._+-]+@([a-z0-9.-]+)$/.exec(value);
  if (!match) {
    ctx.addIssue({ code: 'custom', message: 'メールアドレスの形（小文字の英数字）にしてください' });
  } else if (!isReservedExampleHost(match[1] ?? '')) {
    ctx.addIssue({ code: 'custom', message: RESERVED_DOMAIN_MESSAGE });
  }
});

/**
 * 偽メールの見本のリンク先。http(s) の形に限り、ドメインは例示用だけを許す
 * 設計意図: 画面ではリンクにせず文字として出すが、javascript: などの形をデータの段階で拒否しておく
 */
const exampleUrlSchema = textSchema(TEXT_LIMITS.mailUrl).superRefine((value, ctx) => {
  const match = /^https?:\/\/([a-z0-9.-]+)(?:[/?#][\x21-\x7e]*)?$/.exec(value);
  if (!match) {
    ctx.addIssue({ code: 'custom', message: 'https:// で始まる、空白を含まないアドレス（小文字の英数字）にしてください' });
  } else if (!isReservedExampleHost(match[1] ?? '')) {
    ctx.addIssue({ code: 'custom', message: RESERVED_DOMAIN_MESSAGE });
  }
});

/**
 * 攻撃者が送ってくる偽メールの見本（手口のふりかえりで見せる）
 * 設計意図: リンク（ボタンの文言 linkLabel とリンク先 linkUrl）は、文だけで返信や振込を頼む偽メール
 * （ビジネスメール詐欺など：ADR-017）のために省けるようにする。片方だけだと「ボタンはあるのに行き先が無い」
 * 見本になるため、2つとも書くか、2つとも書かないかのどちらかに限る（下の superRefine）
 */
const lureMailSchema = z
  .strictObject({
    senderName: textSchema(TEXT_LIMITS.label),
    senderAddress: exampleMailAddressSchema,
    subject: textSchema(TEXT_LIMITS.mailSubject),
    body: textSchema(TEXT_LIMITS.mailBody),
    linkLabel: textSchema(TEXT_LIMITS.mailLinkLabel).optional(),
    linkUrl: exampleUrlSchema.optional(),
  })
  .superRefine((mail, ctx) => {
    if ((mail.linkLabel === undefined) !== (mail.linkUrl === undefined)) {
      const missing = mail.linkLabel === undefined ? 'linkLabel' : 'linkUrl';
      ctx.addIssue({
        code: 'custom',
        path: [missing],
        message: 'linkLabel と linkUrl は、2つとも書くか、2つとも書かないかのどちらかにしてください',
      });
    }
  });

/** 引っかかってしまう理由の1つ。target を書くと、見本のその場所に同じ番号の印が付く */
const lurePointSchema = z.strictObject({
  target: z.enum(LURE_TARGETS).optional(),
  ...explanationPointShape,
});

/**
 * 手口のふりかえり（攻撃を最後まで見た後に「なぜ引っかかってしまうのか」として出す）
 * 設計意図: 攻撃の仕組みだけを書き、どの防御パーツが効くかは書かない（防御配置の答えのヒントにしないため）
 */
const lureSchema = z.strictObject({
  mail: lureMailSchema.optional(),
  points: z.array(lurePointSchema).min(COUNT_LIMITS.lurePoints.min).max(COUNT_LIMITS.lurePoints.max),
});

/** 同じ値が2回以上出てくる ID を返す（出現順・重複なし） */
function findDuplicates(ids: readonly string[]): string[] {
  const seen = new Set<string>();
  const duplicates = new Set<string>();
  for (const id of ids) {
    if (seen.has(id)) duplicates.add(id);
    seen.add(id);
  }
  return [...duplicates];
}

/**
 * 復旧のステップ（steps[].recovery：ADR-020）の書き方を検査する
 *
 * 設計意図:
 * - 勝敗を決めるステップ（最初の、防御で止まりうるステップ）より後にだけ書ける。守れたときは
 *   「勝敗を決めるステップまで ＋ 復旧のステップ」を再生するため、それより前に書くと再生されない
 * - 両端に攻撃する側のノード（攻撃者・偽サイトなど）を指定できない。攻撃者へ何かを「元に戻す」場面は無く、
 *   状態の規則（攻撃する側は届いても被害にしない：ADR-016）とも食い違うため
 * - harmOnArrival と一緒に書けない。復旧のステップは、もともと被害にしないため、書いても意味が無い
 * - 守れたときの流れの長さは、攻撃の流れの長さ以下にする。ステップの表示（「3 / 5」など）の分母は、
 *   どのフェーズでも攻撃の流れのステップ数にするため（分母で勝敗を先に見せない）、分子が分母を超えないようにする
 */
function checkRecoverySteps(
  nodes: readonly z.infer<typeof nodeSchema>[],
  steps: readonly z.infer<typeof stepSchema>[],
  addIssue: (path: (string | number)[], message: string) => void,
): void {
  const attackerSideIds = new Set(
    nodes.filter((node) => ATTACKER_SIDE_NODE_TYPES.includes(node.type)).map((node) => node.id),
  );
  const decisiveIndex = steps.findIndex((step) => 'blockedBy' in step);
  let recoveryCount = 0;

  steps.forEach((step, index) => {
    if (!('recovery' in step) || step.recovery !== true) return;
    recoveryCount += 1;
    if (decisiveIndex === -1 || index < decisiveIndex) {
      addIssue(
        ['steps', index, 'recovery'],
        '復旧のステップは、勝敗を決めるステップ（最初の、防御で止まりうるステップ）より後に書いてください',
      );
    }
    for (const key of ['from', 'to'] as const) {
      if (attackerSideIds.has(step[key])) {
        addIssue(
          ['steps', index, key],
          `復旧のステップの ${key} に、攻撃する側のノード「${step[key]}」は指定できません`,
        );
      }
    }
    if (step.harmOnArrival !== undefined) {
      addIssue(
        ['steps', index, 'harmOnArrival'],
        '復旧のステップは、もともと被害にしないため、harmOnArrival と一緒に書けません',
      );
    }
  });

  if (recoveryCount === 0 || decisiveIndex === -1) return;
  const attackLength = steps.length - recoveryCount;
  const protectedLength = decisiveIndex + 1 + recoveryCount;
  if (protectedLength > attackLength) {
    addIssue(
      ['steps'],
      `守れたときの流れ（${protectedLength} ステップ）が、攻撃の流れ（${attackLength} ステップ）より長くなっています。ステップの表示の分母を超えるため、復旧のステップを減らしてください`,
    );
  }
}

export const scenarioSchema = z
  .strictObject({
    id: idSchema,
    title: textSchema(TEXT_LIMITS.title),
    description: textSchema(TEXT_LIMITS.description),
    /**
     * シナリオ一覧での並び順（小さいほど上。ADR-015）
     * 設計意図: id は進捗の保存に使うため公開後に変えられず、ファイル名の順では並びを決められない。
     * 並びをデータに持たせ、シナリオを置くだけで一覧に出る形（ADR-003）を保つ。画面の番号は並べた後に
     * 上から 1, 2, 3… と振るため、間を空けて（10・20…）書いてもよい。重複は読み込み時に検査する
     */
    order: z.number().int('整数にしてください').min(1, '1 以上にしてください'),
    nodes: z.array(nodeSchema).min(COUNT_LIMITS.nodes.min).max(COUNT_LIMITS.nodes.max),
    defenseOptions: z
      .array(defenseOptionSchema)
      .min(COUNT_LIMITS.defenseOptions.min)
      .max(COUNT_LIMITS.defenseOptions.max),
    defenseSlots: z
      .array(defenseSlotSchema)
      .min(COUNT_LIMITS.defenseSlots.min)
      .max(COUNT_LIMITS.defenseSlots.max),
    steps: z.array(stepSchema).min(COUNT_LIMITS.steps.min).max(COUNT_LIMITS.steps.max),
    lure: lureSchema.optional(),
  })
  .superRefine((scenario, ctx) => {
    // 設計意図: 単体の形が正しいデータに対してだけ、ID の参照関係を検証する（要件定義書 3.5 の相互チェック）
    const addIssue = (path: (string | number)[], message: string) => {
      ctx.addIssue({ code: 'custom', path, message });
    };

    const groups = [
      ['nodes', scenario.nodes],
      ['defenseOptions', scenario.defenseOptions],
      ['defenseSlots', scenario.defenseSlots],
    ] as const;
    for (const [key, items] of groups) {
      for (const duplicate of findDuplicates(items.map((item) => item.id))) {
        addIssue([key], `ID「${duplicate}」が重複しています`);
      }
    }

    const nodeIds = new Set(scenario.nodes.map((node) => node.id));
    const defenseIds = new Set(scenario.defenseOptions.map((option) => option.id));

    scenario.defenseSlots.forEach((slot, index) => {
      if (!nodeIds.has(slot.targetNode)) {
        addIssue(['defenseSlots', index, 'targetNode'], `ノード「${slot.targetNode}」が nodes にありません`);
      }
      if (!defenseIds.has(slot.correctDefenseId)) {
        addIssue(
          ['defenseSlots', index, 'correctDefenseId'],
          `防御パーツ「${slot.correctDefenseId}」が defenseOptions にありません`,
        );
      }
    });

    const correctDefenseIds = new Set(scenario.defenseSlots.map((slot) => slot.correctDefenseId));
    const usedBlockedBy = new Set<string>();

    scenario.steps.forEach((step, index) => {
      if (step.step !== index + 1) {
        addIssue(['steps', index, 'step'], `step は 1 からの連番にしてください（期待値：${index + 1}）`);
      }
      if (!nodeIds.has(step.from)) {
        addIssue(['steps', index, 'from'], `ノード「${step.from}」が nodes にありません`);
      }
      if (!nodeIds.has(step.to)) {
        addIssue(['steps', index, 'to'], `ノード「${step.to}」が nodes にありません`);
      }
      if (step.from === step.to) {
        addIssue(['steps', index, 'to'], 'from と to に同じノードは指定できません');
      }
      if ('blockedBy' in step) {
        usedBlockedBy.add(step.blockedBy);
        if (!defenseIds.has(step.blockedBy)) {
          addIssue(['steps', index, 'blockedBy'], `防御パーツ「${step.blockedBy}」が defenseOptions にありません`);
        } else if (!correctDefenseIds.has(step.blockedBy)) {
          addIssue(
            ['steps', index, 'blockedBy'],
            `「${step.blockedBy}」はどのスロットの correctDefenseId でもありません（正解の二重定義が食い違っています）`,
          );
        }
      }
    });

    // 正解ではないパーツの説明は、成功したときにしか出さないため表示されない（書き間違いとして知らせる）
    scenario.defenseOptions.forEach((option, index) => {
      if (option.explainer !== undefined && !correctDefenseIds.has(option.id)) {
        addIssue(
          ['defenseOptions', index, 'explainer'],
          `「${option.id}」はどのスロットの正解でもないため、explainer は表示されません（正解のパーツに書いてください）`,
        );
      }
      // 正解のパーツは失敗しないため、防げなかった理由は表示されない（書き間違いとして知らせる）
      if (option.failureDetail !== undefined && correctDefenseIds.has(option.id)) {
        addIssue(
          ['defenseOptions', index, 'failureDetail'],
          `「${option.id}」はスロットの正解のため、failureDetail は表示されません（正解ではないパーツに書いてください）`,
        );
      }
      // 詳しい説明は「気を付けること」の続きとして出すため、本体が無いと置き場所が無い
      if (option.explainer?.cautionDetail !== undefined && option.explainer.caution === undefined) {
        addIssue(
          ['defenseOptions', index, 'explainer', 'cautionDetail'],
          'caution が無いため、cautionDetail は表示されません（caution も書いてください）',
        );
      }
    });

    // 見本が無いのに場所を指すと、印を付ける先が無い。リンクの無い見本でリンク先を指すときも同じ
    if (scenario.lure) {
      const { mail } = scenario.lure;
      scenario.lure.points.forEach((point, index) => {
        if (point.target === undefined) return;
        if (!mail) {
          addIssue(['lure', 'points', index, 'target'], '偽メールの見本（lure.mail）が無いため、target は指定できません');
        } else if (point.target === 'link' && mail.linkUrl === undefined) {
          addIssue(
            ['lure', 'points', index, 'target'],
            '偽メールの見本にリンク（linkLabel・linkUrl）が無いため、target に link は指定できません',
          );
        }
      });
    }

    checkRecoverySteps(scenario.nodes, scenario.steps, addIssue);

    // 群れは出発をずらすため、しぐさを見せ終える前に出発するものが出てしまう（ADR-022）
    scenario.steps.forEach((step, index) => {
      if (step.swarm === true && step.gesture !== undefined) {
        addIssue(['steps', index, 'swarm'], '一斉に動かすステップ（swarm）には、しぐさ（gesture）を一緒に書けません');
      }
    });

    scenario.defenseSlots.forEach((slot, index) => {
      if (defenseIds.has(slot.correctDefenseId) && !usedBlockedBy.has(slot.correctDefenseId)) {
        addIssue(
          ['defenseSlots', index, 'correctDefenseId'],
          `正解「${slot.correctDefenseId}」を blockedBy に持つステップがありません（正解を選んでも何も防げません）`,
        );
      }
    });
  });

export type Scenario = z.infer<typeof scenarioSchema>;
export type ScenarioNode = Scenario['nodes'][number];
export type DefenseOption = Scenario['defenseOptions'][number];
export type DefenseSlot = Scenario['defenseSlots'][number];
export type ScenarioStep = Scenario['steps'][number];
export type DefendableStep = Extract<ScenarioStep, { blockedBy: string }>;
export type NodeType = (typeof NODE_TYPES)[number];
export type DefenseIcon = (typeof DEFENSE_ICONS)[number];
export type AssetType = (typeof ASSET_TYPES)[number];
export type GestureType = (typeof GESTURE_TYPES)[number];
export type DefenseExplainer = NonNullable<DefenseOption['explainer']>;
/** 開け閉めできる詳しい説明（cautionDetail・failureDetail で共通の形） */
export type ExplanationDetail = z.infer<typeof explanationDetailSchema>;
export type ScenarioLure = NonNullable<Scenario['lure']>;
export type LureMail = NonNullable<ScenarioLure['mail']>;
export type LurePoint = ScenarioLure['points'][number];
export type LureTarget = (typeof LURE_TARGETS)[number];

/** 防御で止まりうるステップかどうか（ステップの2つの形を見分ける） */
export function isDefendableStep(step: ScenarioStep): step is DefendableStep {
  return 'blockedBy' in step;
}

/**
 * 復旧のステップかどうか（ADR-020）
 * 書けるのは通常のステップだけなので（スキーマが検査）、防御で止まりうるステップとは重ならない
 */
export function isRecoveryStep(step: ScenarioStep): boolean {
  return 'recovery' in step && step.recovery === true;
}

/** 検証エラー1件。path はドット区切り（例：steps.2.blockedBy）で、ログとエラー画面にそのまま出せる形 */
export interface ScenarioIssue {
  path: string;
  message: string;
}

export type ScenarioParseResult =
  | { ok: true; scenario: Scenario }
  | { ok: false; issues: ScenarioIssue[] };

function formatPath(path: readonly PropertyKey[]): string {
  return path.length > 0 ? path.map(String).join('.') : '(root)';
}

/**
 * Zod のエラーを「場所＋理由」の一覧へ平らにする
 *
 * 設計意図:
 * - ステップの2つの形（union）のどちらにも合わないと、Zod は `steps.0` に「Invalid input」とだけ報告し、
 *   どの項目を直せばよいか分からない。そこで違反が最も少ない形（＝書き手が意図したと考えられる形）の
 *   詳細を、元の場所に連結して返す
 */
function flattenIssues(issues: readonly z.core.$ZodIssue[], basePath: readonly PropertyKey[] = []): ScenarioIssue[] {
  return issues.flatMap((issue) => {
    const path = [...basePath, ...issue.path];
    if (issue.code === 'invalid_union' && issue.errors.length > 0) {
      const closest = issue.errors.reduce((best, branch) => (branch.length < best.length ? branch : best));
      return flattenIssues(closest, path);
    }
    return [{ path: formatPath(path), message: issue.message }];
  });
}

/**
 * 型の付いていない値をシナリオとして検証する
 *
 * 設計意図:
 * - 例外を投げずに結果オブジェクトで返し、呼び出し側が必ずフォールバックを用意する形にする
 * - エラーにはデータ本体を含めず、場所（path）と理由（message）だけを返す（ログへの全文出力を防ぐ）
 */
export function parseScenario(input: unknown): ScenarioParseResult {
  const result = scenarioSchema.safeParse(input);
  if (result.success) {
    return { ok: true, scenario: result.data };
  }
  return { ok: false, issues: flattenIssues(result.error.issues) };
}
