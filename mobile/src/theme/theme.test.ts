// Theme tokens: parity between light and dark, measured contrast, and a no-hardcoded-colours audit.
import assert from 'node:assert/strict';
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';
import { test } from 'node:test';

import { jobStatusColors, palette, stockStatusColors, type Colors } from './tokens.ts';

function lum(hex: string): number {
  const h = hex.replace('#', '');
  const c = [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16) / 255).map((x) => (x <= 0.03928 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4));
  return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
}
function contrast(a: string, b: string): number {
  const [x, y] = [lum(a), lum(b)].sort((m, n) => n - m);
  return (x + 0.05) / (y + 0.05);
}

const schemes = Object.entries(palette) as ['light' | 'dark', Colors][];

test('light and dark define exactly the same semantic tokens', () => {
  assert.deepEqual(Object.keys(palette.light).sort(), Object.keys(palette.dark).sort());
  for (const [, c] of schemes) for (const [k, v] of Object.entries(c)) assert.match(v, /^(#[0-9A-F]{6}|rgba\(.+\))$/i, k);
});

test('job and inventory status maps resolve for both themes', () => {
  for (const [, c] of schemes) {
    assert.deepEqual(Object.keys(jobStatusColors(c)).sort(), ['cancelled', 'delivered', 'draft', 'in_progress', 'open', 'ready']);
    assert.deepEqual(Object.keys(stockStatusColors(c)).sort(), ['low', 'ok', 'out']);
  }
});

for (const [name, c] of schemes) {
  test(`${name}: body text is readable (>= 4.5:1) on every surface`, () => {
    const surfaces = ['bgApp', 'bgSurface', 'bgSurfaceSecondary', 'bgElevated', 'inputBg', 'navBg', 'dockBg'] as const;
    for (const s of surfaces)
      for (const t of ['textPrimary', 'textSecondary', 'textMuted', 'primary'] as const)
        assert.ok(contrast(c[t], c[s]) >= 4.5, `${t} on ${s} = ${contrast(c[t], c[s]).toFixed(2)}`);
  });

  test(`${name}: buttons, tag, semantic and status colours meet contrast`, () => {
    const pairs: [string, string, string, number][] = [
      ['buttonPrimaryText', c.buttonPrimaryText, c.buttonPrimaryBg, 4.5],
      ['textOnPrimary', c.textOnPrimary, c.primary, 4.5],
      ['tagText', c.tagText, c.bgTag, 4.5],
      ['tagTextSecondary', c.tagTextSecondary, c.bgTag, 4.5],
      ['accentSecondary', c.accentSecondary, c.bgSurface, 4.5],
      ['successFg/bg', c.successFg, c.successBg, 4.5],
      ['warningFg/bg', c.warningFg, c.warningBg, 4.5],
      ['dangerFg/bg', c.dangerFg, c.dangerBg, 4.5],
      ['infoFg/bg', c.infoFg, c.infoBg, 4.5],
      ['warningFg/surface', c.warningFg, c.bgSurface, 4.5],
      ['dangerFg/surface', c.dangerFg, c.bgSurface, 4.5],
      ['dangerSolid/white text', c.dangerSolid, c.textOnPrimary === '#FFFFFF' ? '#FFFFFF' : c.bgApp, 3],
      ['inputBorder/inputBg (UI 3:1)', c.inputBorder, c.inputBg, 3],
      ['inputBorderFocus/inputBg', c.inputBorderFocus, c.inputBg, 3],
      ['placeholder/inputBg', c.placeholder, c.inputBg, 3],
      ['disabledFg/disabledBg', c.disabledFg, c.disabledBg, 3],
      ['plateWarning/surface', c.plateWarning, c.bgSurface, 3],
      ['totalRule/surface', c.totalRule, c.bgSurface, 3],
    ];
    for (const [label, fg, bg, min] of pairs) assert.ok(contrast(fg, bg) >= min, `${label} = ${contrast(fg, bg).toFixed(2)} < ${min}`);
    for (const [k, l] of Object.entries(jobStatusColors(c))) {
      const bg = l.bg === 'transparent' ? c.bgSurface : l.bg;
      assert.ok(contrast(l.fg, bg) >= 4.5, `job status ${k}: ${contrast(l.fg, bg).toFixed(2)}`);
    }
    for (const [k, l] of Object.entries(stockStatusColors(c))) assert.ok(contrast(l.fg, l.bg) >= 4.5, `stock ${k}: ${contrast(l.fg, l.bg).toFixed(2)}`);
  });

  test(`${name}: dashboard, dock and navigation are distinguishable`, () => {
    assert.notEqual(c.dockBg, c.bgApp);
    assert.notEqual(c.navBg, c.dockBg);
    assert.ok(contrast(c.dockBorder, c.dockBg) > 1.1 && contrast(c.navBorder, c.navBg) > 1.1);
  });
}

test('dark theme avoids pure black surfaces', () => {
  for (const k of ['bgApp', 'bgSurface', 'bgSurfaceSecondary', 'bgElevated', 'navBg', 'dockBg'] as const) assert.notEqual(palette.dark[k].toUpperCase(), '#000000');
});

function sourceFiles(dir: string): string[] {
  return readdirSync(dir).flatMap((f) => {
    const p = join(dir, f);
    if (statSync(p).isDirectory()) return sourceFiles(p);
    return /\.(tsx?|jsx?)$/.test(f) && !/\.test\.ts$/.test(f) ? [p] : [];
  });
}

test('no hardcoded colours outside src/theme (components must use semantic tokens)', () => {
  const root = join(import.meta.dirname, '..');
  const offenders: string[] = [];
  for (const file of sourceFiles(root)) {
    const rel = relative(root, file).replaceAll('\\', '/');
    if (rel.startsWith('theme/')) continue;
    readFileSync(file, 'utf8')
      .split('\n')
      .forEach((line, i) => {
        if (/#[0-9a-fA-F]{3,8}\b|rgba?\(|\bpalette\.(light|dark)\b/.test(line)) offenders.push(`${rel}:${i + 1}: ${line.trim().slice(0, 80)}`);
      });
  }
  assert.deepEqual(offenders, []);
});
