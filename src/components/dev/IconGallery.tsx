import type { ComponentType } from 'react';
import { AccessRequestAsset } from '../icons/AccessRequestAsset.tsx';
import { AttackOrderAsset } from '../icons/AttackOrderAsset.tsx';
import { AttackerIcon } from '../icons/AttackerIcon.tsx';
import { BackupStorageIcon } from '../icons/BackupStorageIcon.tsx';
import { BotnetIcon } from '../icons/BotnetIcon.tsx';
import { CdnIcon } from '../icons/CdnIcon.tsx';
import { CloudSyncIcon } from '../icons/CloudSyncIcon.tsx';
import { DailyBackupIcon } from '../icons/DailyBackupIcon.tsx';
import { EmployeePcIcon } from '../icons/EmployeePcIcon.tsx';
import { FakeLoginScreen } from '../icons/FakeLoginScreen.tsx';
import { FakeMailAsset } from '../icons/FakeMailAsset.tsx';
import { FakeSiteIcon } from '../icons/FakeSiteIcon.tsx';
import { FakeWifiIcon } from '../icons/FakeWifiIcon.tsx';
import { FileServerIcon } from '../icons/FileServerIcon.tsx';
import { FirewallIcon } from '../icons/FirewallIcon.tsx';
import { InjectedInputAsset } from '../icons/InjectedInputAsset.tsx';
import { LeakedDataAsset } from '../icons/LeakedDataAsset.tsx';
import { MailServerIcon } from '../icons/MailServerIcon.tsx';
import { MfaShieldIcon } from '../icons/MfaShieldIcon.tsx';
import { OfflineBackupIcon } from '../icons/OfflineBackupIcon.tsx';
import { OneTimeCodeIcon } from '../icons/OneTimeCodeIcon.tsx';
import { PasskeyIcon } from '../icons/PasskeyIcon.tsx';
import { PasswordRefreshIcon } from '../icons/PasswordRefreshIcon.tsx';
import { PaymentAsset } from '../icons/PaymentAsset.tsx';
import { PlaceholderIcon } from '../icons/PlaceholderIcon.tsx';
import { RansomNoteAsset } from '../icons/RansomNoteAsset.tsx';
import { RansomwareAsset } from '../icons/RansomwareAsset.tsx';
import { RestoredDataAsset } from '../icons/RestoredDataAsset.tsx';
import { SefloLogo } from '../icons/SefloLogo.tsx';
import { SenderAuthIcon } from '../icons/SenderAuthIcon.tsx';
import { ServerUpgradeIcon } from '../icons/ServerUpgradeIcon.tsx';
import { StolenPasswordAsset } from '../icons/StolenPasswordAsset.tsx';
import { StolenSessionAsset } from '../icons/StolenSessionAsset.tsx';
import { TlsEncryptionIcon } from '../icons/TlsEncryptionIcon.tsx';
import { VaultServerIcon } from '../icons/VaultServerIcon.tsx';
import { VirusScanIcon } from '../icons/VirusScanIcon.tsx';
import { VpnGatewayIcon } from '../icons/VpnGatewayIcon.tsx';
import { WebServerIcon } from '../icons/WebServerIcon.tsx';
import { WebServiceIcon } from '../icons/WebServiceIcon.tsx';
import { WifiKeyIcon } from '../icons/WifiKeyIcon.tsx';
import { ICON_STATUSES, type GestureTail, type IconStatus, type StatusIconProps } from '../icons/types.ts';

/**
 * SVG イラストの見本一覧（開発時の目視確認用）
 *
 * 設計意図:
 * - 全イラストを3つの状態で並べ、統一感・状態の見分けやすさをブラウザで確認できるようにする
 * - 開発サーバーの `/#icons` でだけ開く。本番ビルドには含めない（App.tsx で import.meta.env.DEV のときだけ読み込む）。
 *   Phase 2 でイラストを追加するときに、規格のテスト（tests/components/icons.test.tsx）と合わせて見た目を確かめるため
 */

