import { render, screen } from '@testing-library/react';
import type { ComponentType, ReactElement } from 'react';
import { describe, expect, it } from 'vitest';
import faviconSvg from '../../public/favicon.svg?raw';
import { AccessRequestAsset } from '../../src/components/icons/AccessRequestAsset.tsx';
import { AttackOrderAsset } from '../../src/components/icons/AttackOrderAsset.tsx';
import { AttackerIcon } from '../../src/components/icons/AttackerIcon.tsx';
import { BackupStorageIcon } from '../../src/components/icons/BackupStorageIcon.tsx';
import { BotnetIcon } from '../../src/components/icons/BotnetIcon.tsx';
import { CdnIcon } from '../../src/components/icons/CdnIcon.tsx';
import { ClearedMarkIcon } from '../../src/components/icons/ClearedMarkIcon.tsx';
import { CloudSyncIcon } from '../../src/components/icons/CloudSyncIcon.tsx';
import { DailyBackupIcon } from '../../src/components/icons/DailyBackupIcon.tsx';
import { EmployeePcIcon } from '../../src/components/icons/EmployeePcIcon.tsx';
import { FakeLoginScreen } from '../../src/components/icons/FakeLoginScreen.tsx';
import { FakeMailAsset } from '../../src/components/icons/FakeMailAsset.tsx';
import { FakeSiteIcon } from '../../src/components/icons/FakeSiteIcon.tsx';
import { FakeWifiIcon } from '../../src/components/icons/FakeWifiIcon.tsx';
import { FileServerIcon } from '../../src/components/icons/FileServerIcon.tsx';
import { FirewallIcon } from '../../src/components/icons/FirewallIcon.tsx';
import { InjectedInputAsset } from '../../src/components/icons/InjectedInputAsset.tsx';
import { LeakedDataAsset } from '../../src/components/icons/LeakedDataAsset.tsx';
import { MailServerIcon } from '../../src/components/icons/MailServerIcon.tsx';
import { MfaShieldIcon } from '../../src/components/icons/MfaShieldIcon.tsx';
import { OfflineBackupIcon } from '../../src/components/icons/OfflineBackupIcon.tsx';
import { OneTimeCodeIcon } from '../../src/components/icons/OneTimeCodeIcon.tsx';
import { PasskeyIcon } from '../../src/components/icons/PasskeyIcon.tsx';
import { PasswordRefreshIcon } from '../../src/components/icons/PasswordRefreshIcon.tsx';
import { PaymentAsset } from '../../src/components/icons/PaymentAsset.tsx';
import { PlaceholderIcon } from '../../src/components/icons/PlaceholderIcon.tsx';
import { RansomNoteAsset } from '../../src/components/icons/RansomNoteAsset.tsx';
import { RansomwareAsset } from '../../src/components/icons/RansomwareAsset.tsx';
import { RestoredDataAsset } from '../../src/components/icons/RestoredDataAsset.tsx';
import {
  LOGO_FLOW_MAIN_PATH,
  LOGO_FLOW_SUB_PATH,
  LOGO_SHIELD_PATH,
  SefloLogo,
} from '../../src/components/icons/SefloLogo.tsx';
import { SenderAuthIcon } from '../../src/components/icons/SenderAuthIcon.tsx';
import { ServerUpgradeIcon } from '../../src/components/icons/ServerUpgradeIcon.tsx';
import { StolenPasswordAsset } from '../../src/components/icons/StolenPasswordAsset.tsx';
import { StolenSessionAsset } from '../../src/components/icons/StolenSessionAsset.tsx';
import { TlsEncryptionIcon } from '../../src/components/icons/TlsEncryptionIcon.tsx';
import { VaultServerIcon } from '../../src/components/icons/VaultServerIcon.tsx';
import { VirusScanIcon } from '../../src/components/icons/VirusScanIcon.tsx';
import { VpnGatewayIcon } from '../../src/components/icons/VpnGatewayIcon.tsx';
import { WebServerIcon } from '../../src/components/icons/WebServerIcon.tsx';
import { WebServiceIcon } from '../../src/components/icons/WebServiceIcon.tsx';
import { WifiKeyIcon } from '../../src/components/icons/WifiKeyIcon.tsx';
import { PALETTE, PALETTE_COLORS } from '../../src/components/icons/palette.ts';
import { ASSET_ICONS, DEFENSE_ICON_COMPONENTS, GESTURE_VISUALS, NODE_ICONS } from '../../src/components/icons/registry.ts';
import { ICON_STATUSES, type GestureTail, type StatusIconProps } from '../../src/components/icons/types.ts';
import { ASSET_TYPES, DEFENSE_ICONS, GESTURE_TYPES, NODE_TYPES } from '../../src/schemas/scenario.ts';

