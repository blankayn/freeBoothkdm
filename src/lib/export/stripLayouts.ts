import type {
  StripLayout,
  StripLayoutId,
  StripStyle,
  StripSize,
  StripSizeId,
  StripTheme,
} from '../../types/photobooth';

export const STRIP_LAYOUTS: StripLayout[] = [
  /*
   * Cell aspects are a compromise. Captures are 4:5 portrait, but four portrait
   * frames stacked give a 1:4.9 strip — far taller than a real photo strip and
   * awkward to share. Square cells centre-crop only 20% of the height (the face
   * survives) and land the classic strip near the traditional 1:4.
   */
  {
    id: 'classic',
    label: 'Classic',
    blurb: 'Four frames, one tall strip.',
    badge: '4×1',
    columns: 1,
    rows: 4,
    cellAspect: 1,
    footerScale: 4.2,
  },
  {
    id: 'grid',
    label: 'Grid',
    blurb: 'Two by two. Easier to share.',
    badge: '2×2',
    columns: 2,
    rows: 2,
    cellAspect: 4 / 5,
    footerScale: 2.4,
  },
  {
    id: 'polaroid',
    label: 'Polaroid',
    blurb: 'Instant film with deep chin.',
    badge: 'INSTANT',
    columns: 1,
    rows: 4,
    cellAspect: 1,
    footerScale: 3.8,
    perCellFooter: 0.28,
  },
  {
    id: 'minimal',
    label: 'Minimal',
    blurb: 'Edge to edge, gallery grade.',
    badge: 'SWISS',
    columns: 1,
    rows: 4,
    cellAspect: 1,
    footerScale: 1.5,
  },
  {
    id: 'duo',
    label: 'Duo',
    blurb: 'Two of you in every frame.',
    badge: 'COUPLE',
    columns: 1,
    rows: 4,
    cellAspect: 4 / 5,
    footerScale: 4.2,
    // The couple layout: each cell is a 2-slot pair, my face left, partner right.
    cellSlots: 2,
  },
  {
    /*
     * An uncut press sheet of four 5:7 trading cards, two by two.
     * Each card uses the exact 630 x 880 spec from TradingCard.tsx:
     * 4:3 recessed art window, metallic stock border, textured 2-move box,
     * stat bar, flavour plate, and collector rarity footer.
     */
    id: 'card',
    label: 'Cards',
    blurb: 'Four 5:7 cards, uncut press sheet.',
    badge: '4 CARDS',
    columns: 2,
    rows: 2,
    cellAspect: 4 / 3,
    footerScale: 2.2,
    perCellHeader: 0.14,
    perCellFooter: 0.78,
    cellChrome: 'card',
  },
  {
    /*
     * A standalone full-bleed 5:7 trading card (630:880). Zero outer sheet
     * border or duplicate strip footer: the card itself IS the print.
     *
     * Four shots become four takes of the same card; the final filled shot
     * lands in the 4:3 window (see slotForCell in StripRenderer).
     */
    id: 'card-solo',
    label: 'One card',
    blurb: 'Single 5:7 collector card.',
    badge: '5:7 CARD',
    columns: 1,
    rows: 1,
    cellAspect: 4 / 3,
    footerScale: 0,
    perCellHeader: 0.14,
    perCellFooter: 0.78,
    cellChrome: 'card',
    standalone: true,
  },
];

export const LAYOUT_BY_ID: Record<StripLayoutId, StripLayout> = STRIP_LAYOUTS.reduce(
  (acc, l) => {
    acc[l.id] = l;
    return acc;
  },
  {} as Record<StripLayoutId, StripLayout>,
);

/** Cycle layouts; the OPEN_PALM gesture walks this order on both screens. */
export function nextStripLayout(current: StripLayoutId): StripLayoutId {
  const order: StripLayoutId[] = ['classic', 'grid', 'polaroid', 'minimal', 'card', 'card-solo'];
  const i = order.indexOf(current);
  return order[(i + 1) % order.length] ?? 'classic';
}

