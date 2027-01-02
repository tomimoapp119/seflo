import type { ComponentType } from 'react';
import type { AssetType, DefenseIcon, GestureType, NodeType } from '../../schemas/scenario.ts';
import { AccessRequestAsset } from './AccessRequestAsset.tsx';
import { AttackOrderAsset } from './AttackOrderAsset.tsx';
import { AttackerIcon } from './AttackerIcon.tsx';
import { BackupStorageIcon } from './BackupStorageIcon.tsx';
import { BotnetIcon } from './BotnetIcon.tsx';
import { CdnIcon } from './CdnIcon.tsx';
import { CloudSyncIcon } from './CloudSyncIcon.tsx';
import { DailyBackupIcon } from './DailyBackupIcon.tsx';
import { EmployeePcIcon } from './EmployeePcIcon.tsx';
import { FakeLoginScreen } from './FakeLoginScreen.tsx';
import { FakeMailAsset } from './FakeMailAsset.tsx';
import { FakeSiteIcon } from './FakeSiteIcon.tsx';
import { FakeWifiIcon } from './FakeWifiIcon.tsx';
import { FileServerIcon } from './FileServerIcon.tsx';
import { FirewallIcon } from './FirewallIcon.tsx';
import { InjectedInputAsset } from './InjectedInputAsset.tsx';
import { LeakedDataAsset } from './LeakedDataAsset.tsx';
import { MailServerIcon } from './MailServerIcon.tsx';
import { MfaShieldIcon } from './MfaShieldIcon.tsx';
import { OfflineBackupIcon } from './OfflineBackupIcon.tsx';
import { OneTimeCodeIcon } from './OneTimeCodeIcon.tsx';
import { PasskeyIcon } from './PasskeyIcon.tsx';
import { PasswordRefreshIcon } from './PasswordRefreshIcon.tsx';
import { PaymentAsset } from './PaymentAsset.tsx';
import { PlaceholderIcon } from './PlaceholderIcon.tsx';
import { RansomNoteAsset } from './RansomNoteAsset.tsx';
import { RansomwareAsset } from './RansomwareAsset.tsx';
import { RestoredDataAsset } from './RestoredDataAsset.tsx';
import { SenderAuthIcon } from './SenderAuthIcon.tsx';
import { ServerUpgradeIcon } from './ServerUpgradeIcon.tsx';
import { StolenPasswordAsset } from './StolenPasswordAsset.tsx';
import { StolenSessionAsset } from './StolenSessionAsset.tsx';
import { TlsEncryptionIcon } from './TlsEncryptionIcon.tsx';
import { VaultServerIcon } from './VaultServerIcon.tsx';
import { VirusScanIcon } from './VirusScanIcon.tsx';
import { VpnGatewayIcon } from './VpnGatewayIcon.tsx';
import { WebServerIcon } from './WebServerIcon.tsx';
import { WebServiceIcon } from './WebServiceIcon.tsx';
import { WifiKeyIcon } from './WifiKeyIcon.tsx';
import type { GestureVisualProps, StatusIconProps } from './types.ts';

/**
 * シナリオ JSON の名前 → SVG コンポーネントの対応表
 *
 * 設計意図:
 * - スキーマ（src/schemas/scenario.ts）の NODE_TYPES・DEFENSE_ICONS・ASSET_TYPES・GESTURE_TYPES と1対1で対応させる。
 *   `satisfies Record<...>` により、スキーマに値を足して対応表を書き忘れると型エラーになる
 * - 描画側はこの表だけを引き、種類ごとの分岐（switch 等）を書かない
 */
type IconComponent = ComponentType<StatusIconProps>;

export const NODE_ICONS = {
  attacker: AttackerIcon,
  user_pc: EmployeePcIcon,
  vault_server: VaultServerIcon,
  fake_site: FakeSiteIcon,
  mail_server: MailServerIcon,
  fake_wifi: FakeWifiIcon,
  web_server: WebServerIcon,
  vpn_gateway: VpnGatewayIcon,
  file_server: FileServerIcon,
  backup_storage: BackupStorageIcon,
  botnet: BotnetIcon,
  web_service: WebServiceIcon,
} satisfies Record<NodeType, IconComponent>;

export const DEFENSE_ICON_COMPONENTS = {
  shield_phone: MfaShieldIcon,
  key_refresh: PasswordRefreshIcon,
  passkey: PasskeyIcon,
  one_time_code: OneTimeCodeIcon,
  sender_auth: SenderAuthIcon,
  virus_scan: VirusScanIcon,
  tls_encryption: TlsEncryptionIcon,
  wifi_key: WifiKeyIcon,
  firewall: FirewallIcon,
  placeholder: PlaceholderIcon,
  offline_backup: OfflineBackupIcon,
  daily_backup: DailyBackupIcon,
  cloud_sync: CloudSyncIcon,
  cdn: CdnIcon,
  server_upgrade: ServerUpgradeIcon,
} satisfies Record<DefenseIcon, IconComponent>;

export const ASSET_ICONS = {
  fake_mail: FakeMailAsset,
  stolen_password: StolenPasswordAsset,
  leaked_data: LeakedDataAsset,
  stolen_session: StolenSessionAsset,
  payment: PaymentAsset,
  injected_input: InjectedInputAsset,
  ransomware: RansomwareAsset,
  ransom_note: RansomNoteAsset,
  restored_data: RestoredDataAsset,
  attack_order: AttackOrderAsset,
  access_request: AccessRequestAsset,
} satisfies Record<AssetType, IconComponent>;

/** steps[].gesture → しぐさの吹き出し（状態を持たないため、ほかの対応表と型を分ける） */
export const GESTURE_VISUALS = {
  enter_credentials: FakeLoginScreen,
} satisfies Record<GestureType, ComponentType<GestureVisualProps>>;