/**
 * SVG イラストのテスト（要件定義書 4.2 の統一ルールを自動で守る）
 *
 * 観点: viewBox / 線幅 2.5〜3 / 端点・角の丸み / パレット外の色を使わない / 状態の目印 /
 *       読み上げ（既定は装飾扱い） / 対応表の漏れ / ファビコンとロゴの一致 /
 *       しぐさの吹き出し（ADR-013：しっぽの向き・入力の動き・動きを減らす設定）/
 *       ランサムウェアの絵（ADR-020：入口の扉・暗号化されたファイル・線を抜いた保存装置など。文字を描かない）/
 *       DDoS 攻撃の絵（ADR-022：操られる機器の群れ・返事をしないサイトの砂時計・地球とまわりのサーバー・上向きの矢印・
 *       照準の指令・お客さんと同じ形のアクセス。文字を描かない）
 */

const STATUS_ICONS: [string, ComponentType<StatusIconProps>][] = [
  ['AttackerIcon', AttackerIcon],
  ['EmployeePcIcon', EmployeePcIcon],
  ['VaultServerIcon', VaultServerIcon],
  ['FakeSiteIcon', FakeSiteIcon],
  ['MailServerIcon', MailServerIcon],
  ['FakeWifiIcon', FakeWifiIcon],
  ['WebServerIcon', WebServerIcon],
  ['VpnGatewayIcon', VpnGatewayIcon],
  ['FileServerIcon', FileServerIcon],
  ['BackupStorageIcon', BackupStorageIcon],
  ['BotnetIcon', BotnetIcon],
  ['WebServiceIcon', WebServiceIcon],
  ['FakeMailAsset', FakeMailAsset],
  ['StolenPasswordAsset', StolenPasswordAsset],
  ['LeakedDataAsset', LeakedDataAsset],
  ['StolenSessionAsset', StolenSessionAsset],
  ['PaymentAsset', PaymentAsset],
  ['InjectedInputAsset', InjectedInputAsset],
  ['RansomwareAsset', RansomwareAsset],
  ['RansomNoteAsset', RansomNoteAsset],
  ['RestoredDataAsset', RestoredDataAsset],
  ['AttackOrderAsset', AttackOrderAsset],
  ['AccessRequestAsset', AccessRequestAsset],
  ['MfaShieldIcon', MfaShieldIcon],
  ['PasswordRefreshIcon', PasswordRefreshIcon],
  ['PasskeyIcon', PasskeyIcon],
  ['OneTimeCodeIcon', OneTimeCodeIcon],
  ['SenderAuthIcon', SenderAuthIcon],
  ['VirusScanIcon', VirusScanIcon],
  ['TlsEncryptionIcon', TlsEncryptionIcon],
  ['WifiKeyIcon', WifiKeyIcon],
  ['FirewallIcon', FirewallIcon],
  ['PlaceholderIcon', PlaceholderIcon],
  ['OfflineBackupIcon', OfflineBackupIcon],
  ['DailyBackupIcon', DailyBackupIcon],
  ['CloudSyncIcon', CloudSyncIcon],
  ['CdnIcon', CdnIcon],
  ['ServerUpgradeIcon', ServerUpgradeIcon],
];

function renderSvg(element: ReactElement): SVGSVGElement {
  const { container } = render(element);
  const svg = container.querySelector('svg');
  if (!svg) throw new Error('svg 要素が描画されていません');
  return svg;
}

/** svg とその子孫で指定属性を持つ要素の値を集める */
function collectAttribute(svg: SVGSVGElement, name: string): string[] {
  return [svg, ...svg.querySelectorAll(`[${name}]`)].flatMap((element) => {
    const value = element.getAttribute(name);
    return value === null ? [] : [value];
  });
}