export const STRIP_BACKGROUNDS: {
  id: string;
  label: string;
  color: string;
  alt: string | null;
  frame: string;
  ink: string;
}[] = [
  { id: 'ink', label: 'Ink', color: '#16151A', alt: null, frame: '#16151A', ink: '#FBF7F2' },
  { id: 'paper', label: 'Paper', color: '#FBF7F2', alt: null, frame: '#FBF7F2', ink: '#16151A' },
  {
    id: 'blush',
    label: 'Blush',
    color: '#FFE3EA',
    alt: '#FFC8D8',
    frame: '#FFE3EA',
    ink: '#7A2540',
  },
  {
    id: 'butter',
    label: 'Butter',
    color: '#FFF3C9',
    alt: '#FFE08A',
    frame: '#FFF3C9',
    ink: '#6B4A00',
  },
  { id: 'mint', label: 'Mint', color: '#DDF6EA', alt: '#B4E8D0', frame: '#DDF6EA', ink: '#12503B' },
  { id: 'sky', label: 'Sky', color: '#DCEBFF', alt: '#B8D4FF', frame: '#DCEBFF', ink: '#123A72' },
  {
    id: 'violet',
    label: 'Violet',
    color: '#E9E1FF',
    alt: '#C9B6FF',
    frame: '#E9E1FF',
    ink: '#3B2170',
  },
  { id: 'lime', label: 'Lime', color: '#EAFFC4', alt: '#C8FF4D', frame: '#EAFFC4', ink: '#33500A' },
];

export const STRIP_FONTS: { id: string; label: string; stack: string }[] = [
  {
    id: 'display',
    label: 'Display',
    stack: '"Bricolage Grotesque", "Inter", system-ui, sans-serif',
  },
  { id: 'sans', label: 'Sans', stack: '"Inter", system-ui, -apple-system, sans-serif' },
  { id: 'hand', label: 'Handwriting', stack: '"Caveat", "Bradley Hand", cursive' },
  { id: 'serif', label: 'Serif', stack: 'Georgia, "Times New Roman", serif' },
  { id: 'mono', label: 'Mono', stack: '"SFMono-Regular", "Consolas", "Courier New", monospace' },
];

export const STRIP_SIZES: StripSize[] = [
  { id: 'sm', label: 'Small', blurb: 'Quick share', width: 800, hint: '800px' },
  { id: 'md', label: 'Medium', blurb: 'Balanced', width: 1200, hint: '1200px • default' },
  { id: 'lg', label: 'Large', blurb: 'Crisp print', width: 1800, hint: '1800px' },
  { id: 'xl', label: 'XL', blurb: 'Poster', width: 2400, hint: '2400px' },
];

export const STRIP_SIZE_BY_ID: Record<StripSizeId, StripSize> = STRIP_SIZES.reduce(
  (acc, s) => {
    acc[s.id] = s;
    return acc;
  },
  {} as Record<StripSizeId, StripSize>,
);

export const DEFAULT_STRIP_SIZE: StripSizeId = 'md';

