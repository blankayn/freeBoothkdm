import type { TradingCardStage, TradingCardVariant } from '../../types/photobooth';

/**
 * Exact colour palettes mirroring src/styles/tradingCard.css.
 *
 * Keeping every token in one table ensures the DOM TradingCard component,
 * the live canvas StripRenderer, and the 800-2400px PNG export all print
 * identical stock, face, move-box, ink, and metallic tones.
 */
export interface CardPalette {
  id: TradingCardVariant;
  label: string;
  shortLabel: string;
  isDark: boolean;

  /* Outer border stock */
  stockHi: string;
  stock: string;
  stockLo: string;
  stockEdge: string;

  /* Printed card face */
  face: string;
  sheen: string;
  glow: string;
  weave: string;
  faceEdge: string;
  plate: string;

  /* Ink & rules */
  ink: string;
  inkSoft: string;
  rule: string;
  tag: string;

  /* Textured move box */
  moveLight: string;
  moveDeep: string;
  moveMid: string;
  moveEdge: string;
  moveShine: string;
  moveLine: string;
  movePool: string;
  moveLip: string;
  moveEmblemAlpha: number;
  moveInkSoft: string;

  /* Energy pips & type disc */
  tokenHi: string;
  tokenLo: string;

  /* 4:3 recessed art window */
  windowEdge: string;
  windowEdgeHi: string;
  windowBg: string;
}