/** 線の規格（線幅・丸み）とパレットを検査する */
function expectDesignRules(svg: SVGSVGElement) {
  expect(svg.getAttribute('stroke-linecap')).toBe('round');
  expect(svg.getAttribute('stroke-linejoin')).toBe('round');

  for (const width of collectAttribute(svg, 'stroke-width').map(Number)) {
    expect(width).toBeGreaterThanOrEqual(2.5);
    expect(width).toBeLessThanOrEqual(3);
  }

  const colors = [...collectAttribute(svg, 'fill'), ...collectAttribute(svg, 'stroke')].filter((value) => value !== 'none');
  for (const color of colors) {
    expect(PALETTE_COLORS.has(color), `パレット外の色：${color}`).toBe(true);
  }
}

describe.each(STATUS_ICONS)('%s', (_name, Icon) => {
  it.each(ICON_STATUSES)('状態 %s で統一ルールを守る', (status) => {
    const svg = renderSvg(<Icon status={status} />);
    expect(svg.getAttribute('viewBox')).toBe('0 0 120 120');
    expect(svg.getAttribute('data-status')).toBe(status);
    expectDesignRules(svg);
  });

  it('状態の目印を出し分ける（危険＝ギザギザ、防御＝盾、通常＝なし）', () => {
    expect(renderSvg(<Icon status="normal" />).querySelector('[data-badge]')).toBeNull();
    expect(renderSvg(<Icon status="danger" />).querySelector('[data-badge="danger"]')).not.toBeNull();
    expect(renderSvg(<Icon status="protected" />).querySelector('[data-badge="protected"]')).not.toBeNull();
  });

  it('3つの状態で描画が異なる', () => {
    const markups = ICON_STATUSES.map((status) => renderSvg(<Icon status={status} />).innerHTML);
    expect(new Set(markups).size).toBe(3);
  });

  it('status を省略すると normal になる', () => {
    expect(renderSvg(<Icon />).getAttribute('data-status')).toBe('normal');
  });

  it('既定では装飾扱い（読み上げ対象外・フォーカス不可）', () => {
    const svg = renderSvg(<Icon />);
    expect(svg.getAttribute('aria-hidden')).toBe('true');
    expect(svg.getAttribute('focusable')).toBe('false');
  });

  it('title を渡すと名前付きの画像になる', () => {
    render(<Icon title="テスト用の名前" />);
    expect(screen.getByRole('img', { name: 'テスト用の名前' })).toBeInTheDocument();
  });

  it('className を受け取る', () => {
    expect(renderSvg(<Icon className="h-16 w-16" />).getAttribute('class')).toBe('h-16 w-16');
  });
});

