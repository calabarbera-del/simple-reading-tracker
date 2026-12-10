import { describe, expect, it } from 'vitest';
import { readFileSync } from 'fs';
import { resolve } from 'path';

// Checks the colour pairs in styles.css against the plan's targets:
// 7:1 for all text, 4.5:1 for borders and focus rings.
const css = readFileSync(resolve(__dirname, '../../styles.css'), 'utf8');

function block(selector: string): Record<string, string> {
  const start = css.indexOf(selector + ' {');
  const body = css.slice(start, css.indexOf('}', start));
  const out: Record<string, string> = {};
  for (const m of body.matchAll(/--([\w-]+):\s*(#[0-9A-Fa-f]{6})/g)) out[m[1]] = m[2];
  return out;
}

function lum(hex: string): number {
  const c = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
  return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
}
export function ratio(a: string, b: string): number {
  const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p);
  return (x + 0.05) / (y + 0.05);
}

const paper = block(':root');
const themes = {
  paper,
  night: { ...paper, ...block(":root[data-theme='night']") },
  contrast: { ...paper, ...block(":root[data-theme='contrast']") },
};

describe.each(Object.entries(themes))('%s theme', (_name, t) => {
  it('text meets 7:1', () => {
    for (const bg of [t.bg, t.surface, t.soft]) {
      expect(ratio(t.ink, bg)).toBeGreaterThanOrEqual(7);
      expect(ratio(t['ink-2'], bg)).toBeGreaterThanOrEqual(7);
      expect(ratio(t.primary, bg)).toBeGreaterThanOrEqual(7); // links
    }
    expect(ratio(t['on-primary'], t.primary)).toBeGreaterThanOrEqual(7);
    expect(ratio(t.bg, t.ink)).toBeGreaterThanOrEqual(7); // toast
  });
  it('borders and focus rings meet 4.5:1', () => {
    expect(ratio(t.line, t.bg)).toBeGreaterThanOrEqual(4.5);
    expect(ratio(t.line, t.surface)).toBeGreaterThanOrEqual(4.5);
    expect(ratio(t.focus, t.bg)).toBeGreaterThanOrEqual(4.5);
  });
});

it('paper danger and success buttons meet 7:1 with white text', () => {
  expect(ratio('#FFFFFF', paper.danger)).toBeGreaterThanOrEqual(7);
  expect(ratio('#FFFFFF', paper.success)).toBeGreaterThanOrEqual(7);
  expect(ratio(paper.success, paper.surface)).toBeGreaterThanOrEqual(7);
  expect(ratio(paper.danger, paper.surface)).toBeGreaterThanOrEqual(7);
});

it('sky blue highlights keep text readable', () => {
  expect(ratio(paper.ink, paper['sky-2'])).toBeGreaterThanOrEqual(7);
  expect(ratio(paper.primary, paper['sky-2'])).toBeGreaterThanOrEqual(7);
  expect(ratio(paper.primary, paper.track)).toBeGreaterThanOrEqual(4.5); // progress fill vs track
});
