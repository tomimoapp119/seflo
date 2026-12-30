import type { ComponentType } from 'react';
import type { AssetType, DefenseIcon, NodeType } from '../../schemas/scenario.ts';
import { AttackerIcon } from './AttackerIcon.tsx';
import { EmployeePcIcon } from './EmployeePcIcon.tsx';
import { FakeMailAsset } from './FakeMailAsset.tsx';
import { MfaShieldIcon } from './MfaShieldIcon.tsx';
import { PasswordRefreshIcon } from './PasswordRefreshIcon.tsx';
import { StolenPasswordAsset } from './StolenPasswordAsset.tsx';
import { VaultServerIcon } from './VaultServerIcon.tsx';
import type { StatusIconProps } from './types.ts';

/**
 * シナリオ JSON の名前 → SVG コンポーネントの対応表
 *
 * 設計意図:
 * - スキーマ（src/schemas/scenario.ts）の NODE_TYPES・DEFENSE_ICONS・ASSET_TYPES と1対1で対応させる。
 *   `satisfies Record<...>` により、スキーマに値を足して対応表を書き忘れると型エラーになる
 * - 描画側はこの表だけを引き、種類ごとの分岐（switch 等）を書かない
 */
type IconComponent = ComponentType<StatusIconProps>;

export const NODE_ICONS = {
  attacker: AttackerIcon,
  user_pc: EmployeePcIcon,
  vault_server: VaultServerIcon,
} satisfies Record<NodeType, IconComponent>;

export const DEFENSE_ICON_COMPONENTS = {
  shield_phone: MfaShieldIcon,
  key_refresh: PasswordRefreshIcon,
} satisfies Record<DefenseIcon, IconComponent>;

export const ASSET_ICONS = {
  fake_mail: FakeMailAsset,
  stolen_password: StolenPasswordAsset,
} satisfies Record<AssetType, IconComponent>;
