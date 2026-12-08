import type { StripStyle, StripTextItem } from '../../types/photobooth';
import type { StickerLayer } from '../../types/stickers';
import { DEFAULT_CARD_SKILL, LAYOUT_BY_ID } from './stripLayouts';
import { stickerRenderer } from '../stickers/StickerRenderer';

export interface StripRenderInput {
  /** Four decoded photos, in order. Nulls render as empty slots. */
  photos: (CanvasImageSource | null)[];
  style: StripStyle;
  texts: StripTextItem[];
  stickers: StickerLayer[];
  date: Date;
  /**
   * Duo layout: per-slot partner frames. Index = roll slot; when present the
   * cell splits vertically — my frame left, partner right.
   */
  partnerPhotos?: (CanvasImageSource | null)[] | null;
}

export interface StripMetrics {
  width: number;
  height: number;
  pad: number;
  /** Full width of a cell, including the mount on polaroid layouts. */
  cellW: number;
  /** Full height of a cell, including the chin on polaroid layouts. */
  cardH: number;
  /** Symmetric white margin around the photo. Zero unless the layout mounts. */
  inset: number;
  /** Room above the photo inside the cell. Zero unless the layout asks for it. */
  header: number;
  photoW: number;
  photoH: number;
  footer: number;
  cols: number;
  rows: number;
  mounted: boolean;
}

/**
 * Whether the sheet footer prints the caption.
 *
 * A card layout already prints it as each card's flavour text, so repeating it
 * below would say the same line five times. There the footer keeps the mark,
 * the title and the date -- the set branding an uncut sheet carries in its
 * print margin, and nothing a single card says for itself.
 */
function footerShowsCaption(style: StripStyle): boolean {
  return !!style.caption.trim() && LAYOUT_BY_ID[style.layout].cellChrome !== 'card';
}

/** Height the footer needs for whatever is switched on, in strip pixels. */
function footerContentHeight(style: StripStyle, width: number): number {
  let h = 0;
  if (style.showLogo) h += width * 0.047 + width * 0.016;
  if (style.title.trim()) h += width * 0.042 * 1.05;
  if (footerShowsCaption(style)) h += width * 0.028 * 1.15;
  if (style.showDate) h += width * 0.023 * 1.4;
  return h;
}

/** Geometry only — the editor uses this to place things without drawing. */
export function measureStrip(style: StripStyle, width: number): StripMetrics {
  const layout = LAYOUT_BY_ID[style.layout];
  const pad = Math.max(2, style.gutter * width);
  const cols = layout.columns;
  const rows = layout.rows;
  const mounted = !!layout.perCellFooter;

  const cellW = (width - pad * (cols + 1)) / cols;
  const inset = mounted ? cellW * 0.055 : 0;
  const photoW = cellW - inset * 2;
  const photoH = photoW / layout.cellAspect;
  const chinExtra = (layout.perCellFooter ?? 0) * photoH;
  const header = mounted ? (layout.perCellHeader ?? 0) * photoH : 0;
  const cardH = mounted ? inset * 2 + header + photoH + chinExtra : photoH;

  // The footer is whichever is larger: the layout's stylistic allowance, or the
  // room its contents actually need. Without the second term, turning on a title
  // and a caption in a tight layout pushes text off the bottom of the strip.
  const footer = Math.max(pad * layout.footerScale, footerContentHeight(style, width) + pad * 0.7);

  const height = pad + rows * cardH + (rows - 1) * pad + footer;
  return {
    width,
    height,
    pad,
    cellW,
    cardH,
    inset,
    header,
    photoW,
    photoH,
    footer,
    cols,
    rows,
    mounted,
  };
}

/**
 * Draws a complete photo strip at any size.
 *
 * Everything is expressed as a fraction of the strip width, so the on-screen
 * preview and the full-resolution export are the same drawing at two scales —
 * there is no separate export layout to keep in sync.
 */
/**
 * Which roll slot a cell prints.
 *
 * Cell and slot are the same number while a layout has a cell per shot, and
 * for those this hands back `cell` untouched. The single card does not: one
 * cell is the target of every slot, so it prints the last one filled -- four
 * shots become four takes of the same card and the final one wins.
 *
 * Only the last cell absorbs the surplus, which is the same placement the
 * booth's own preview uses for a slot past the end of the grid. Truthiness is
 * all this needs of the array, so it works on decoded photos and on the raw
 * roll alike.
 */
