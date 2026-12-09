/**
 * Design Token Parity Check
 *
 * Compares hex color values defined in `src/styles/tokens.css` against `colors`
 * and `colorsNum` in `src/config/theme.js`. Exits non-zero if any token is
 * missing or differs. Zero external dependencies.
 */

import fs from 'node:fs';

const TOKENS_PATH = new URL('../src/styles/tokens.css', import.meta.url);
const THEME_PATH = new URL('../src/config/theme.js', import.meta.url);

function stripComments(source) {
  return source
    .replace(/\/\*[\s\S]*?\*\//g, '')
    .replace(/(^|\s)\/\/.*$/gm, '');
}

function normalizeHex(hex) {
  const clean = hex.trim().toUpperCase();
  if (/^#[0-9A-F]{3}$/.test(clean)) {
    const [, r, g, b] = clean;
    return `#${r}${r}${g}${g}${b}${b}`;
  }
  return clean;
}

function kebabToCamel(str) {
  return str.replace(/-([a-z0-9])/g, (_, ch) => ch.toUpperCase());
}

function camelToKebab(str) {
  return str.replace(/([a-z0-9])([A-Z])/g, '$1-$2').toLowerCase();
}

function parseCssColors(cssSource) {
  const clean = stripComments(cssSource);
  const result = new Map();
  const regex = /--color-([a-z0-9-]+)\s*:\s*(#[0-9a-fA-F]{3,8})\b/g;
  let match;
  while ((match = regex.exec(clean)) !== null) {
    result.set(kebabToCamel(match[1]), normalizeHex(match[2]));
  }
  return result;
}

function parseThemeColors(jsSource) {
  const clean = stripComments(jsSource);
  const blockMatch = clean.match(/export\s+const\s+colors\s*=\s*\{([\s\S]*?)\};/);
  if (!blockMatch) {
    throw new Error('Could not find `export const colors = { ... };` in src/config/theme.js');
  }

  const colors = new Map();
  const hexEntryRegex = /([a-zA-Z0-9_]+)\s*:\s*['"](#[0-9a-fA-F]{3,8})['"]/g;
  let match;
  while ((match = hexEntryRegex.exec(blockMatch[1])) !== null) {
    colors.set(match[1], normalizeHex(match[2]));
  }

  const numBlockMatch = clean.match(/export\s+const\s+colorsNum\s*=\s*\{([\s\S]*?)\};/);
  const colorsNum = new Map();
  if (numBlockMatch) {
    const numEntryRegex = /([a-zA-Z0-9_]+)\s*:\s*0x([0-9a-fA-F]{6})\b/g;
    while ((match = numEntryRegex.exec(numBlockMatch[1])) !== null) {
      colorsNum.set(match[1], `#${match[2].toUpperCase()}`);
    }
  }

  return { colors, colorsNum };
}

const cssSource = fs.readFileSync(TOKENS_PATH, 'utf8');
const themeSource = fs.readFileSync(THEME_PATH, 'utf8');

const cssColors = parseCssColors(cssSource);
const { colors: themeColors, colorsNum } = parseThemeColors(themeSource);

const errors = [];

if (cssColors.size === 0) {
  errors.push('No hex color tokens found in src/styles/tokens.css.');
}
if (themeColors.size === 0) {
  errors.push('No hex colors found in `colors` export in src/config/theme.js.');
}

for (const [key, cssHex] of cssColors.entries()) {
  if (!themeColors.has(key)) {
    errors.push(
      `Missing in theme.js: --color-${camelToKebab(key)} (${cssHex}) has no \`colors.${key}\` entry.`,
    );
  } else if (themeColors.get(key) !== cssHex) {
    errors.push(
      `Mismatch for "${key}": tokens.css has ${cssHex}, theme.js has ${themeColors.get(key)}.`,
    );
  }

  if (colorsNum.size > 0 && colorsNum.get(key) !== cssHex) {
    errors.push(
      `Mismatch in colorsNum for "${key}": expected ${cssHex}, got ${colorsNum.get(key) ?? 'missing'}.`,
    );
  }
}

for (const [key, themeHex] of themeColors.entries()) {
  if (!cssColors.has(key)) {
    errors.push(
      `Missing in tokens.css: \`colors.${key}\` (${themeHex}) has no --color-${camelToKebab(key)} token.`,
    );
  }
}

if (errors.length > 0) {
  console.error('Token sync check FAILED:\n');
  for (const err of errors) {
    console.error(`  - ${err}`);
  }
  console.error('');
  process.exit(1);
}

console.log(
  `Token sync check PASSED: ${cssColors.size} color tokens match across tokens.css, theme.js colors, and colorsNum.`,
);
