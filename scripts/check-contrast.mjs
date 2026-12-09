/**
 * WCAG Contrast Report (report only — always exits 0).
 *
 * Parses `src/styles/tokens.css` (zero dependencies), resolves CSS `var(...)`
 * aliases and `rgba(...)` transparency over dark surfaces, and prints WCAG
 * contrast ratios for the comic-night palette.
 */

import fs from 'node:fs';

const TOKENS_PATH = new URL('../src/styles/tokens.css', import.meta.url);

function stripCssComments(css) {
  return css.replace(/\/\*[\s\S]*?\*\//g, '');
}

function parseColorTokens(css) {
  const clean = stripCssComments(css);
  const raw = {};
  const declRegex = /--(color-[a-z0-9-]+)\s*:\s*([^;]+);/g;
  let match;
  while ((match = declRegex.exec(clean)) !== null) {
    raw[match[1]] = match[2].trim();
  }

  // Resolve simple `var(--color-...)` aliases up to 4 levels deep
  const resolved = {};
  for (const [key, value] of Object.entries(raw)) {
    let current = value;
    for (let depth = 0; depth < 4; depth += 1) {
      const varMatch = current.match(/^var\(--([a-z0-9-]+)\)$/);
      if (!varMatch || !raw[varMatch[1]]) break;
      current = raw[varMatch[1]];
    }
    resolved[key] = current;
  }

  return resolved;
}

function parseRgbColor(value) {
  const hexMatch = value.match(/^#([0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/);
  if (hexMatch) {
    const raw = hexMatch[1];
    const full =
      raw.length === 3
        ? raw
            .split('')
            .map((c) => c + c)
            .join('')
        : raw;
    return {
      r: parseInt(full.slice(0, 2), 16),
      g: parseInt(full.slice(2, 4), 16),
      b: parseInt(full.slice(4, 6), 16),
      a: 1,
    };
  }

  const rgbaMatch = value.match(
    /^rgba?\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)(?:\s*,\s*([0-9.]+))?\s*\)$/,
  );
  if (rgbaMatch) {
    return {
      r: Number(rgbaMatch[1]),
      g: Number(rgbaMatch[2]),
      b: Number(rgbaMatch[3]),
      a: rgbaMatch[4] === undefined ? 1 : Number(rgbaMatch[4]),
    };
  }

  return null;
}

function compositeOver(fg, bg) {
  if (fg.a >= 1) return fg;
  const alpha = fg.a;
  return {
    r: alpha * fg.r + (1 - alpha) * bg.r,
    g: alpha * fg.g + (1 - alpha) * bg.g,
    b: alpha * fg.b + (1 - alpha) * bg.b,
    a: 1,
  };
}

function relativeLuminance(rgb) {
  const toLinear = (channel) => {
    const c = channel / 255;
    return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  };
  return 0.2126 * toLinear(rgb.r) + 0.7152 * toLinear(rgb.g) + 0.0722 * toLinear(rgb.b);
}

function contrastRatio(fgRaw, bgRaw) {
  const bg = parseRgbColor(bgRaw);
  const fg = compositeOver(parseRgbColor(fgRaw), bg);
  const lumA = relativeLuminance(fg);
  const lumB = relativeLuminance(bg);
  return (Math.max(lumA, lumB) + 0.05) / (Math.min(lumA, lumB) + 0.05);
}

function formatColorLabel(key, val) {
  const compact = val.startsWith('#') ? val.toUpperCase() : val.replace(/\s+/g, '');
  return `--${key} (${compact})`;
}

function pad(str, len) {
  return String(str).padEnd(len, ' ');
}

const cssContent = fs.readFileSync(TOKENS_PATH, 'utf8');
const tokens = parseColorTokens(cssContent);

const pairs = [];
const primaryBackgrounds = ['color-night', 'color-skyline-far', 'color-skyline-near'];
const primaryForegrounds = ['color-text', 'color-text-muted', 'color-red', 'color-blue'];

for (const bgKey of primaryBackgrounds) {
  for (const fgKey of primaryForegrounds) {
    pairs.push([fgKey, bgKey]);
  }
}

pairs.push(['color-burst', 'color-night']);
pairs.push(['color-burst', 'color-ink']);

for (const [fgKey, bgKey] of pairs) {
  if (!tokens[fgKey] || !tokens[bgKey]) {
    console.error(`Warning: Missing --${fgKey} or --${bgKey} in src/styles/tokens.css`);
    process.exit(0);
  }
}

console.log('\nWCAG Contrast Report (parsed from src/styles/tokens.css)');
console.log('Thresholds: Normal text >= 4.5:1 | Large text & UI graphics >= 3.0:1\n');

const header = [
  pad('Foreground', 44),
  pad('Background', 32),
  pad('Ratio', 9),
  pad('Normal (4.5:1)', 16),
  pad('Large/UI (3.0:1)', 16),
].join(' | ');

console.log(header);
console.log('-'.repeat(header.length));

for (const [fgKey, bgKey] of pairs) {
  const fgVal = tokens[fgKey];
  const bgVal = tokens[bgKey];
  const ratio = contrastRatio(fgVal, bgVal);
  const normalPass = ratio >= 4.5 ? 'PASS' : 'FAIL';
  const largePass = ratio >= 3.0 ? 'PASS' : 'FAIL';

  const row = [
    pad(formatColorLabel(fgKey, fgVal), 44),
    pad(formatColorLabel(bgKey, bgVal), 32),
    pad(`${ratio.toFixed(2)}:1`, 9),
    pad(normalPass, 16),
    pad(largePass, 16),
  ].join(' | ');

  console.log(row);
}

console.log('\nReport only — exited with status 0.\n');
process.exit(0);