export function slotForCell(filled: readonly unknown[], cell: number, cellCount: number): number {
  if (filled.length <= cellCount || cell < cellCount - 1) return cell;
  let slot = cell;
  for (let i = cell; i < filled.length; i++) if (filled[i]) slot = i;
  return slot;
}

export function renderStrip(
  ctx: CanvasRenderingContext2D,
  input: StripRenderInput,
  width: number,
): StripMetrics {
  const { style, photos, texts, stickers, date, partnerPhotos } = input;
  const m = measureStrip(style, width);
  const ink = readableInk(style.background);
  const layout = LAYOUT_BY_ID[style.layout];
  const duo = layout.cellSlots === 2;
  const card = layout.cellChrome === 'card';

  /*
   * Draw in the caller's coordinate space; do NOT reset the transform here.
   * Both on-screen callers size their canvas to width * devicePixelRatio and
   * set a matching scale before calling in. Resetting it dropped them back to
   * 1:1, so on any HiDPI display the strip was drawn into the top-left corner
   * of a bitmap twice its size -- and whatever the caller drew on top
   * afterwards (the booth's active-slot ring, the editor's selection outline)
   * landed at the wrong scale too. The exporter draws 1:1 and sets no
   * transform, so clearing in these units is right for it as well.
   */
  ctx.clearRect(0, 0, m.width, m.height);

  // Background
  if (style.backgroundAlt) {
    const gradient = ctx.createLinearGradient(0, 0, 0, m.height);
    gradient.addColorStop(0, style.background);
    gradient.addColorStop(1, style.backgroundAlt);
    ctx.fillStyle = gradient;
  } else {
    ctx.fillStyle = style.background;
  }
  roundRectPath(ctx, 0, 0, m.width, m.height, style.cornerRadius * width);
  ctx.fill();

  // Photos
  const photoRadius = style.photoRadius * width;
  const cellCount = m.cols * m.rows;
  for (let i = 0; i < cellCount; i++) {
    // The shot this cell shows. Both halves of a duo cell resolve from the
    // same slot, or one face would come from a different take than the other.
    const slot = slotForCell(photos, i, cellCount);
    const col = i % m.cols;
    const row = Math.floor(i / m.cols);
    const cellX = m.pad + col * (m.cellW + m.pad);
    const cellY = m.pad + row * (m.cardH + m.pad);
    const x = cellX + m.inset;
    const y = cellY + m.inset + m.header;

    // Trading cards get their stock laid down first so the shot sits on it.
    if (card) {
      drawCardStock(ctx, m, style, ink, cellX, cellY);
    } else if (m.mounted) {
      // Polaroid layouts sit each shot on a physical-looking white mount. The
      // soft shadow is what keeps the mount visible when the strip background
      // is also pale, instead of the chin dissolving into it.
      ctx.save();
      ctx.shadowColor = 'rgba(0, 0, 0, 0.18)';
      ctx.shadowBlur = m.cellW * 0.03;
      ctx.shadowOffsetY = m.cellW * 0.008;
      ctx.fillStyle = '#FFFFFF';
      roundRectPath(ctx, cellX, cellY, m.cellW, m.cardH, m.cellW * 0.02);
      ctx.fill();
      ctx.restore();
    }

    ctx.save();
    roundRectPath(ctx, x, y, m.photoW, m.photoH, photoRadius);
    ctx.clip();

    if (duo) {
      // Each duo cell is a pair: my frame left, partner right. Either half can
      // be empty without disturbing the other, so one dropped exchange never
      // blanks the whole cell.
      const halfW = m.photoW / 2;
      const photo = photos[slot];
      if (photo) {
        drawCover(ctx, photo, x, y, halfW, m.photoH);
      } else {
        ctx.fillStyle = card
          ? withAlpha(ink, 0.12)
          : m.mounted
            ? 'rgba(22,21,26,0.08)'
            : withAlpha(ink, 0.08);
        ctx.fillRect(x, y, halfW, m.photoH);
      }
      const partner = partnerPhotos?.[slot] ?? null;
      if (partner) {
        drawCover(ctx, partner, x + halfW, y, halfW, m.photoH);
      } else {
        ctx.fillStyle = card
          ? withAlpha(ink, 0.12)
          : m.mounted
            ? 'rgba(22,21,26,0.08)'
            : withAlpha(ink, 0.08);
        ctx.fillRect(x + halfW, y, halfW, m.photoH);
      }
    } else {
      const photo = photos[slot];
      if (photo) {
        drawCover(ctx, photo, x, y, m.photoW, m.photoH);
      } else {
        ctx.fillStyle = card
          ? withAlpha(ink, 0.12)
          : m.mounted
            ? 'rgba(22,21,26,0.08)'
            : withAlpha(ink, 0.08);
        ctx.fillRect(x, y, m.photoW, m.photoH);
        ctx.fillStyle = card
          ? withAlpha(ink, 0.38)
          : m.mounted
            ? 'rgba(22,21,26,0.3)'
            : withAlpha(ink, 0.34);
        ctx.font = `600 ${m.photoW * 0.06}px "Inter", system-ui, sans-serif`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(`${i + 1}`, x + m.photoW / 2, y + m.photoH / 2);
      }
    }
    ctx.restore();

    if (style.borderWidth > 0) {
      ctx.save();
      ctx.strokeStyle = m.mounted ? 'rgba(22,21,26,0.12)' : style.frameColor;
      ctx.lineWidth = style.borderWidth * width;
      roundRectPath(ctx, x, y, m.photoW, m.photoH, photoRadius);
      ctx.stroke();
      ctx.restore();
    }

    // The nameplate and the foil go on last so nothing can cover them.
    if (card) {
      drawCardFoil(ctx, x, y, m.photoW, m.photoH, photoRadius);
      drawCardWindow(ctx, m, x, y, photoRadius);
      drawCardHeader(ctx, m, style, ink, cellX, cellY, i);
      drawCardTextBox(ctx, m, style, ink, cellX, cellY, i);
    }
  }

  drawFooter(ctx, m, style, ink, date);

  // Text and stickers sit above everything, in strip-normalised space.
  for (const item of texts) drawTextItem(ctx, item, m);
  stickerRenderer.draw(ctx, stickers, m.width, m.height, { showChrome: false });

  return m;
}