export const STRIP_THEMES: StripTheme[] = [
  {
    id: 'midnight',
    label: '35mm Noir',
    tagline: 'Film sprockets',
    pattern: 'film',
    background: '#141318',
    backgroundAlt: '#1D1B24',
    accent: '#FFB84D',
    frameColor: '#141318',
  },
  {
    id: 'paper',
    label: 'Atelier',
    tagline: 'Cotton + seal',
    pattern: 'atelier',
    background: '#F9F5EE',
    backgroundAlt: '#F2ECE0',
    accent: '#E5384F',
    frameColor: '#F9F5EE',
  },
  {
    id: 'blush',
    label: 'Coquette',
    tagline: 'Lace & bows',
    pattern: 'coquette',
    background: '#FFEBF0',
    backgroundAlt: '#FFD3E1',
    accent: '#D93B6B',
    frameColor: '#FFFFFF',
  },
  {
    id: 'butter',
    label: 'Picnic',
    tagline: 'Sun gingham',
    pattern: 'gingham',
    background: '#FFF8DF',
    backgroundAlt: '#FFE699',
    accent: '#D97706',
    frameColor: '#FFFDF6',
  },
  {
    id: 'mint',
    label: 'Check Pop',
    tagline: 'Checker trim',
    pattern: 'checker',
    background: '#D9F7E8',
    backgroundAlt: '#B8ECD4',
    accent: '#0E4D38',
    frameColor: '#0E4D38',
  },
  {
    id: 'sky',
    label: 'Y2K Chrome',
    tagline: 'Cyber stars',
    pattern: 'y2k',
    background: '#DCEEFF',
    backgroundAlt: '#C9D6FF',
    accent: '#2563EB',
    frameColor: '#FFFFFF',
  },
  {
    id: 'violet',
    label: 'Celestial',
    tagline: 'Gold cosmos',
    pattern: 'celestial',
    background: '#17122B',
    backgroundAlt: '#291D4D',
    accent: '#F5D576',
    frameColor: '#F5D576',
  },
  {
    id: 'lime',
    label: 'Riso Zine',
    tagline: 'Acid halftone',
    pattern: 'riso',
    background: '#E3FF73',
    backgroundAlt: '#C7F53B',
    accent: '#FF2E6E',
    frameColor: '#141418',
  },
  {
    id: 'aurora',
    label: 'Dream Aura',
    tagline: 'Prism mesh',
    pattern: 'aura',
    background: '#F8E8FF',
    backgroundAlt: '#D4F1FF',
    accent: '#9333EA',
    frameColor: '#FFFFFF',
  },
  {
    id: 'editorial',
    label: 'Vogue Zine',
    tagline: 'Cover print',
    pattern: 'editorial',
    background: '#F7F3EB',
    backgroundAlt: null,
    accent: '#A61C34',
    frameColor: '#141316',
  },
  {
    id: 'retro',
    label: 'VHS 90s',
    tagline: '5-stripe REC',
    pattern: 'vhs',
    background: '#1A1921',
    backgroundAlt: '#121117',
    accent: '#FF3B6B',
    frameColor: '#1A1921',
  },
  {
    id: 'matcha',
    label: 'Botanical',
    tagline: 'Herbarium',
    pattern: 'botanical',
    background: '#F3F1E6',
    backgroundAlt: '#E6E8DA',
    accent: '#4A6B50',
    frameColor: '#4A6B50',
  },
];

export const THEME_BY_ID: Record<string, StripTheme> = STRIP_THEMES.reduce(
  (acc, t) => {
    acc[t.id] = t;
    return acc;
  },
  {} as Record<string, StripTheme>,
);

/** The attack name a card prints when the user has not chosen one. */
export const DEFAULT_CARD_SKILL = 'Shutter Flash';
export const DEFAULT_CARD_SKILL_TEXT =
  'Freeze the moment in crisp studio light. Flip a coin; if heads, add extra sparkle.';
export const DEFAULT_CARD_MOVE2_TAG = 'ABILITY';
export const DEFAULT_CARD_MOVE2_NAME = 'Golden Hour';
export const DEFAULT_CARD_MOVE2_TEXT =
  'Once per roll, every frame catches the warmest glow in the room.';
export const DEFAULT_CARD_FLAVOR =
  'Captured in a single heartbeat — four frames developed straight from the lens.';

export const DEFAULT_STRIP_STYLE: StripStyle = {
  layout: 'classic',
  background: '#141318',
  backgroundAlt: '#1D1B24',
  frameColor: '#141318',
  borderWidth: 0,
  gutter: 0.045,
  cornerRadius: 0.05,
  photoRadius: 0.035,
  showLogo: true,
  showDate: true,
  title: 'MAKE A MOMENT',
  caption: '',
  accent: '#FFB84D',
  themePattern: 'film',
  cardVariant: 'classic',
  cardHolo: true,
  cardName: '',
  cardStage: 'BASIC',
  cardHp: 120,
  cardSkill: DEFAULT_CARD_SKILL,
  cardSkillCost: 2,
  cardSkillDamage: '60+',
  cardSkillText: DEFAULT_CARD_SKILL_TEXT,
  cardMove2Tag: DEFAULT_CARD_MOVE2_TAG,
  cardMove2Name: DEFAULT_CARD_MOVE2_NAME,
  cardMove2Damage: '',
  cardMove2Text: DEFAULT_CARD_MOVE2_TEXT,
  cardPlace: 'STUDIO BOOTH',
  cardWeakness: 'Blink ×2',
  cardResistance: 'Blur -20',
  cardRetreat: 1,
};