describe('ノードの表情', () => {
  it.each([
    ['AttackerIcon', AttackerIcon],
    ['EmployeePcIcon', EmployeePcIcon],
  ] as const)('%s は状態ごとに表情が変わる', (_name, Icon) => {
    for (const status of ICON_STATUSES) {
      expect(renderSvg(<Icon status={status} />).querySelector(`[data-face="${status}"]`)).not.toBeNull();
    }
  });

  it('社内サーバーは危険のとき金庫が開き、ランプが赤になる', () => {
    const danger = renderSvg(<VaultServerIcon status="danger" />);
    expect(danger.querySelector('[data-vault="open"]')).not.toBeNull();
    expect(danger.querySelector('[data-led="danger"]')).not.toBeNull();
    expect(renderSvg(<VaultServerIcon status="protected" />).querySelector('[data-vault="closed"]')).not.toBeNull();
  });

  it('偽サイトは、攻撃中は盗んだ伏せ字と写し取る破線を出し、阻止されると空の灰色の画面になる', () => {
    const danger = renderSvg(<FakeSiteIcon status="danger" />);
    expect(danger.querySelector('[data-site="danger"]')?.querySelectorAll('circle')).toHaveLength(3);
    expect(renderSvg(<FakeSiteIcon status="protected" />).querySelector('[data-site="protected"]')?.childElementCount).toBe(0);
    expect(renderSvg(<FakeSiteIcon status="normal" />).querySelector('[data-site="normal"]')?.childElementCount).toBe(0);
  });

  it('偽サイトには文字を描かない（実在のロゴ・アドレスを描かない：ADR-013 と同じ）', () => {
    for (const status of ICON_STATUSES) {
      expect(renderSvg(<FakeSiteIcon status={status} />).querySelector('text')).toBeNull();
    }
  });

  it('通行証は、写しの1枚を重ね、どの状態でもログイン済みのチェックを描く（緑を使わない）', () => {
    for (const status of ICON_STATUSES) {
      const svg = renderSvg(<StolenSessionAsset status={status} />);
      expect(svg.querySelector('[data-copy]')).not.toBeNull();
      const checkColor = svg.querySelector('[data-session-check]')?.getAttribute('stroke');
      expect([PALETTE.safe.fill, PALETTE.safe.line]).not.toContain(checkColor);
    }
  });

  it('確認コードは、文字を使わず丸6つで数字を表す', () => {
    const svg = renderSvg(<OneTimeCodeIcon />);
    expect(svg.querySelector('[data-code-digits]')?.querySelectorAll('circle')).toHaveLength(6);
    expect(svg.querySelector('text')).toBeNull();
  });

  it('会社のメールサーバーは、偽メールを通すと赤い封筒と送り出す破線を出し、ランプの色で状態を示す', () => {
    const danger = renderSvg(<MailServerIcon status="danger" />);
    expect(danger.querySelector('[data-mail="danger"] [data-mail-forward]')).not.toBeNull();
    expect(danger.querySelector('[data-led="danger"]')).not.toBeNull();
    for (const status of ['normal', 'protected'] as const) {
      const svg = renderSvg(<MailServerIcon status={status} />);
      expect(svg.querySelector(`[data-mail="${status}"]`)).not.toBeNull();
      expect(svg.querySelector('[data-mail-forward]')).toBeNull();
      expect(svg.querySelector(`[data-led="${status}"]`)).not.toBeNull();
    }
  });

  it('振込のお金は、お札と硬貨で描き、文字と緑を使わない（攻撃者へ渡るものを安全の色にしない）', () => {
    for (const status of ICON_STATUSES) {
      const svg = renderSvg(<PaymentAsset status={status} />);
      expect(svg.querySelector('[data-banknote]')).not.toBeNull();
      expect(svg.querySelector('[data-coin]')).not.toBeNull();
      expect(svg.querySelector('text')).toBeNull();
      // 目印（盾）以外に緑を使わない
      for (const element of svg.querySelectorAll('[fill], [stroke]')) {
        if (element.closest('[data-badge]')) continue;
        for (const name of ['fill', 'stroke']) {
          expect([PALETTE.safe.fill, PALETTE.safe.line, PALETTE.safe.pale]).not.toContain(element.getAttribute(name));
        }
      }
    }
  });

  it('偽の Wi-Fi は、ふだんはのぞく目を、攻撃中は読み取った伏せ字と写し取る破線を出し、阻止されると目を閉じる（ADR-018）', () => {
    const normal = renderSvg(<FakeWifiIcon status="normal" />);
    expect(normal.querySelector('[data-eye="open"]')).not.toBeNull();
    expect(normal.querySelector('[data-copied]')).toBeNull();
    const danger = renderSvg(<FakeWifiIcon status="danger" />);
    expect(danger.querySelector('[data-copied]')?.querySelectorAll('circle')).toHaveLength(3);
    expect(danger.querySelector('[data-copied] path')).toHaveAttribute('stroke-dasharray');
    const blocked = renderSvg(<FakeWifiIcon status="protected" />);
    expect(blocked.querySelector('[data-eye="closed"]')).not.toBeNull();
    expect(blocked.querySelector('[data-eye="open"], [data-copied]')).toBeNull();
    // 名前（SSID）などの文字は描かない
    for (const status of ICON_STATUSES) {
      expect(renderSvg(<FakeWifiIcon status={status} />).querySelector('text')).toBeNull();
    }
  });

  it('鍵マークの付いた Wi-Fi は、電波と錠前で描き、暗号化（通り道の筒）と形で見分けられる（ADR-018）', () => {
    const wifiKey = renderSvg(<WifiKeyIcon />);
    expect(wifiKey.querySelector('[data-waves]')).not.toBeNull();
    expect(wifiKey.querySelector('[data-wifi-lock]')).not.toBeNull();
    expect(wifiKey.querySelector('[data-tunnel]')).toBeNull();
    expect(renderSvg(<TlsEncryptionIcon />).querySelector('[data-waves]')).toBeNull();
    for (const status of ICON_STATUSES) {
      expect(renderSvg(<WifiKeyIcon status={status} />).querySelector('text')).toBeNull();
    }
  });

  it('通販サイトは、被害のとき検索欄に混ざった記号と命令のかけらを赤で出し、送り出す破線を出す（ADR-019）', () => {
    const normal = renderSvg(<WebServerIcon status="normal" />);
    expect(normal.querySelector('[data-site="normal"]')).not.toBeNull();
    expect(normal.querySelector('[data-injected]')).toBeNull();
    const danger = renderSvg(<WebServerIcon status="danger" />);
    expect(danger.querySelector('[data-injected]')).not.toBeNull();
    expect(danger.querySelector('[data-site-forward]')).toHaveAttribute('stroke-dasharray');
    expect(danger.querySelector('[data-led="danger"]')).not.toBeNull();
    const kept = renderSvg(<WebServerIcon status="protected" />);
    expect(kept.querySelector('[data-injected]')).toBeNull();
    expect(kept.querySelector('[data-led="protected"]')).not.toBeNull();
  });

  it('命令を混ぜた入力は、ふつうの文字の後ろに記号と命令のかけらを描き、止められると灰色になる（ADR-019）', () => {
    const normal = renderSvg(<InjectedInputAsset status="normal" />);
    expect(normal.querySelector('[data-command="normal"]')?.querySelectorAll('path')).toHaveLength(2);
    expect(renderSvg(<InjectedInputAsset status="danger" />).querySelector('[data-command="danger"]')).not.toBeNull();
    const blocked = renderSvg(<InjectedInputAsset status="protected" />).querySelector('[data-command="protected"] path');
    expect(blocked).toHaveAttribute('stroke', PALETTE.neutral.dark);
  });

  it('命令と入力を分ける・ファイアウォールは、暗号化・送信元の認証と形で見分けられる（ADR-019）', () => {
    const placeholder = renderSvg(<PlaceholderIcon />);
    expect(placeholder.querySelector('[data-template] [stroke-dasharray]')).not.toBeNull();
    expect(placeholder.querySelector('[data-value-box]')).not.toBeNull();
    expect(placeholder.querySelector('[data-tunnel], [data-seal]')).toBeNull();
    expect(renderSvg(<FirewallIcon />).querySelector('[data-wall]')).not.toBeNull();
    expect(renderSvg(<TlsEncryptionIcon />).querySelector('[data-template], [data-wall]')).toBeNull();
  });

  it('SQLインジェクションの絵には文字を描かない（本物の攻撃の文字列を見せない：ADR-019）', () => {
    for (const Icon of [WebServerIcon, InjectedInputAsset, PlaceholderIcon, FirewallIcon]) {
      for (const status of ICON_STATUSES) expect(renderSvg(<Icon status={status} />).querySelector('text')).toBeNull();
    }
  });

  it('VPN機器は、ふだんは扉が閉じ、被害のときは扉が開いて赤い破線が中へ入り込む（ADR-020）', () => {
    expect(renderSvg(<VpnGatewayIcon status="normal" />).querySelector('[data-door="closed"]')).not.toBeNull();
    const danger = renderSvg(<VpnGatewayIcon status="danger" />);
    expect(danger.querySelector('[data-door="open"]')).not.toBeNull();
    expect(danger.querySelector('[data-intrusion]')).toHaveAttribute('stroke-dasharray');
    expect(danger.querySelector('[data-led="danger"]')).not.toBeNull();
    expect(renderSvg(<VpnGatewayIcon status="protected" />).querySelector('[data-door="closed"]')).not.toBeNull();
  });

  it('ファイルサーバーとバックアップは、被害のときだけファイルが暗号化された姿（赤い錠前）になる（ADR-020）', () => {
    for (const Icon of [FileServerIcon, BackupStorageIcon]) {
      expect(renderSvg(<Icon status="normal" />).querySelector('[data-file="encrypted"]')).toBeNull();
      expect(renderSvg(<Icon status="protected" />).querySelector('[data-file="encrypted"]')).toBeNull();
      const danger = renderSvg(<Icon status="danger" />);
      expect(danger.querySelector('[data-file="readable"]')).toBeNull();
      expect(danger.querySelector('[data-file="encrypted"] rect[fill="' + PALETTE.danger.fill + '"]')).not.toBeNull();
    }
  });

  it('バックアップのノードと、毎日のバックアップには線を描かず、切り離したバックアップだけが抜いたプラグを描く（ADR-020）', () => {
    // 選ぶ前に見える絵で「つながっているか」を匂わせない。線の有無で違いを見せるのは、正解のパーツの絵だけ
    expect(renderSvg(<OfflineBackupIcon />).querySelector('[data-unplugged]')).not.toBeNull();
    for (const Icon of [BackupStorageIcon, DailyBackupIcon, CloudSyncIcon]) {
      expect(renderSvg(<Icon />).querySelector('[data-unplugged]')).toBeNull();
    }
    expect(renderSvg(<DailyBackupIcon />).querySelector('[data-calendar]')).not.toBeNull();
    const sync = renderSvg(<CloudSyncIcon />);
    expect(sync.querySelector('[data-cloud]')).not.toBeNull();
    expect(sync.querySelector('[data-sync-arrows]')?.querySelectorAll('path')).toHaveLength(4);
  });

  it('ランサムウェアは錠前を、脅迫文は硬貨を、元に戻すファイルは緑の矢印を描き、止められると灰色になる（ADR-020）', () => {
    expect(renderSvg(<RansomwareAsset />).querySelector('[data-ransom-lock="normal"] rect')).toHaveAttribute(
      'fill',
      PALETTE.warning.fill,
    );
    expect(renderSvg(<RansomwareAsset status="protected" />).querySelector('[data-ransom-lock] rect')).toHaveAttribute(
      'fill',
      PALETTE.neutral.fill,
    );
    expect(renderSvg(<RansomNoteAsset />).querySelector(`[data-note] circle[fill="${PALETTE.gold}"]`)).not.toBeNull();
    expect(renderSvg(<RestoredDataAsset />).querySelector('[data-restore-arrow="normal"]')).toHaveAttribute(
      'stroke',
      PALETTE.safe.line,
    );
  });

  it('ランサムウェアの絵には文字を描かない（脅迫文の文面・実在の製品やサービスの画面を見せない：ADR-020）', () => {
    for (const Icon of [
      VpnGatewayIcon,
      FileServerIcon,
      BackupStorageIcon,
      RansomwareAsset,
      RansomNoteAsset,
      RestoredDataAsset,
      OfflineBackupIcon,
      DailyBackupIcon,
      CloudSyncIcon,
    ]) {
      for (const status of ICON_STATUSES) expect(renderSvg(<Icon status={status} />).querySelector('text')).toBeNull();
    }
  });

  it('乗っ取られた機器は、3台を操る糸を、ふだんは赤い破線・攻撃中は赤い実線・阻止されると灰色で描く（ADR-022）', () => {
    const strings = (status: 'normal' | 'danger' | 'protected') =>
      renderSvg(<BotnetIcon status={status} />).querySelector(`[data-control-strings="${status}"]`);
    expect(strings('normal')).toHaveAttribute('stroke', PALETTE.danger.line);
    expect(strings('normal')).toHaveAttribute('stroke-dasharray');
    expect(strings('normal')?.querySelectorAll('path')).toHaveLength(3);
    expect(strings('danger')).toHaveAttribute('stroke', PALETTE.danger.line);
    expect(strings('danger')).not.toHaveAttribute('stroke-dasharray');
    expect(strings('protected')).toHaveAttribute('stroke', PALETTE.neutral.dark);
    expect(renderSvg(<BotnetIcon status="danger" />).querySelector('[data-device-signal]')).toHaveAttribute(
      'fill',
      PALETTE.danger.fill,
    );
  });

  it('DDoS の Web サイトは、被害のときだけ窓の中身が砂時計になり、ランプの色で状態を示す（ADR-022）', () => {
    expect(renderSvg(<WebServiceIcon status="normal" />).querySelector('[data-site-page="shown"]')).not.toBeNull();
    expect(renderSvg(<WebServiceIcon status="protected" />).querySelector('[data-site-page="shown"]')).not.toBeNull();
    const danger = renderSvg(<WebServiceIcon status="danger" />);
    expect(danger.querySelector('[data-site-page="waiting"]')).not.toBeNull();
    expect(danger.querySelector('[data-site-page="shown"]')).toBeNull();
    expect(danger.querySelector('[data-led="danger"]')).not.toBeNull();
    // SQLインジェクションの通販サイト（検索欄に命令が混ざる姿）とは別の絵にする
    expect(danger.querySelector('[data-injected]')).toBeNull();
  });

  it('CDN は地球とまわりの3つのサーバー、サーバーの増強は上向きの矢印で描き、ファイアウォールと形で見分けられる（ADR-022）', () => {
    const cdn = renderSvg(<CdnIcon />);
    expect(cdn.querySelector('[data-globe]')).not.toBeNull();
    expect(cdn.querySelectorAll('[data-edge-servers] rect')).toHaveLength(3);
    expect(renderSvg(<ServerUpgradeIcon />).querySelector('[data-upgrade-arrow]')).not.toBeNull();
    for (const Icon of [CdnIcon, ServerUpgradeIcon]) expect(renderSvg(<Icon />).querySelector('[data-wall]')).toBeNull();
    expect(renderSvg(<FirewallIcon />).querySelector('[data-globe], [data-upgrade-arrow]')).toBeNull();
  });

  it('指令は注意の色の照準を描き、アクセスはふだん危険の色を使わない（お客さんのアクセスと同じ絵のため：ADR-022）', () => {
    expect(renderSvg(<AttackOrderAsset />).querySelector('[data-order-target="normal"]')).toHaveAttribute(
      'stroke',
      PALETTE.warning.line,
    );
    expect(renderSvg(<AttackOrderAsset status="protected" />).querySelector('[data-order-target]')).toHaveAttribute(
      'stroke',
      PALETTE.neutral.dark,
    );
    const request = renderSvg(<AccessRequestAsset />);
    expect(request.querySelector('[data-pointer]')).not.toBeNull();
    const dangerColors = new Set<string>([PALETTE.danger.fill, PALETTE.danger.line, PALETTE.danger.pale]);
    const colors = [...request.querySelectorAll('[fill], [stroke]')].flatMap((element) => [
      element.getAttribute('fill'),
      element.getAttribute('stroke'),
    ]);
    expect(colors.filter((color) => color !== null && dangerColors.has(color))).toEqual([]);
  });

  it('DDoS 攻撃の絵には文字を描かない（実在の製品・サービスの画面やロゴを見せない：ADR-022）', () => {
    for (const Icon of [BotnetIcon, WebServiceIcon, CdnIcon, ServerUpgradeIcon, AttackOrderAsset, AccessRequestAsset]) {
      for (const status of ICON_STATUSES) expect(renderSvg(<Icon status={status} />).querySelector('text')).toBeNull();
    }
  });

  it('送信元の認証・ウイルス検査・暗号化は、文字を使わず形で描く（証明の印・虫眼鏡の中の虫・通り道）', () => {
    expect(renderSvg(<SenderAuthIcon />).querySelector('[data-seal]')).not.toBeNull();
    expect(renderSvg(<VirusScanIcon />).querySelector('[data-virus]')).not.toBeNull();
    expect(renderSvg(<TlsEncryptionIcon />).querySelector('[data-tunnel]')).not.toBeNull();
    for (const Icon of [MailServerIcon, SenderAuthIcon, VirusScanIcon, TlsEncryptionIcon]) {
      for (const status of ICON_STATUSES) expect(renderSvg(<Icon status={status} />).querySelector('text')).toBeNull();
    }
  });

  it('防御パーツは突破されるとひびが入り、作動中は光る', () => {
    for (const Icon of [
      MfaShieldIcon,
      PasswordRefreshIcon,
      PasskeyIcon,
      OneTimeCodeIcon,
      SenderAuthIcon,
      VirusScanIcon,
      TlsEncryptionIcon,
      WifiKeyIcon,
      FirewallIcon,
      PlaceholderIcon,
      OfflineBackupIcon,
      DailyBackupIcon,
      CloudSyncIcon,
      CdnIcon,
      ServerUpgradeIcon,
    ]) {
      expect(renderSvg(<Icon status="danger" />).querySelector('[data-crack]')).not.toBeNull();
      expect(renderSvg(<Icon status="protected" />).querySelector('[data-glow]')).not.toBeNull();
      expect(renderSvg(<Icon status="normal" />).querySelector('[data-crack], [data-glow]')).toBeNull();
    }
  });
});