/**
 * Card stock: the yellow border a real trading card is cut with.
 *
 * This is the one part of a card that does not follow the strip's theme. A
 * rectangle reads as a trading card because of that border, the same way a
 * real card's border does not change with the creature's type -- so it stays
 * fixed while everything inside keeps using the strip's ink and accent.
 */
const CARD_STOCK_LIGHT = '#FFD95E';
const CARD_STOCK_DARK = '#E0A61A';

/**
 * The card itself: yellow stock, then the panel everything else is drawn on.
 *
 * The panel is the strip's own background lifted by a little ink, so a card
 * stays legible whether the sheet is dark or pale, while the border around it
 * is the fixed yellow above. It is filled opaque rather than tinted, or the
 * stock would show through and turn the whole panel yellow.
 */
function drawCardStock(
  ctx: CanvasRenderingContext2D,
  m: StripMetrics,
  style: StripStyle,
  ink: string,
  cellX: number,
  cellY: number,
): void {
  // A real card is rounded at about 1/8in on a 2.5in width, so ~0.05 of it.
  const radius = m.cellW * 0.05;

  ctx.save();
  ctx.shadowColor = 'rgba(0, 0, 0, 0.38)';
  ctx.shadowBlur = m.cellW * 0.05;
  ctx.shadowOffsetY = m.cellW * 0.014;
  const stock = ctx.createLinearGradient(cellX, cellY, cellX, cellY + m.cardH);
  stock.addColorStop(0, CARD_STOCK_LIGHT);
  stock.addColorStop(1, CARD_STOCK_DARK);
  ctx.fillStyle = stock;
  roundRectPath(ctx, cellX, cellY, m.cellW, m.cardH, radius);
  ctx.fill();
  ctx.restore();

  const px = cellX + m.inset;
  const py = cellY + m.inset;
  const pw = m.photoW;
  const ph = m.cardH - m.inset * 2;
  const panelRadius = radius * 0.5;

  ctx.save();
  ctx.fillStyle = style.background;
  roundRectPath(ctx, px, py, pw, ph, panelRadius);
  ctx.fill();
  ctx.fillStyle = withAlpha(ink, 0.1);
  roundRectPath(ctx, px, py, pw, ph, panelRadius);
  ctx.fill();
  ctx.restore();

  // A hairline where the stock meets the panel, so the two never blend.
  ctx.save();
  ctx.strokeStyle = 'rgba(0, 0, 0, 0.4)';
  ctx.lineWidth = Math.max(1, m.cellW * 0.004);
  roundRectPath(ctx, px, py, pw, ph, panelRadius);
  ctx.stroke();
  ctx.restore();
}