export const CARD_PALETTES: readonly CardPalette[] = [
  {
    id: 'classic',
    label: 'Classic Gold',
    shortLabel: 'Gold',
    isDark: false,
    stockHi: '#f8dc62',
    stock: '#f4d03f',
    stockLo: '#e4bb28',
    stockEdge: '#c9a227',
    face: '#ede6d6',
    sheen: 'rgba(255, 255, 255, 0.72)',
    glow: 'rgba(201, 162, 39, 0.18)',
    weave: 'rgba(42, 37, 32, 0.036)',
    faceEdge: 'rgba(42, 37, 32, 0.12)',
    plate: 'rgba(255, 255, 255, 0.34)',
    ink: '#2a2520',
    inkSoft: '#6b6257',
    rule: '#cdc2a9',
    tag: '#b4442e',
    moveLight: '#fdf7dc',
    moveDeep: '#f8e69d',
    moveMid: '#f6de80',
    moveEdge: '#e6c96c',
    moveShine: 'rgba(255, 255, 255, 0.48)',
    moveLine: 'rgba(255, 255, 255, 0.38)',
    movePool: 'rgba(255, 255, 255, 0.72)',
    moveLip: 'rgba(255, 255, 255, 0.72)',
    moveEmblemAlpha: 0.16,
    moveInkSoft: '#574e44',
    tokenHi: '#fff7d2',
    tokenLo: '#d8ab17',
    windowEdge: '#b8aa88',
    windowEdgeHi: '#f4ead2',
    windowBg: '#ddd7c8',
  },
  {
    id: 'midnight',
    label: 'Midnight Foil',
    shortLabel: 'Midnight',
    isDark: true,
    stockHi: '#4a4a55',
    stock: '#23232b',
    stockLo: '#121217',
    stockEdge: '#6e6e7c',
    face: '#1b1b22',
    sheen: 'rgba(255, 255, 255, 0.11)',
    glow: 'rgba(126, 116, 206, 0.2)',
    weave: 'rgba(255, 255, 255, 0.042)',
    faceEdge: 'rgba(255, 255, 255, 0.12)',
    plate: 'rgba(255, 255, 255, 0.06)',
    ink: '#ede9e0',
    inkSoft: '#9a94a6',
    rule: '#3a3a46',
    tag: '#c9533a',
    moveLight: '#2c2939',
    moveDeep: '#3d3752',
    moveMid: '#4f466a',
    moveEdge: '#121218',
    moveShine: 'rgba(255, 255, 255, 0.13)',
    moveLine: 'rgba(255, 255, 255, 0.08)',
    movePool: 'rgba(255, 255, 255, 0.1)',
    moveLip: 'rgba(255, 255, 255, 0.16)',
    moveEmblemAlpha: 0.24,
    moveInkSoft: '#cfc9d8',
    tokenHi: '#fff0b8',
    tokenLo: '#c9a227',
    windowEdge: '#5a5a68',
    windowEdgeHi: '#8a8a9c',
    windowBg: '#2a2a33',
  },
  {
    id: 'prism',
    label: 'Silver Holo',
    shortLabel: 'Silver',
    isDark: false,
    stockHi: '#f4f7fc',
    stock: '#d0d7e4',
    stockLo: '#9ea8bc',
    stockEdge: '#7a8499',
    face: '#eef1f7',
    sheen: 'rgba(255, 255, 255, 0.8)',
    glow: 'rgba(116, 134, 212, 0.18)',
    weave: 'rgba(26, 29, 38, 0.032)',
    faceEdge: 'rgba(26, 29, 38, 0.11)',
    plate: 'rgba(255, 255, 255, 0.45)',
    ink: '#1a1d26',
    inkSoft: '#596073',
    rule: '#c3cad9',
    tag: '#5b46e8',
    moveLight: '#f6f8fc',
    moveDeep: '#dfe5f2',
    moveMid: '#d5deef',
    moveEdge: '#b7c1d6',
    moveShine: 'rgba(255, 255, 255, 0.55)',
    moveLine: 'rgba(255, 255, 255, 0.42)',
    movePool: 'rgba(255, 255, 255, 0.76)',
    moveLip: 'rgba(255, 255, 255, 0.8)',
    moveEmblemAlpha: 0.16,
    moveInkSoft: '#454c5e',
    tokenHi: '#ffffff',
    tokenLo: '#7e8ba6',
    windowEdge: '#9da7bc',
    windowEdgeHi: '#eef3fc',
    windowBg: '#dfe4ee',
  },
  {
    id: 'rose',
    label: 'Rose Quartz',
    shortLabel: 'Rose',
    isDark: false,
    stockHi: '#ffa7c4',
    stock: '#f2719c',
    stockLo: '#d14c79',
    stockEdge: '#a83760',
    face: '#f6e7eb',
    sheen: 'rgba(255, 255, 255, 0.72)',
    glow: 'rgba(209, 76, 121, 0.16)',
    weave: 'rgba(58, 32, 39, 0.032)',
    faceEdge: 'rgba(58, 32, 39, 0.1)',
    plate: 'rgba(255, 255, 255, 0.34)',
    ink: '#3a2027',
    inkSoft: '#7a5660',
    rule: '#ddc2ca',
    tag: '#a83760',
    moveLight: '#fde6ee',
    moveDeep: '#f8bdd2',
    moveMid: '#f6a8c3',
    moveEdge: '#e69fb8',
    moveShine: 'rgba(255, 255, 255, 0.48)',
    moveLine: 'rgba(255, 255, 255, 0.36)',
    movePool: 'rgba(255, 255, 255, 0.7)',
    moveLip: 'rgba(255, 255, 255, 0.7)',
    moveEmblemAlpha: 0.16,
    moveInkSoft: '#66454e',
    tokenHi: '#ffe2ec',
    tokenLo: '#d14c79',
    windowEdge: '#c9aab4',
    windowEdgeHi: '#f8e6ec',
    windowBg: '#e6d2d8',
  },
  {
    id: 'tide',
    label: 'Tide Sapphire',
    shortLabel: 'Tide',
    isDark: false,
    stockHi: '#7fd8f0',
    stock: '#3fb4db',
    stockLo: '#1e8cb4',
    stockEdge: '#15688a',
    face: '#e3eef2',
    sheen: 'rgba(255, 255, 255, 0.72)',
    glow: 'rgba(30, 140, 180, 0.16)',
    weave: 'rgba(17, 42, 51, 0.032)',
    faceEdge: 'rgba(17, 42, 51, 0.1)',
    plate: 'rgba(255, 255, 255, 0.34)',
    ink: '#112a33',
    inkSoft: '#4e6b76',
    rule: '#b9cfd8',
    tag: '#15688a',
    moveLight: '#ddf2f9',
    moveDeep: '#a9dff1',
    moveMid: '#8ad4ec',
    moveEdge: '#8cc5da',
    moveShine: 'rgba(255, 255, 255, 0.48)',
    moveLine: 'rgba(255, 255, 255, 0.36)',
    movePool: 'rgba(255, 255, 255, 0.7)',
    moveLip: 'rgba(255, 255, 255, 0.7)',
    moveEmblemAlpha: 0.16,
    moveInkSoft: '#3b5762',
    tokenHi: '#d8f5ff',
    tokenLo: '#1e8cb4',
    windowEdge: '#a6bfc9',
    windowEdgeHi: '#e4f3f8',
    windowBg: '#d2e0e6',
  },
  {
    id: 'fern',
    label: 'Fern Emerald',
    shortLabel: 'Fern',
    isDark: false,
    stockHi: '#afe07a',
    stock: '#7fc04a',
    stockLo: '#5a9a2e',
    stockEdge: '#417322',
    face: '#e8efdf',
    sheen: 'rgba(255, 255, 255, 0.72)',
    glow: 'rgba(90, 154, 46, 0.16)',
    weave: 'rgba(30, 42, 22, 0.032)',
    faceEdge: 'rgba(30, 42, 22, 0.1)',
    plate: 'rgba(255, 255, 255, 0.34)',
    ink: '#1e2a16',
    inkSoft: '#5b6b4d',
    rule: '#c5d3b6',
    tag: '#417322',
    moveLight: '#e8f4dd',
    moveDeep: '#c4e3aa',
    moveMid: '#b0d98e',
    moveEdge: '#aad08c',
    moveShine: 'rgba(255, 255, 255, 0.48)',
    moveLine: 'rgba(255, 255, 255, 0.36)',
    movePool: 'rgba(255, 255, 255, 0.7)',
    moveLip: 'rgba(255, 255, 255, 0.7)',
    moveEmblemAlpha: 0.16,
    moveInkSoft: '#48573c',
    tokenHi: '#eaffd0',
    tokenLo: '#5a9a2e',
    windowEdge: '#b2c2a2',
    windowEdgeHi: '#eaf3e0',
    windowBg: '#dae2cd',
  },
  {
    id: 'ember',
    label: 'Ember Flame',
    shortLabel: 'Ember',
    isDark: false,
    stockHi: '#ffb169',
    stock: '#f2813a',
    stockLo: '#cc5a1c',
    stockEdge: '#99400f',
    face: '#f6e6dc',
    sheen: 'rgba(255, 255, 255, 0.72)',
    glow: 'rgba(204, 90, 28, 0.16)',
    weave: 'rgba(48, 25, 14, 0.032)',
    faceEdge: 'rgba(48, 25, 14, 0.1)',
    plate: 'rgba(255, 255, 255, 0.34)',
    ink: '#30190e',
    inkSoft: '#7a5744',
    rule: '#dec5b4',
    tag: '#99400f',
    moveLight: '#fde9db',
    moveDeep: '#f8c5a2',
    moveMid: '#f6b286',
    moveEdge: '#e5a782',
    moveShine: 'rgba(255, 255, 255, 0.48)',
    moveLine: 'rgba(255, 255, 255, 0.36)',
    movePool: 'rgba(255, 255, 255, 0.7)',
    moveLip: 'rgba(255, 255, 255, 0.7)',
    moveEmblemAlpha: 0.16,
    moveInkSoft: '#634433',
    tokenHi: '#ffe0c2',
    tokenLo: '#cc5a1c',
    windowEdge: '#c9ab98',
    windowEdgeHi: '#f8e9de',
    windowBg: '#e6d2c4',
  },
  {
    id: 'royal',
    label: 'Amethyst',
    shortLabel: 'Amethyst',
    isDark: false,
    stockHi: '#cbb0ff',
    stock: '#9568f5',
    stockLo: '#6b3ed4',
    stockEdge: '#4d26a8',
    face: '#efeaf9',
    sheen: 'rgba(255, 255, 255, 0.72)',
    glow: 'rgba(107, 62, 212, 0.16)',
    weave: 'rgba(36, 20, 66, 0.032)',
    faceEdge: 'rgba(36, 20, 66, 0.11)',
    plate: 'rgba(255, 255, 255, 0.38)',
    ink: '#241442',
    inkSoft: '#625086',
    rule: '#cfc2ea',
    tag: '#6b3ed4',
    moveLight: '#f1eafd',
    moveDeep: '#d4c1fa',
    moveMid: '#c0a6f8',
    moveEdge: '#b79de8',
    moveShine: 'rgba(255, 255, 255, 0.48)',
    moveLine: 'rgba(255, 255, 255, 0.36)',
    movePool: 'rgba(255, 255, 255, 0.72)',
    moveLip: 'rgba(255, 255, 255, 0.72)',
    moveEmblemAlpha: 0.16,
    moveInkSoft: '#4f3e71',
    tokenHi: '#f0e6ff',
    tokenLo: '#6b3ed4',
    windowEdge: '#b6a6d4',
    windowEdgeHi: '#f2ecfc',
    windowBg: '#dfd6f0',
  },
];

