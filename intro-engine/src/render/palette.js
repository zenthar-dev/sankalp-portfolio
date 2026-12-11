// Single source of truth for the monochrome cel-shaded palette (Section 5).

export const PALETTE = {
  BG: '#000000',
  WHITE: '#F2F2F2',
  LIGHT: '#BDBDBD',
  MID: '#7A7A7A',
  DARK: '#2B2B2B',
  INK: '#111111',
};

function hexToRgbArray(hex) {
  const clean = hex.replace('#', '');
  const r = parseInt(clean.slice(0, 2), 16) / 255;
  const g = parseInt(clean.slice(2, 4), 16) / 255;
  const b = parseInt(clean.slice(4, 6), 16) / 255;
  return new Float32Array([r, g, b]);
}

export const PALETTE_RGB = {
  BG: hexToRgbArray(PALETTE.BG),
  WHITE: hexToRgbArray(PALETTE.WHITE),
  LIGHT: hexToRgbArray(PALETTE.LIGHT),
  MID: hexToRgbArray(PALETTE.MID),
  DARK: hexToRgbArray(PALETTE.DARK),
  INK: hexToRgbArray(PALETTE.INK),
};
