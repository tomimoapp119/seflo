import { describe, expect, it } from 'vitest';
import headersFile from '../../public/_headers?raw';
import indexHtml from '../../index.html?raw';

/**
 * レスポンスヘッダー（public/_headers）と、それを守れる HTML かのテスト（ADR-014）
 *
 * 観点: Cloudflare Pages の書式と上限 / CSP が緩んでいないこと / ほかのヘッダーの値 /
 *       index.html に CSP の下で動かなくなる書き方（インラインの script・style・イベント属性）が無いこと
 *
 * 設計意図:
 * - ヘッダーは開発サーバーでは効かないため、緩めたり書式を崩したりしても手元では気づけない。CI で気づけるようにする
 * - 上限は Cloudflare の公式文書（Pages の Headers：規則 100 件・1 行 2,000 文字）による
 */

interface HeaderRule {
  readonly pattern: string;
  readonly headers: ReadonlyMap<string, string>;
}

/** Cloudflare Pages の _headers の書式（行頭が URL のパターン、字下げした行が「名前: 値」）を読む */
function parseHeadersFile(text: string): HeaderRule[] {
  const rules: { pattern: string; headers: Map<string, string> }[] = [];
  for (const line of text.split('\n')) {
    if (line.trim() === '' || line.startsWith('#')) continue;
    if (!/^\s/.test(line)) {
      rules.push({ pattern: line.trim(), headers: new Map() });
      continue;
    }
    const current = rules.at(-1);
    const separator = line.indexOf(':');
    if (!current || separator === -1) throw new Error(`読めない行です：${line}`);
    const name = line.slice(0, separator).trim().toLowerCase();
    if (current.headers.has(name)) throw new Error(`同じヘッダーが二度あります：${name}`);
    current.headers.set(name, line.slice(separator + 1).trim());
  }
  return rules;
}

/** CSP を「指示 → 値の一覧」に分ける */
function parseCsp(value: string): Map<string, string[]> {
  const directives = new Map<string, string[]>();
  for (const part of value.split(';')) {
    const [name, ...sources] = part.trim().split(/\s+/);
    if (!name) continue;
    if (directives.has(name)) throw new Error(`同じ指示が二度あります：${name}`);
    directives.set(name, sources);
  }
  return directives;
}

const rules = parseHeadersFile(headersFile);
const allPages = rules.find((rule) => rule.pattern === '/*');
const csp = parseCsp(allPages?.headers.get('content-security-policy') ?? '');

describe('_headers の書式（Cloudflare Pages）', () => {
  it('すべてのページ（/*）に付ける規則がある', () => {
    expect(allPages).toBeDefined();
  });

  it('Cloudflare の上限（規則 100 件・1 行 2,000 文字）を守る', () => {
    expect(rules.length).toBeLessThanOrEqual(100);
    for (const line of headersFile.split('\n')) {
      expect(line.length).toBeLessThanOrEqual(2000);
    }
  });
});

describe('Content-Security-Policy（読み込みを同じ置き場所だけに絞る）', () => {
  it('指定の無い種類は何も読み込ませない（default-src none）', () => {
    expect(csp.get('default-src')).toEqual(["'none'"]);
  });

  it.each(['script-src', 'style-src', 'img-src', 'connect-src'])('%s は同じ置き場所（self）だけを許す', (directive) => {
    expect(csp.get(directive)).toEqual(["'self'"]);
  });

  it.each(['frame-ancestors', 'base-uri', 'form-action'])('%s は none（枠への埋め込み・基準 URL の書き換え・フォームの送信を禁止）', (directive) => {
    expect(csp.get(directive)).toEqual(["'none'"]);
  });

  it('守りを弱める値（インライン・eval・どこでも・data: など）や、よその置き場所を許さない', () => {
    const allowed = new Set(["'self'", "'none'"]);
    for (const [directive, sources] of csp) {
      for (const source of sources) {
        expect(allowed.has(source), `${directive} に ${source} があります`).toBe(true);
      }
    }
  });

  it('指示はここに並べたものだけ（足すときはこのテストと ADR-014 を見直す）', () => {
    expect([...csp.keys()].sort()).toEqual(
      ['base-uri', 'connect-src', 'default-src', 'form-action', 'frame-ancestors', 'img-src', 'script-src', 'style-src'].sort(),
    );
  });
});

describe('ほかのセキュリティヘッダー', () => {
  it.each([
    ['x-frame-options', 'DENY'],
    ['x-content-type-options', 'nosniff'],
    ['referrer-policy', 'no-referrer'],
    ['permissions-policy', 'camera=(), microphone=(), geolocation=(), payment=(), usb=()'],
  ])('%s は %s', (name, value) => {
    expect(allPages?.headers.get(name)).toBe(value);
  });

  it('NEL（読み込みの失敗を Cloudflare へ報告させる頼み）を max_age 0 で取り消す', () => {
    expect(JSON.parse(allPages?.headers.get('nel') ?? 'null')).toEqual({ max_age: 0 });
  });
});

describe('index.html が CSP の下で動く書き方になっている', () => {
  it('インラインの script が無い（すべて src で読み込む）', () => {
    const scripts = [...indexHtml.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/gi)];
    expect(scripts.length).toBeGreaterThan(0);
    for (const [, attributes, body] of scripts) {
      expect(attributes).toMatch(/\bsrc=/);
      expect(body?.trim()).toBe('');
    }
  });

  it('インラインの style・style 属性・イベント属性（onclick など）が無い', () => {
    expect(indexHtml).not.toMatch(/<style\b/i);
    expect(indexHtml).not.toMatch(/\sstyle=/i);
    expect(indexHtml).not.toMatch(/\son[a-z]+=/i);
  });
});