/** A soft diagonal sheen across the window, standing in for foil stock. */
function drawCardFoil(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  radius: number,
): void {
  ctx.save();
  roundRectPath(ctx, x, y, w, h, radius);
  ctx.clip();
  const sheen = ctx.createLinearGradient(x, y + h, x + w, y);
  sheen.addColorStop(0, 'rgba(255, 255, 255, 0)');
  sheen.addColorStop(0.42, 'rgba(255, 255, 255, 0)');
  sheen.addColorStop(0.52, 'rgba(255, 255, 255, 0.16)');
  sheen.addColorStop(0.62, 'rgba(255, 255, 255, 0)');
  sheen.addColorStop(1, 'rgba(255, 255, 255, 0)');
  ctx.fillStyle = sheen;
  ctx.fillRect(x, y, w, h);
  ctx.restore();
}

/** Shorten `text` with an ellipsis until it fits `maxWidth` at the current font. */
function fitText(ctx: CanvasRenderingContext2D, text: string, maxWidth: number): string {
  if (maxWidth <= 0) return '';
  if (ctx.measureText(text).width <= maxWidth) return text;
  let shown = text;
  while (shown.length > 1 && ctx.measureText(`${shown}\u2026`).width > maxWidth) {
    shown = shown.slice(0, -1);
  }
  return `${shown}\u2026`;
}

/**
 * Set `ctx.font` to the largest size down to `minSize` at which `text` fits
 * `maxWidth`, and return the text -- ellipsised only if even the smallest size
 * overflows. A real card sets a long attack name smaller rather than cutting
 * it, so a name only loses characters once it has run out of shrink.
 */
function fitTextShrink(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
  maxSize: number,
  minSize: number,
  font: (size: number) => string,
): string {
  let size = maxSize;
  ctx.font = font(size);
  const step = maxSize * 0.04;
  while (size > minSize && ctx.measureText(text).width > maxWidth) {
    size = Math.max(minSize, size - step);
    ctx.font = font(size);
  }
  return fitText(ctx, text, maxWidth);
}

/**
 * Break `text` into at most `maxLines` lines that each fit `maxWidth`, putting
 * an ellipsis on the last one if the text runs on. A card's box is a fixed
 * size, so there is nowhere for an overflowing effect line to go.
 */
function wrapLines(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
  maxLines: number,
): string[] {
  const words = text.split(/\s+/).filter(Boolean);
  const lines: string[] = [];
  let line = '';
  for (let i = 0; i < words.length; i++) {
    const next = line ? `${line} ${words[i]}` : words[i];
    if (!line || ctx.measureText(next).width <= maxWidth) {
      line = next;
    } else if (lines.length === maxLines - 1) {
      // The last line we are allowed: ellipsise everything still unplaced.
      return [...lines, fitText(ctx, [line, ...words.slice(i)].join(' '), maxWidth)];
    } else {
      lines.push(line);
      line = words[i];
    }
  }
  if (line) lines.push(line);
  return lines;
}

/**
 * The name band above the art: a stage chip and the card's name on the left,
 * its HP and type pip on the right -- the row a real card leads with.
 *
 * The HP number is derived from the frame's place in the roll, not from
 * anything the user typed. It is furniture, like the rarity pip: a card needs
 * a number there, and a derived one is at least the same on every render.
 */
