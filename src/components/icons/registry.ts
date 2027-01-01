import type { ComponentType } from 'react';
import type { AssetType, DefenseIcon, GestureType, NodeType } from '../../schemas/scenario.ts';
import { AttackerIcon } from './AttackerIcon.tsx';
import { EmployeePcIcon } from './EmployeePcIcon.tsx';
import { FakeLoginScreen } from './FakeLoginScreen.tsx';
import { FakeMailAsset } from './FakeMailAsset.tsx';
import { FakeSiteIcon } from './FakeSiteIcon.tsx';
import { FakeWifiIcon } from './FakeWifiIcon.tsx';
import { FirewallIcon } from './FirewallIcon.tsx';
import { InjectedInputAsset } from './InjectedInputAsset.tsx';
import { LeakedDataAsset } from './LeakedDataAsset.tsx';
import { MailServerIcon } from './MailServerIcon.tsx';
import { MfaShieldIcon } from './MfaShieldIcon.tsx';
import { OneTimeCodeIcon } from './OneTimeCodeIcon.tsx';
import { PasskeyIcon } from './PasskeyIcon.tsx';
import { PasswordRefreshIcon } from './PasswordRefreshIcon.tsx';
import { PaymentAsset } from './PaymentAsset.tsx';
import { PlaceholderIcon } from './PlaceholderIcon.tsx';
import { SenderAuthIcon } from './SenderAuthIcon.tsx';
import { StolenPasswordAsset } from './StolenPasswordAsset.tsx';
import { StolenSessionAsset } from './StolenSessionAsset.tsx';
import { TlsEncryptionIcon } from './TlsEncryptionIcon.tsx';
import { VaultServerIcon } from './VaultServerIcon.tsx';
import { VirusScanIcon } from './VirusScanIcon.tsx';
import { WebServerIcon } from './WebServerIcon.tsx';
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
} satisfies Record<DefenseIcon, IconComponent>;

export const ASSET_ICONS = {
  fake_mail: FakeMailAsset,
  stolen_password: StolenPasswordAsset,
  leaked_data: LeakedDataAsset,
  stolen_session: StolenSessionAsset,
  payment: PaymentAsset,
  injected_input: InjectedInputAsset,
} satisfies Record<AssetType, IconComponent>;

/** steps[].gesture → しぐさの吹き出し（状態を持たないため、ほかの対応表と型を分ける） */
export const GESTURE_VISUALS = {
  enter_credentials: FakeLoginScreen,
} satisfies Record<GestureType, ComponentType<GestureVisualProps>>;