export const CARD_PALETTE_BY_ID: Record<TradingCardVariant, CardPalette> = CARD_PALETTES.reduce(
  (acc, palette) => {
    acc[palette.id] = palette;
    return acc;
  },
  {} as Record<TradingCardVariant, CardPalette>,
);

export const CARD_STAGES: readonly TradingCardStage[] = ['BASIC', 'STAGE 1', 'EX', 'PROMO'];

/**
 * Exact 630 x 880 collector card geometry ratios (matches TradingCard.tsx & tradingCard.css).
 * Every constant is divided by CARD_SPEC_W (630) or CARD_SPEC_H (880) so the card scales
 * cleanly from a 120px booth rail thumbnail up to a 2400px poster export.
 */
export const CARD_SPEC_W = 630;
export const CARD_SPEC_H = 880;
export const CARD_BORDER_PX = 22;
export const CARD_RADIUS_PX = 31;
export const CARD_FACE_PAD_X = 16;
/** Exact 4:3 window width inside the face: 630 - 2*(22 + 16) = 554. */
export const CARD_CONTENT_W = CARD_SPEC_W - 2 * (CARD_BORDER_PX + CARD_FACE_PAD_X);
/** Photo window height at 4:3: 554 / (4/3) = 415.5px = 47.216% of 880px. */
export const CARD_PHOTO_H = CARD_CONTENT_W / (4 / 3);
/** Seventh gap spread evenly by space-between across 7 gaps inside 836px face. */
export const CARD_GAP_PX = (CARD_SPEC_H - 2 * CARD_BORDER_PX - CARD_SPEC_H * 0.93) / 7;
export const CARD_HEADER_H = CARD_SPEC_H * 0.08;
export const CARD_PHOTO_TOP = CARD_BORDER_PX + CARD_HEADER_H + CARD_GAP_PX;