function drawCardHeader(
  ctx: CanvasRenderingContext2D,
  m: StripMetrics,
  style: StripStyle,
  ink: string,
  cellX: number,
  cellY: number,
  index: number,
): void {
  if (m.header <= 0) return;
  const bandX = cellX + m.inset;
  const bandY = cellY + m.inset;
  const bandW = m.photoW;
  const midY = bandY + m.header / 2;
  const padX = m.photoW * 0.05;

  // The band carries the accent the way a real card's frame carries its type.
  ctx.save();
  ctx.fillStyle = withAlpha(style.accent, 0.2);
  roundRectPath(ctx, bandX, bandY, bandW, m.header, m.header * 0.2);
  ctx.fill();
  ctx.restore();

  let cursor = bandX + padX;
  const chipH = m.header * 0.34;
  const chipSize = chipH * 0.6;
  if (chipSize >= 5) {
    ctx.save();
    ctx.font = `800 ${chipSize}px "Inter", system-ui, sans-serif`;
    const chipW = ctx.measureText('BASIC').width + chipH * 0.9;
    ctx.fillStyle = withAlpha(ink, 0.2);
    roundRectPath(ctx, cursor, midY - chipH / 2, chipW, chipH, chipH / 2);
    ctx.fill();
    ctx.textBaseline = 'middle';
    ctx.textAlign = 'center';
    ctx.fillStyle = withAlpha(ink, 0.82);
    ctx.fillText('BASIC', cursor + chipW / 2, midY);
    ctx.restore();
    cursor += chipW + padX * 0.7;
  }

  const pipR = m.header * 0.17;
  const hpSize = m.header * 0.3;
  let hpW = 0;
  if (hpSize >= 5) {
    ctx.save();
    ctx.font = `800 ${hpSize}px "Inter", system-ui, sans-serif`;
    const hp = `${50 + (index + 1) * 10} HP`;
    // Reserve the widest digits rather than this card's own. Inter's figures
    // are proportional, so measuring "60 HP" and "70 HP" gives two different
    // answers and the name beside them would wrap differently card to card.
    hpW = ctx.measureText('00 HP').width;
    ctx.textBaseline = 'middle';
    ctx.textAlign = 'right';
    ctx.fillStyle = withAlpha(ink, 0.88);
    ctx.fillText(hp, bandX + bandW - padX - pipR * 2.5, midY);
    ctx.restore();
  }

  const nameSize = m.header * 0.4;
  if (nameSize >= 5) {
    ctx.save();
    ctx.textBaseline = 'middle';
    ctx.textAlign = 'left';
    ctx.font = `800 ${nameSize}px "Bricolage Grotesque", "Inter", system-ui, sans-serif`;
    ctx.fillStyle = withAlpha(ink, 0.95);
    const name = `FRAME ${String(index + 1).padStart(2, '0')}`;
    const room = bandX + bandW - padX - pipR * 2.7 - hpW - padX * 0.5 - cursor;
    ctx.fillText(fitText(ctx, name, room), cursor, midY);
    ctx.restore();
  }

  // Type pip: a filled disc, distinct from the diamond used for rarity below.
  ctx.save();
  ctx.fillStyle = withAlpha(style.accent, 0.95);
  ctx.beginPath();
  ctx.arc(bandX + bandW - padX - pipR, midY, pipR, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(0, 0, 0, 0.32)';
  ctx.lineWidth = Math.max(1, m.cellW * 0.003);
  ctx.stroke();
  ctx.restore();
}

/**
 * A gold keyline around the illustration, the way a card frames its art. The
 * gold is the stock's own darker tone, so the window belongs to the border.
 */
function drawCardWindow(
  ctx: CanvasRenderingContext2D,
  m: StripMetrics,
  x: number,
  y: number,
  radius: number,
): void {
  ctx.save();
  ctx.strokeStyle = withAlpha(CARD_STOCK_DARK, 0.95);
  ctx.lineWidth = Math.max(1, m.cellW * 0.014);
  roundRectPath(ctx, x, y, m.photoW, m.photoH, radius);
  ctx.stroke();

  const lip = Math.max(1, m.cellW * 0.004);
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.26)';
  ctx.lineWidth = lip;
  roundRectPath(
    ctx,
    x + lip * 1.5,
    y + lip * 1.5,
    m.photoW - lip * 3,
    m.photoH - lip * 3,
    Math.max(0, radius - lip),
  );
  ctx.stroke();
  ctx.restore();
}

/**
 * The box under the art: the attack row, the effect line, and the fine print a
 * collector reads along the bottom.
 *
 * The skill's name is the user's (`style.cardSkill`); its damage is derived
 * from the frame index, the same furniture as the HP in the band above.
 */