describe('FakeLoginScreen（偽のログイン画面に入力するしぐさ）', () => {
  const TAILS: readonly GestureTail[] = ['top', 'bottom', 'left', 'right'];

  it.each(TAILS)('しっぽ %s で統一ルールを守る', (tail) => {
    const svg = renderSvg(<FakeLoginScreen tail={tail} />);
    expect(svg.getAttribute('viewBox')).toBe('0 0 120 120');
    expectDesignRules(svg);
    expect(svg.querySelector(`[data-tail="${tail}"]`)).not.toBeNull();
  });

  it('しっぽの向きごとに形が異なり、省略すると下（ノードの上に出す形）になる', () => {
    const markups = TAILS.map((tail) => renderSvg(<FakeLoginScreen tail={tail} />).innerHTML);
    expect(new Set(markups).size).toBe(TAILS.length);
    expect(renderSvg(<FakeLoginScreen />).querySelector('[data-tail="bottom"]')).not.toBeNull();
  });

  it('伏せ字（●）3つと、ID・カーソルを描く', () => {
    const svg = renderSvg(<FakeLoginScreen />);
    expect(svg.querySelectorAll('[data-password-dot]')).toHaveLength(3);
    expect(svg.querySelector('[data-typed="id"]')).not.toBeNull();
    expect(svg.querySelector('[data-typed="cursor"]')).not.toBeNull();
  });

  it('時間を渡すと入力のしぐさを動かし、渡さない（動きを減らす設定）と入力し終えた姿を動かさずに出す', () => {
    expect(renderSvg(<FakeLoginScreen playDurationS={0.6} />).querySelector('[data-typing="animate"]')).not.toBeNull();
    const still = renderSvg(<FakeLoginScreen playDurationS={null} />);
    expect(still.querySelector('[data-typing="static"]')).not.toBeNull();
    for (const part of still.querySelectorAll('[data-typed]')) {
      expect(part.getAttribute('style') ?? '').not.toContain('opacity');
    }
    // 時間が 0 のときも動かさない（待つ時間が取れない速さでも、入力し終えた姿は見える）
    expect(renderSvg(<FakeLoginScreen playDurationS={0} />).querySelector('[data-typing="static"]')).not.toBeNull();
  });

  it('既定では装飾扱い（何が起きたかは解説文で伝える）で、title を渡すと名前付きの画像になる', () => {
    expect(renderSvg(<FakeLoginScreen />).getAttribute('aria-hidden')).toBe('true');
    render(<FakeLoginScreen title="偽のログイン画面" />);
    expect(screen.getByRole('img', { name: '偽のログイン画面' })).toBeInTheDocument();
  });
});