const GALLERY_ITEMS: { name: string; label: string; Icon: ComponentType<StatusIconProps> }[] = [
  { name: 'AttackerIcon', label: '攻撃者', Icon: AttackerIcon },
  { name: 'EmployeePcIcon', label: '社員のPC', Icon: EmployeePcIcon },
  { name: 'VaultServerIcon', label: '社内サーバー', Icon: VaultServerIcon },
  { name: 'FakeSiteIcon', label: '偽サイト', Icon: FakeSiteIcon },
  { name: 'MailServerIcon', label: '会社のメールサーバー', Icon: MailServerIcon },
  { name: 'FakeWifiIcon', label: '偽の Wi-Fi', Icon: FakeWifiIcon },
  { name: 'WebServerIcon', label: '通販サイト（Web サイト）', Icon: WebServerIcon },
  { name: 'VpnGatewayIcon', label: 'VPN 機器', Icon: VpnGatewayIcon },
  { name: 'FileServerIcon', label: 'ファイルサーバー', Icon: FileServerIcon },
  { name: 'BackupStorageIcon', label: 'バックアップ', Icon: BackupStorageIcon },
  { name: 'BotnetIcon', label: '乗っ取られた機器', Icon: BotnetIcon },
  { name: 'WebServiceIcon', label: '会社の Web サイト（DDoS）', Icon: WebServiceIcon },
  { name: 'FakeMailAsset', label: '偽メール', Icon: FakeMailAsset },
  { name: 'StolenPasswordAsset', label: '盗まれた鍵', Icon: StolenPasswordAsset },
  { name: 'LeakedDataAsset', label: '持ち出された情報', Icon: LeakedDataAsset },
  { name: 'InjectedInputAsset', label: '命令を混ぜた入力', Icon: InjectedInputAsset },
  { name: 'RansomwareAsset', label: 'ランサムウェア', Icon: RansomwareAsset },
  { name: 'RansomNoteAsset', label: '脅迫文', Icon: RansomNoteAsset },
  { name: 'RestoredDataAsset', label: '元に戻すファイル', Icon: RestoredDataAsset },
  { name: 'AttackOrderAsset', label: '攻撃の指令', Icon: AttackOrderAsset },
  { name: 'AccessRequestAsset', label: 'アクセス（ページを見せて）', Icon: AccessRequestAsset },
  { name: 'StolenSessionAsset', label: '写し取られた通行証', Icon: StolenSessionAsset },
  { name: 'PaymentAsset', label: '振込のお金', Icon: PaymentAsset },
  { name: 'MfaShieldIcon', label: '多要素認証（MFA）', Icon: MfaShieldIcon },
  { name: 'PasswordRefreshIcon', label: '定期的なパスワード変更', Icon: PasswordRefreshIcon },
  { name: 'PasskeyIcon', label: 'パスキー', Icon: PasskeyIcon },
  { name: 'OneTimeCodeIcon', label: '確認コード', Icon: OneTimeCodeIcon },
  { name: 'SenderAuthIcon', label: '送信元の認証', Icon: SenderAuthIcon },
  { name: 'VirusScanIcon', label: 'ウイルス検査', Icon: VirusScanIcon },
  { name: 'TlsEncryptionIcon', label: '通信の暗号化', Icon: TlsEncryptionIcon },
  { name: 'WifiKeyIcon', label: '鍵マークの付いた Wi-Fi', Icon: WifiKeyIcon },
  { name: 'FirewallIcon', label: 'ファイアウォール', Icon: FirewallIcon },
  { name: 'PlaceholderIcon', label: '命令と入力を分ける', Icon: PlaceholderIcon },
  { name: 'OfflineBackupIcon', label: 'ネットワークから切り離したバックアップ', Icon: OfflineBackupIcon },
  { name: 'DailyBackupIcon', label: '毎日のバックアップ', Icon: DailyBackupIcon },
  { name: 'CloudSyncIcon', label: 'クラウドと同期するフォルダ', Icon: CloudSyncIcon },
  { name: 'CdnIcon', label: 'CDN', Icon: CdnIcon },
  { name: 'ServerUpgradeIcon', label: 'サーバーを性能の高いものに替える', Icon: ServerUpgradeIcon },
];

/** しぐさの吹き出しは状態を持たないため、しっぽの向きごとに並べる（ADR-013） */
const GESTURE_TAILS: { tail: GestureTail; label: string }[] = [
  { tail: 'bottom', label: 'ノードの上' },
  { tail: 'top', label: 'ノードの下' },
  { tail: 'left', label: 'ノードの右' },
  { tail: 'right', label: 'ノードの左' },
];

const STATUS_LABELS: Record<IconStatus, string> = {
  normal: '通常',
  danger: '危険',
  protected: '防御',
};

export function IconGallery() {
  return (
    <section aria-labelledby="icon-gallery-heading" className="w-full rounded-lg border border-slate-200 bg-white p-4 text-left shadow-sm">
      <h2 id="icon-gallery-heading" className="text-lg font-bold text-slate-900">
        イラスト見本（開発用）
      </h2>
      <div className="mt-2 flex items-center gap-3 text-sm text-slate-700">
        <SefloLogo className="h-10 w-10" />
        <SefloLogo className="h-6 w-6" />
        <span>ロゴ（40px・24px）</span>
      </div>
      <table className="mt-3 w-full border-collapse text-sm">
        <thead>
          <tr>
            <th scope="col" className="p-1 text-left text-slate-700">
              イラスト
            </th>
            {ICON_STATUSES.map((status) => (
              <th key={status} scope="col" className="p-1 text-slate-700">
                {STATUS_LABELS[status]}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {GALLERY_ITEMS.map(({ name, label, Icon }) => (
            <tr key={name} className="border-t border-slate-200">
              <th scope="row" className="p-1 text-left font-medium text-slate-900">
                {label}
                <span className="block text-xs font-normal text-slate-700">{name}</span>
              </th>
              {ICON_STATUSES.map((status) => (
                <td key={status} className="p-1">
                  <Icon status={status} className="mx-auto h-20 w-20" title={`${label}（${STATUS_LABELS[status]}）`} />
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
      <h3 className="mt-4 text-base font-bold text-slate-900">しぐさの吹き出し（FakeLoginScreen：偽のログイン画面に入力する）</h3>
      <p className="text-xs text-slate-700">入力の動き（伏せ字が1つずつ増える）は、ステージの再生中だけ動く。ここでは入力し終えた姿を出す。</p>
      <ul className="mt-2 grid grid-cols-2 gap-3 sm:grid-cols-4">
        {GESTURE_TAILS.map(({ tail, label }) => (
          <li key={tail} className="text-center text-xs text-slate-700">
            <FakeLoginScreen tail={tail} className="mx-auto h-24 w-24" title={`偽のログイン画面（${label}に出す形）`} />
            {label}
          </li>
        ))}
      </ul>
    </section>
  );
}