function drawCardTextBox(
  ctx: CanvasRenderingContext2D,
  m: StripMetrics,
  style: StripStyle,
  ink: string,
  cellX: number,
  cellY: number,
  index: number,
): void {
  const top = cellY + m.inset + m.header + m.photoH;
  const height = m.cardH - m.inset - (m.inset + m.header + m.photoH);
  if (height <= 0) return;

  const padX = m.photoW * 0.05;
  const left = cellX + m.inset + padX;
  const right = cellX + m.inset + m.photoW - padX;
  const inner = right - left;

  // Attack row: what the move costs, what it is called, what it hits for.
  const attackY = top + height * 0.25;
  const nameSize = height * 0.185;
  const costR = nameSize * 0.32;
  if (nameSize >= 5) {
    ctx.save();
    ctx.lineWidth = Math.max(1, m.cellW * 0.0025);
    ctx.strokeStyle = 'rgba(0, 0, 0, 0.32)';
    for (let p = 0; p < 2; p++) {
      ctx.beginPath();
      ctx.arc(left + costR + p * costR * 2.3, attackY, costR, 0, Math.PI * 2);
      ctx.fillStyle = p === 0 ? withAlpha(style.accent, 0.95) : withAlpha(ink, 0.22);
      ctx.fill();
      ctx.stroke();
    }
    ctx.restore();

    ctx.save();
    ctx.textBaseline = 'middle';
    ctx.font = `800 ${nameSize * 1.12}px "Bricolage Grotesque", "Inter", system-ui, sans-serif`;
    const damage = `${(index + 1) * 10}`;
    const damageW = ctx.measureText('00').width;
    ctx.textAlign = 'right';
    ctx.fillStyle = withAlpha(ink, 0.95);
    ctx.fillText(damage, right, attackY);

    const nameLeft = left + costR * 4.25;
    ctx.textAlign = 'left';
    ctx.fillStyle = withAlpha(ink, 0.9);
    const skill = style.cardSkill?.trim() || DEFAULT_CARD_SKILL;
    const skillRoom = right - damageW - padX * 0.6 - nameLeft;
    const shown = fitTextShrink(
      ctx,
      skill,
      skillRoom,
      nameSize,
      nameSize * 0.72,
      (size) => `700 ${size}px "Inter", system-ui, sans-serif`,
    );
    ctx.fillText(shown, nameLeft, attackY);
    ctx.restore();
  }

  // Effect line, or a rule where the card has none. Nothing is invented here --
  // an empty caption prints a rule rather than words the user never wrote onto
  // their own strip.
  const effectY = top + height * 0.55;
  const effectSize = height * 0.135;
  const caption = style.caption.trim();
  if (caption && effectSize >= 5) {
    ctx.save();
    ctx.textBaseline = 'middle';
    ctx.textAlign = 'left';
    ctx.font = `italic 400 ${effectSize}px "Inter", system-ui, sans-serif`;
    ctx.fillStyle = withAlpha(ink, 0.62);
    const lines = wrapLines(ctx, caption, inner, 2);
    const leading = effectSize * 1.2;
    const firstY = effectY - ((lines.length - 1) * leading) / 2;
    lines.forEach((text, n) => ctx.fillText(text, left, firstY + n * leading));
    ctx.restore();
  } else {
    ctx.save();
    ctx.strokeStyle = withAlpha(ink, 0.16);
    ctx.lineWidth = Math.max(1, m.cellW * 0.003);
    ctx.beginPath();
    ctx.moveTo(left, effectY);
    ctx.lineTo(right, effectY);
    ctx.stroke();
    ctx.restore();
  }

  // Bottom fine print.
  const fineY = top + height * 0.86;
  const fineSize = height * 0.14;
  if (fineSize < 5) return;
  const pip = fineSize * 0.62;

  ctx.save();
  ctx.textBaseline = 'middle';

  const numberText = `${String(index + 1).padStart(2, '0')}/${String(m.cols * m.rows).padStart(2, '0')}`;
  ctx.font = `700 ${fineSize}px "Inter", system-ui, sans-serif`;
  const numberW = ctx.measureText('00/00').width;

  ctx.textAlign = 'left';
  ctx.fillStyle = withAlpha(ink, 0.55);
  const setName = (style.title.trim() || 'MAKE A MOMENT').toUpperCase();
  ctx.fillText(fitText(ctx, setName, inner - numberW - pip * 2.0), left, fineY);

  ctx.textAlign = 'right';
  ctx.fillStyle = withAlpha(style.accent, 0.95);
  ctx.fillText(numberText, right - pip * 1.8, fineY);
  ctx.restore();

  // Rarity pip: a diamond, so it never reads as the round type pip up top.
  ctx.save();
  ctx.translate(right - pip * 0.5, fineY);
  ctx.rotate(Math.PI / 4);
  ctx.fillStyle = withAlpha(style.accent, 0.9);
  ctx.fillRect(-pip / 2, -pip / 2, pip, pip);
  ctx.restore();
}