describe('ClearedMarkIcon（クリア済みの目印）', () => {
  it('viewBox 0 0 40 40 で統一ルールを守る', () => {
    const svg = renderSvg(<ClearedMarkIcon />);
    expect(svg.getAttribute('viewBox')).toBe('0 0 40 40');
    expectDesignRules(svg);
  });

  it('既定では装飾扱い（意味は隣の文字で伝える）', () => {
    expect(renderSvg(<ClearedMarkIcon />).getAttribute('aria-hidden')).toBe('true');
  });
});

describe('SefloLogo', () => {
  it('viewBox 0 0 40 40 で統一ルールを守る', () => {
    const svg = renderSvg(<SefloLogo />);
    expect(svg.getAttribute('viewBox')).toBe('0 0 40 40');
    expectDesignRules(svg);
  });

  it('public/favicon.svg はロゴと同じ図形を使う', () => {
    for (const path of [LOGO_SHIELD_PATH, LOGO_FLOW_MAIN_PATH, LOGO_FLOW_SUB_PATH]) {
      expect(faviconSvg).toContain(`d="${path}"`);
    }
  });
});

describe('名前 → SVG の対応表', () => {
  it.each([
    ['nodes[].type', NODE_TYPES, NODE_ICONS],
    ['defenseOptions[].icon', DEFENSE_ICONS, DEFENSE_ICON_COMPONENTS],
    ['steps[].asset', ASSET_TYPES, ASSET_ICONS],
  ] as const)('%s のすべての値に SVG がある（余分な値もない）', (_field, values, registry) => {
    expect(Object.keys(registry).sort()).toEqual([...values].sort());
    for (const value of values) {
      const Icon = (registry as Record<string, ComponentType<StatusIconProps>>)[value];
      expect(Icon).toBeDefined();
      if (Icon) expect(renderSvg(<Icon />)).toBeInstanceOf(SVGSVGElement);
    }
  });

  it('steps[].gesture のすべての値に、しぐさの吹き出しがある（余分な値もない）', () => {
    expect(Object.keys(GESTURE_VISUALS).sort()).toEqual([...GESTURE_TYPES].sort());
    for (const gesture of GESTURE_TYPES) {
      const Visual = GESTURE_VISUALS[gesture];
      expectDesignRules(renderSvg(<Visual />));
    }
  });
});