function drawFooter(
  ctx: CanvasRenderingContext2D,
  m: StripMetrics,
  style: StripStyle,
  ink: string,
  date: Date,
): void {
  const centerX = m.width / 2;
  const unit = m.width * 0.01;

  const logoH = style.showLogo ? unit * 4.7 : 0;
  const logoGap = style.showLogo ? m.width * 0.016 : 0;
  const titleSize = m.width * 0.042;
  const captionSize = m.width * 0.028;
  const dateSize = m.width * 0.023;

  const contentH =
    logoH +
    logoGap +
    (style.title.trim() ? titleSize * 1.05 : 0) +
    (footerShowsCaption(style) ? captionSize * 1.15 : 0) +
    (style.showDate ? dateSize * 1.4 : 0);

  // Centre the block in the footer band rather than hanging it off the top, so
  // any combination of title/caption/date stays visually balanced.
  let cursorY = m.height - m.footer + (m.footer - contentH) / 2;

  if (style.showLogo) {
    // A small three-bar mark — a strip, abstracted.
    const barW = unit * 5.4;
    const barH = unit * 1.15;
    const gap = unit * 0.62;
    const colors = [ink, style.accent, ink];
    for (let i = 0; i < 3; i++) {
      ctx.fillStyle = colors[i];
      ctx.globalAlpha = i === 1 ? 1 : 0.85;
      roundRectPath(ctx, centerX - barW / 2, cursorY + i * (barH + gap), barW, barH, barH / 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
    cursorY += logoH + logoGap;
  }

  ctx.textAlign = 'center';
  ctx.textBaseline = 'top';

  if (style.title.trim()) {
    ctx.fillStyle = ink;
    ctx.font = `800 ${titleSize}px "Bricolage Grotesque", "Inter", system-ui, sans-serif`;
    drawSpacedText(ctx, style.title, centerX, cursorY, titleSize * 0.1, 'center');
    cursorY += titleSize * 1.05;
  }

  if (footerShowsCaption(style)) {
    ctx.fillStyle = withAlpha(ink, 0.72);
    ctx.font = `500 ${captionSize}px "Inter", system-ui, sans-serif`;
    drawSpacedText(ctx, style.caption, centerX, cursorY, captionSize * 0.02, 'center');
    cursorY += captionSize * 1.15;
  }

  if (style.showDate) {
    ctx.fillStyle = withAlpha(ink, 0.55);
    ctx.font = `500 ${dateSize}px "Inter", system-ui, sans-serif`;
    drawSpacedText(
      ctx,
      formatDate(date),
      centerX,
      cursorY + dateSize * 0.2,
      dateSize * 0.14,
      'center',
    );
  }

  ctx.textBaseline = 'alphabetic';
}

function drawTextItem(ctx: CanvasRenderingContext2D, item: StripTextItem, m: StripMetrics): void {
  const size = item.size * m.width;
  const lines = item.text.split('\n');
  ctx.save();
  ctx.translate(item.x * m.width, item.y * m.height);
  ctx.rotate(item.rotation);
  ctx.fillStyle = item.color;
  ctx.font = `700 ${size}px ${item.fontFamily}`;
  ctx.textAlign = item.align;
  ctx.textBaseline = 'middle';
  const lineHeight = size * 1.15;
  const startY = -((lines.length - 1) * lineHeight) / 2;
  lines.forEach((line, i) => {
    drawSpacedText(ctx, line, 0, startY + i * lineHeight, item.letterSpacing * size, item.align);
  });
  ctx.restore();
}

/**
 * Canvas letter-spacing is still patchy across browsers, so glyphs are placed by
 * hand. Slower, but identical everywhere — which matters when the same code path
 * produces the downloaded PNG.
 */
export function drawSpacedText(
  ctx: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  spacing: number,
  align: CanvasTextAlign,
): void {
  if (!text) return;
  if (Math.abs(spacing) < 0.01) {
    ctx.textAlign = align;
    ctx.fillText(text, x, y);
    return;
  }

  const chars = Array.from(text);
  let total = 0;
  for (const ch of chars) total += ctx.measureText(ch).width + spacing;
  total -= spacing;

  let cursor = x;
  if (align === 'center') cursor = x - total / 2;
  else if (align === 'right') cursor = x - total;

  const previousAlign = ctx.textAlign;
  ctx.textAlign = 'left';
  for (const ch of chars) {
    ctx.fillText(ch, cursor, y);
    cursor += ctx.measureText(ch).width + spacing;
  }
  ctx.textAlign = previousAlign;
}

/** `object-fit: cover` for canvas. */
export function drawCover(
  ctx: CanvasRenderingContext2D,
  image: CanvasImageSource,
  x: number,
  y: number,
  w: number,
  h: number,
): void {
  const size = sourceSize(image);
  if (!size) return;
  const srcAspect = size.width / size.height;
  const dstAspect = w / h;
  let sw = size.width;
  let sh = size.height;
  if (srcAspect > dstAspect) sw = size.height * dstAspect;
  else sh = size.width / dstAspect;
  const sx = (size.width - sw) / 2;
  const sy = (size.height - sh) / 2;
  try {
    ctx.drawImage(image, sx, sy, sw, sh, x, y, w, h);
  } catch {
    /* a not-yet-decoded image; the next render will catch it */
  }
}

function sourceSize(image: CanvasImageSource): { width: number; height: number } | null {
  if (typeof HTMLImageElement !== 'undefined' && image instanceof HTMLImageElement) {
    return { width: image.naturalWidth, height: image.naturalHeight };
  }
  if (typeof HTMLCanvasElement !== 'undefined' && image instanceof HTMLCanvasElement) {
    return { width: image.width, height: image.height };
  }
  if (typeof HTMLVideoElement !== 'undefined' && image instanceof HTMLVideoElement) {
    return { width: image.videoWidth, height: image.videoHeight };
  }
  if (typeof ImageBitmap !== 'undefined' && image instanceof ImageBitmap) {
    return { width: image.width, height: image.height };
  }
  return null;
}

export function roundRectPath(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  radius: number,
): void {
  const r = Math.max(0, Math.min(radius, Math.min(w, h) / 2));
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.arcTo(x + w, y, x + w, y + r, r);
  ctx.lineTo(x + w, y + h - r);
  ctx.arcTo(x + w, y + h, x + w - r, y + h, r);
  ctx.lineTo(x + r, y + h);
  ctx.arcTo(x, y + h, x, y + h - r, r);
  ctx.lineTo(x, y + r);
  ctx.arcTo(x, y, x + r, y, r);
  ctx.closePath();
}

export function formatDate(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}.${m}.${d}`;
}

/** Picks near-black or near-white text depending on what the background can carry. */
export function readableInk(background: string): string {
  const rgb = parseColor(background);
  if (!rgb) return '#16151A';
  const [r, g, b] = rgb.map((c) => {
    const s = c / 255;
    return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
  });
  const luminance = 0.2126 * r + 0.7152 * g + 0.0722 * b;
  return luminance > 0.42 ? '#16151A' : '#FBF7F2';
}

export function withAlpha(hex: string, alpha: number): string {
  const rgb = parseColor(hex);
  if (!rgb) return hex;
  return `rgba(${rgb[0]}, ${rgb[1]}, ${rgb[2]}, ${alpha})`;
}

function parseColor(value: string): [number, number, number] | null {
  const hex = value.trim();
  if (!hex.startsWith('#')) return null;
  const body = hex.slice(1);
  if (body.length === 3) {
    return [
      parseInt(body[0] + body[0], 16),
      parseInt(body[1] + body[1], 16),
      parseInt(body[2] + body[2], 16),
    ];
  }
  if (body.length >= 6) {
    return [
      parseInt(body.slice(0, 2), 16),
      parseInt(body.slice(2, 4), 16),
      parseInt(body.slice(4, 6), 16),
    ];
  }
  return null;
}
