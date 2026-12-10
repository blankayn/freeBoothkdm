import type { StripStyle, StripTextItem } from '../../types/photobooth';
import type { StickerLayer } from '../../types/stickers';
import { LAYOUT_BY_ID } from './stripLayouts';
import {
  CARD_BORDER_PX,
  CARD_FACE_PAD_X,
  CARD_PHOTO_H,
  CARD_PHOTO_TOP,
  CARD_SPEC_H,
  CARD_SPEC_W,
} from './cardPalettes';
import { renderTradingCardCell } from './cardRenderer';
import {
  drawThemeBackdrop,
  drawThemeFooterOrnament,
  drawThemeFrameAfter,
  drawThemeFrameBefore,
} from './themeArtwork';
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
  /** Full width of a cell, including the mount on polaroid/card layouts. */
  cellW: number;
  /** Full height of a cell, including the chin on polaroid/card layouts. */
  cardH: number;
  /** Horizontal margin from cell edge to photo window. */
  inset: number;
  /** Room above the photo inside the cell (beyond inset). */
  header: number;
  photoW: number;
  photoH: number;
  footer: number;
  cols: number;
  rows: number;
  mounted: boolean;
}

function footerShowsCaption(style: StripStyle): boolean {
  const layout = LAYOUT_BY_ID[style.layout];
  return (
    !!style.caption.trim() &&
    layout.cellChrome !== 'card' &&
    style.layout !== 'polaroid'
  );
}

/** Height the footer needs for whatever is switched on, in strip pixels. */
function footerContentHeight(style: StripStyle, width: number): number {
  if (LAYOUT_BY_ID[style.layout].standalone) return 0;
  if (style.layout === 'minimal') {
    return style.title.trim() || style.showDate ? width * 0.085 : 0;
  }
  let h = 0;
  if (style.showLogo) h += width * 0.047 + width * 0.016;
  if (style.title.trim()) h += width * 0.042 * 1.05;
  if (footerShowsCaption(style)) h += width * 0.028 * 1.15;
  if (style.showDate) h += width * 0.023 * 1.4;
  return h;
}

/** Geometry only — the editor, booth rail, and live preview all derive from this. */
export function measureStrip(style: StripStyle, width: number): StripMetrics {
  const layout = LAYOUT_BY_ID[style.layout];
  const cols = layout.columns;
  const rows = layout.rows;
  const isCard = layout.cellChrome === 'card';
  const standalone = !!layout.standalone;
  const pad = standalone ? 0 : Math.max(2, style.gutter * width);
  const mounted = !!layout.perCellFooter || isCard;

  const cellW = standalone ? width : (width - pad * (cols + 1)) / cols;

  let inset: number;
  let header: number;
  let photoW: number;
  let photoH: number;
  let cardH: number;

  if (isCard) {
    // Exact 630 x 880 collector card geometry so StripPreview, BoothStrip,
    // PhotoStripPreview, and PhotoExporter all hit the exact 4:3 window.
    const s = cellW / CARD_SPEC_W;
    inset = (CARD_BORDER_PX + CARD_FACE_PAD_X) * s;
    photoW = cellW - inset * 2;
    photoH = CARD_PHOTO_H * s;
    header = CARD_PHOTO_TOP * s - inset;
    cardH = CARD_SPEC_H * s;
  } else {
    inset = mounted ? cellW * 0.058 : 0;
    photoW = cellW - inset * 2;
    photoH = photoW / layout.cellAspect;
    const chinExtra = (layout.perCellFooter ?? 0) * photoH;
    header = mounted ? (layout.perCellHeader ?? 0) * photoH : 0;
    cardH = mounted ? inset * 2 + header + photoH + chinExtra : photoH;
  }

  const footer = standalone
    ? 0
    : Math.max(pad * layout.footerScale, footerContentHeight(style, width) + pad * 0.78);

  const height = standalone ? cardH : pad + rows * cardH + (rows - 1) * pad + footer;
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
 * Which roll slot a cell prints.
 *
 * Cell and slot are identical when a layout has one cell per shot. On a
 * single-card layout every slot targets cell 0, so it prints the last filled
 * take.
 */
export function slotForCell(filled: readonly unknown[], cell: number, cellCount: number): number {
  if (filled.length <= cellCount || cell < cellCount - 1) return cell;
  let slot = cell;
  for (let i = cell; i < filled.length; i++) if (filled[i]) slot = i;
  return slot;
}

/**
 * Draws a complete photo strip or trading card at any resolution.
 *
 * Everything scales cleanly from `width` so the chooser preview, booth rail,
 * editor stage, and high-res PNG export share one exact code path.
 */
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
  const polaroid = style.layout === 'polaroid';
  const minimal = style.layout === 'minimal';
  const standalone = !!layout.standalone;

  ctx.clearRect(0, 0, m.width, m.height);

  // Outer strip stock (omitted for standalone single trading card)
  if (!standalone) {
    drawStripStock(ctx, m, style, ink, card);
  }

  const photoRadius = polaroid ? m.cellW * 0.008 : style.photoRadius * width;
  const cellCount = m.cols * m.rows;

  for (let i = 0; i < cellCount; i++) {
    const slot = slotForCell(photos, i, cellCount);
    const col = i % m.cols;
    const row = Math.floor(i / m.cols);
    const cellX = m.pad + col * (m.cellW + m.pad);
    const cellY = m.pad + row * (m.cardH + m.pad);
    const x = cellX + m.inset;
    const y = cellY + m.inset + m.header;

    if (card) {
      renderTradingCardCell({
        ctx,
        cellX,
        cellY,
        cellW: m.cellW,
        photo: photos[slot] ?? null,
        style,
        date,
        index: i,
        total: cellCount,
        dropShadow: !standalone,
        drawCover,
        roundRectPath,
        formatDate,
      });
      continue;
    }

    if (polaroid) {
      drawPolaroidMount(ctx, m, cellX, cellY);
    } else {
      drawThemeFrameBefore(ctx, x, y, m.photoW, m.photoH, photoRadius, style, roundRectPath);
    }

    // Photo aperture clip & draw
    ctx.save();
    roundRectPath(ctx, x, y, m.photoW, m.photoH, photoRadius);
    ctx.clip();

    if (duo) {
      const seam = Math.max(1.5, m.photoW * 0.008);
      const halfW = (m.photoW - seam) / 2;
      const photo = photos[slot];
      if (photo) {
        drawCover(ctx, photo, x, y, halfW, m.photoH);
      } else {
        drawEmptyAperture(ctx, x, y, halfW, m.photoH, ink, false, `L${i + 1}`);
      }

      // Crisp split divider seam between You & Partner
      ctx.fillStyle = style.background;
      ctx.fillRect(x + halfW, y, seam, m.photoH);

      const partner = partnerPhotos?.[slot] ?? null;
      if (partner) {
        drawCover(ctx, partner, x + halfW + seam, y, halfW, m.photoH);
      } else {
        drawEmptyAperture(ctx, x + halfW + seam, y, halfW, m.photoH, ink, false, `R${i + 1}`);
      }
    } else {
      const photo = photos[slot];
      if (photo) {
        drawCover(ctx, photo, x, y, m.photoW, m.photoH);
      } else {
        drawEmptyAperture(ctx, x, y, m.photoW, m.photoH, ink, polaroid, String(i + 1).padStart(2, '0'));
      }
    }

    // Authentic recessed emulsion well on Polaroids; refined subtle inner rim elsewhere
    if (polaroid) {
      drawPolaroidEmulsionFinish(ctx, x, y, m.photoW, m.photoH);
    } else {
      drawApertureInnerRim(ctx, x, y, m.photoW, m.photoH, photoRadius, ink);
    }

    ctx.restore();

    // Optional user photo border
    if (style.borderWidth > 0) {
      ctx.save();
      ctx.strokeStyle = polaroid ? 'rgba(22,21,26,0.14)' : style.frameColor;
      ctx.lineWidth = style.borderWidth * width;
      roundRectPath(ctx, x, y, m.photoW, m.photoH, photoRadius);
      ctx.stroke();
      ctx.restore();
    } else if (polaroid) {
      // Crisp 3D outer lip on Polaroid window well
      drawPolaroidWindowLip(ctx, x, y, m.photoW, m.photoH, photoRadius);
    }

    // Layout-specific editorial chrome
    if (polaroid) {
      drawPolaroidChin(ctx, m, style, date, cellX, cellY, i, cellCount);
    } else {
      drawThemeFrameAfter(ctx, x, y, m.photoW, m.photoH, photoRadius, style, i, roundRectPath, withAlpha);
      if (duo) {
        drawDuoSeamAccent(ctx, x, y, m.photoW, m.photoH, style.accent, style.background, i);
      } else if (style.layout === 'classic' && style.themePattern !== 'film') {
        drawClassicEdgeStamp(ctx, m, ink, cellY, i);
      } else if (style.layout === 'grid') {
        drawGridCornerIndex(ctx, x, y, m.photoW, m.photoH, ink, i);
      } else if (minimal) {
        // Ultra-clean hairline around Swiss minimal frames
        ctx.save();
        ctx.strokeStyle = withAlpha(ink, 0.12);
        ctx.lineWidth = Math.max(0.75, width * 0.0014);
        roundRectPath(ctx, x, y, m.photoW, m.photoH, photoRadius);
        ctx.stroke();
        ctx.restore();
      }
    }
  }

  // Uncut trading-card press-sheet registration marks in the margin
  if (card && !standalone) {
    drawPressSheetMarks(ctx, m, ink);
  }

  if (!standalone) {
    if (minimal) {
      drawMinimalFooter(ctx, m, style, ink, date);
    } else {
      drawFooter(ctx, m, style, ink, date, card);
    }
    drawThemeFooterOrnament(ctx, m, style, ink, roundRectPath, withAlpha);
  }

  // Text and stickers sit above everything, in strip-normalised space.
  for (const item of texts) drawTextItem(ctx, item, m);
  stickerRenderer.draw(ctx, stickers, m.width, m.height, { showChrome: false });

  return m;
}

/* --- Tactile strip stock & layout chrome --------------------------------- */

function drawStripStock(
  ctx: CanvasRenderingContext2D,
  m: StripMetrics,
  style: StripStyle,
  ink: string,
  isCardSheet: boolean,
): void {
  const r = style.cornerRadius * m.width;

  ctx.save();
  roundRectPath(ctx, 0, 0, m.width, m.height, r);
  if (style.backgroundAlt) {
    const gradient = ctx.createLinearGradient(0, 0, 0, m.height);
    gradient.addColorStop(0, style.background);
    gradient.addColorStop(1, style.backgroundAlt);
    ctx.fillStyle = gradient;
  } else {
    ctx.fillStyle = style.background;
  }
  ctx.fill();
  ctx.clip();

  // Subtle satin photographic paper sheen from above
  const isDark = ink === '#FBF7F2';
  const sheen = ctx.createRadialGradient(
    m.width * 0.5,
    0,
    0,
    m.width * 0.5,
    0,
    Math.max(m.width, m.height * 0.45),
  );
  sheen.addColorStop(0, isDark ? 'rgba(255, 255, 255, 0.045)' : 'rgba(255, 255, 255, 0.35)');
  sheen.addColorStop(1, 'rgba(255, 255, 255, 0)');
  ctx.fillStyle = sheen;
  ctx.fillRect(0, 0, m.width, m.height);

  // Signature graphic theme backdrop (film sprockets, gingham, checker, cosmos, etc.)
  drawThemeBackdrop(ctx, m, style, ink, roundRectPath, withAlpha);

  // Subtle diagonal press-sheet texture behind 4 trading cards when no pattern overrides it
  if (isCardSheet && (!style.themePattern || style.themePattern === 'none')) {
    ctx.strokeStyle = withAlpha(ink, isDark ? 0.025 : 0.03);
    ctx.lineWidth = Math.max(1, m.width * 0.0012);
    const step = Math.max(8, m.width * 0.018);
    ctx.beginPath();
    for (let d = -m.height; d < m.width + m.height; d += step) {
      ctx.moveTo(d, 0);
      ctx.lineTo(d - m.height, m.height);
    }
    ctx.stroke();
  }

  ctx.restore();

  // Delicate inner stock edge hairline so pale strips stay crisp against light pages
  ctx.save();
  ctx.strokeStyle = withAlpha(ink, isDark ? 0.1 : 0.08);
  ctx.lineWidth = Math.max(1, m.width * 0.0018);
  roundRectPath(ctx, 0.75, 0.75, m.width - 1.5, m.height - 1.5, Math.max(0, r - 0.75));
  ctx.stroke();
  ctx.restore();
}

/** Authentic Polaroid SX-70 / 600 glossy instant-film physical card mount. */
function drawPolaroidMount(
  ctx: CanvasRenderingContext2D,
  m: StripMetrics,
  cellX: number,
  cellY: number,
): void {
  const r = m.cellW * 0.018;

  ctx.save();
  ctx.shadowColor = 'rgba(18, 16, 22, 0.22)';
  ctx.shadowBlur = m.cellW * 0.042;
  ctx.shadowOffsetY = m.cellW * 0.014;
  const stock = ctx.createLinearGradient(cellX, cellY, cellX, cellY + m.cardH);
  stock.addColorStop(0, '#FDFCF9');
  stock.addColorStop(0.55, '#FAF8F3');
  stock.addColorStop(1, '#F2EEE5');
  ctx.fillStyle = stock;
  roundRectPath(ctx, cellX, cellY, m.cellW, m.cardH, r);
  ctx.fill();
  ctx.restore();

  // Tactile specular top/left bevel & subtle bottom edge shade on instant plastic
  ctx.save();
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.92)';
  ctx.lineWidth = Math.max(1, m.cellW * 0.003);
  roundRectPath(ctx, cellX + 0.5, cellY + 0.5, m.cellW - 1, m.cardH - 1, r);
  ctx.stroke();

  ctx.strokeStyle = 'rgba(22, 21, 26, 0.09)';
  ctx.lineWidth = Math.max(0.8, m.cellW * 0.0022);
  roundRectPath(ctx, cellX, cellY, m.cellW, m.cardH, r);
  ctx.stroke();
  ctx.restore();
}

/** Recessed dark inner edge shadow + subtle glossy diagonal reflection inside a Polaroid photo. */
function drawPolaroidEmulsionFinish(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
): void {
  const depth = Math.max(3, w * 0.022);
  const topShadow = ctx.createLinearGradient(x, y, x, y + depth);
  topShadow.addColorStop(0, 'rgba(0, 0, 0, 0.22)');
  topShadow.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = topShadow;
  ctx.fillRect(x, y, w, depth);

  const leftShadow = ctx.createLinearGradient(x, y, x + depth * 0.75, y);
  leftShadow.addColorStop(0, 'rgba(0, 0, 0, 0.14)');
  leftShadow.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = leftShadow;
  ctx.fillRect(x, y, depth * 0.75, h);

  // Subtle instant-film specular gloss streak
  const gloss = ctx.createLinearGradient(x, y + h, x + w, y);
  gloss.addColorStop(0, 'rgba(255, 255, 255, 0)');
  gloss.addColorStop(0.45, 'rgba(255, 255, 255, 0)');
  gloss.addColorStop(0.52, 'rgba(255, 255, 255, 0.075)');
  gloss.addColorStop(0.6, 'rgba(255, 255, 255, 0)');
  gloss.addColorStop(1, 'rgba(255, 255, 255, 0)');
  ctx.fillStyle = gloss;
  ctx.fillRect(x, y, w, h);
}

function drawPolaroidWindowLip(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
): void {
  ctx.save();
  ctx.strokeStyle = 'rgba(22, 21, 26, 0.16)';
  ctx.lineWidth = Math.max(0.8, w * 0.003);
  roundRectPath(ctx, x, y, w, h, r);
  ctx.stroke();

  // Bright lower-right catch-light lip of the die-cut Polaroid mat
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.85)';
  ctx.lineWidth = Math.max(0.8, w * 0.0028);
  ctx.beginPath();
  ctx.moveTo(x + r, y + h + 0.75);
  ctx.lineTo(x + w - r, y + h + 0.75);
  ctx.stroke();
  ctx.restore();
}

/** Handwritten instant-film chin detail: subtle frame tag or caption in Caveat script. */
function drawPolaroidChin(
  ctx: CanvasRenderingContext2D,
  m: StripMetrics,
  style: StripStyle,
  date: Date,
  cellX: number,
  cellY: number,
  index: number,
  total: number,
): void {
  const chinTop = cellY + m.inset + m.photoH;
  const chinH = m.cardH - (m.inset + m.photoH);
  const midY = chinTop + chinH * 0.52;
  const left = cellX + m.inset;
  const right = cellX + m.cellW - m.inset;

  const caption = style.caption.trim();
  const isLast = index === total - 1;
  const handSize = Math.max(7, chinH * 0.42);
  const stampSize = Math.max(5.5, chinH * 0.22);

  ctx.save();
  if (isLast && caption) {
    // Handwritten marker caption centered on the final Polaroid chin
    ctx.fillStyle = 'rgba(42, 37, 32, 0.78)';
    ctx.font = `600 ${handSize}px "Caveat", "Bradley Hand", cursive`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(fitText(ctx, caption, m.photoW * 0.92), cellX + m.cellW / 2, midY);
  } else {
    // Crisp archival stamp: frame index left, date right on last frame
    ctx.fillStyle = 'rgba(42, 37, 32, 0.42)';
    ctx.font = `600 ${handSize * 0.88}px "Caveat", "Bradley Hand", cursive`;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText(`#${String(index + 1).padStart(2, '0')}`, left + 2, midY);

    if (style.showDate && isLast) {
      ctx.fillStyle = 'rgba(42, 37, 32, 0.34)';
      ctx.font = `600 ${stampSize}px "SFMono-Regular", "Consolas", monospace`;
      ctx.textAlign = 'right';
      ctx.fillText(formatDate(date), right - 2, midY + 0.5);
    }
  }
  ctx.restore();
}

/** Subtle darkroom margin frame numbers along the edge of Classic strips. */
function drawClassicEdgeStamp(
  ctx: CanvasRenderingContext2D,
  m: StripMetrics,
  ink: string,
  cellY: number,
  index: number,
): void {
  if (m.pad < 10) return;
  const size = Math.min(m.pad * 0.42, m.width * 0.022);
  if (size < 4.5) return;

  ctx.save();
  ctx.fillStyle = withAlpha(ink, 0.32);
  ctx.font = `700 ${size}px "SFMono-Regular", "Consolas", monospace`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  // Rotated micro frame counter in the left margin rail
  ctx.save();
  ctx.translate(m.pad * 0.5, cellY + m.cardH * 0.5);
  ctx.rotate(-Math.PI / 2);
  ctx.fillText(`0${index + 1}A`, 0, 0);
  ctx.restore();

  // Matching tiny registration tick on the right margin rail
  ctx.strokeStyle = withAlpha(ink, 0.22);
  ctx.lineWidth = Math.max(0.75, m.width * 0.0018);
  const rx = m.width - m.pad * 0.5;
  const ry = cellY + m.cardH * 0.5;
  const tick = Math.min(m.pad * 0.2, 4);
  ctx.beginPath();
  ctx.moveTo(rx - tick, ry);
  ctx.lineTo(rx + tick, ry);
  ctx.moveTo(rx, ry - tick);
  ctx.lineTo(rx, ry + tick);
  ctx.stroke();

  ctx.restore();
}

/** Contact-sheet micro index below each frame in the 2x2 Grid layout. */
function drawGridCornerIndex(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  ink: string,
  index: number,
): void {
  const size = w * 0.044;
  if (size < 5) return;
  ctx.save();
  ctx.fillStyle = withAlpha(ink, 0.42);
  ctx.font = `700 ${size}px "SFMono-Regular", "Consolas", monospace`;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
  ctx.fillText(`0${index + 1}`, x + 1, y + h + size * 0.32);
  ctx.restore();
}

/** Subtle paired-diptych accent pin centered on the vertical split seam of Duo cells. */
function drawDuoSeamAccent(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  accent: string,
  bg: string,
  index: number,
): void {
  const cx = x + w / 2;
  const cy = y + h - Math.max(7, h * 0.075);
  const r = Math.max(2.2, w * 0.02);
  if (r < 2) return;

  ctx.save();
  ctx.fillStyle = bg;
  ctx.beginPath();
  ctx.arc(cx, cy, r * 1.45, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = accent;
  ctx.beginPath();
  ctx.arc(cx, cy, r * 0.85, 0, Math.PI * 2);
  ctx.fill();

  // Tiny frame counter badge on the left edge
  if (index === 0 && w > 120) {
    const tagSize = Math.max(6, w * 0.026);
    ctx.font = `700 ${tagSize}px "Inter", system-ui, sans-serif`;
    ctx.fillStyle = 'rgba(255, 255, 255, 0.72)';
    ctx.textBaseline = 'top';
    ctx.textAlign = 'left';
    ctx.fillText('YOU', x + w * 0.03, y + h * 0.035);
    ctx.textAlign = 'right';
    ctx.fillText('THEM', x + w * 0.97, y + h * 0.035);
  }
  ctx.restore();
}

/** Printer's corner crop ticks & center crosshair on the 2x2 uncut card press sheet. */
function drawPressSheetMarks(ctx: CanvasRenderingContext2D, m: StripMetrics, ink: string): void {
  if (m.pad < 8) return;
  const arm = Math.min(m.pad * 0.42, m.width * 0.018);
  const inset = m.pad * 0.34;
  ctx.save();
  ctx.strokeStyle = withAlpha(ink, 0.28);
  ctx.lineWidth = Math.max(0.8, m.width * 0.0014);

  // Sheet corner crop brackets
  const corners: [number, number, number, number][] = [
    [inset, inset, 1, 1],
    [m.width - inset, inset, -1, 1],
    [inset, m.height - inset, 1, -1],
    [m.width - inset, m.height - inset, -1, -1],
  ];
  ctx.beginPath();
  for (const [cx, cy, dx, dy] of corners) {
    ctx.moveTo(cx + dx * arm, cy);
    ctx.lineTo(cx, cy);
    ctx.lineTo(cx, cy + dy * arm);
  }

  // Center gutter registration target between the four uncut cards
  const midX = m.width / 2;
  const midY = m.pad + m.cardH + m.pad / 2;
  const r = Math.min(m.pad * 0.22, m.width * 0.009);
  ctx.moveTo(midX - r * 1.6, midY);
  ctx.lineTo(midX + r * 1.6, midY);
  ctx.moveTo(midX, midY - r * 1.6);
  ctx.lineTo(midX, midY + r * 1.6);
  ctx.stroke();

  ctx.beginPath();
  ctx.arc(midX, midY, r * 0.72, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();
}

/** Studio viewfinder placeholder for empty photo slots (opaque so backdrop art stays strictly in the frame margins). */
function drawEmptyAperture(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  ink: string,
  mounted: boolean,
  label: string,
): void {
  const isDarkInk = ink === '#16151A';
  ctx.fillStyle = mounted ? '#EAE6DE' : isDarkInk ? '#EDE8E0' : '#22202B';
  ctx.fillRect(x, y, w, h);

  // Subtle corner framing brackets inside empty frame
  const bLen = Math.min(w, h) * 0.11;
  const bPad = Math.min(w, h) * 0.09;
  ctx.save();
  ctx.strokeStyle = mounted ? 'rgba(22, 21, 26, 0.16)' : withAlpha(ink, 0.18);
  ctx.lineWidth = Math.max(1, Math.min(w, h) * 0.007);
  ctx.beginPath();
  ctx.moveTo(x + bPad, y + bPad + bLen);
  ctx.lineTo(x + bPad, y + bPad);
  ctx.lineTo(x + bPad + bLen, y + bPad);

  ctx.moveTo(x + w - bPad - bLen, y + bPad);
  ctx.lineTo(x + w - bPad, y + bPad);
  ctx.lineTo(x + w - bPad, y + bPad + bLen);

  ctx.moveTo(x + bPad, y + h - bPad - bLen);
  ctx.lineTo(x + bPad, y + h - bPad);
  ctx.lineTo(x + bPad + bLen, y + h - bPad);

  ctx.moveTo(x + w - bPad - bLen, y + h - bPad);
  ctx.lineTo(x + w - bPad, y + h - bPad);
  ctx.lineTo(x + w - bPad, y + h - bPad - bLen);
  ctx.stroke();

  ctx.fillStyle = mounted ? 'rgba(22, 21, 26, 0.28)' : withAlpha(ink, 0.34);
  ctx.font = `700 ${Math.max(8, Math.min(w, h) * 0.1)}px "Bricolage Grotesque", "Inter", system-ui, sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(label, x + w / 2, y + h / 2);
  ctx.restore();
}

/** Delicate 1px inner keyline so bright/dark photos never melt into matching backgrounds. */
function drawApertureInnerRim(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  radius: number,
  ink: string,
): void {
  ctx.save();
  ctx.strokeStyle = withAlpha(ink, 0.11);
  ctx.lineWidth = Math.max(1, w * 0.003);
  roundRectPath(ctx, x + 0.5, y + 0.5, w - 1, h - 1, Math.max(0, radius - 0.5));
  ctx.stroke();
  ctx.restore();
}

/* --- Footers ------------------------------------------------------------- */

/** Swiss editorial colophon footer for the Minimal layout. */
function drawMinimalFooter(
  ctx: CanvasRenderingContext2D,
  m: StripMetrics,
  style: StripStyle,
  ink: string,
  date: Date,
): void {
  const top = m.height - m.footer;
  const padX = Math.max(m.pad, m.width * 0.032);
  const midY = top + m.footer * 0.54;
  const titleSize = Math.max(6, m.width * 0.029);
  const dateSize = Math.max(5.5, m.width * 0.024);

  ctx.save();
  ctx.strokeStyle = withAlpha(ink, 0.16);
  ctx.lineWidth = Math.max(0.75, m.width * 0.0018);
  ctx.beginPath();
  ctx.moveTo(padX, top + m.footer * 0.18);
  ctx.lineTo(m.width - padX, top + m.footer * 0.18);
  ctx.stroke();

  ctx.textBaseline = 'middle';
  if (style.title.trim()) {
    ctx.fillStyle = withAlpha(ink, 0.86);
    ctx.font = `700 ${titleSize}px "Bricolage Grotesque", "Inter", system-ui, sans-serif`;
    drawSpacedText(ctx, style.title.toUpperCase(), padX, midY, titleSize * 0.12, 'left');
  }
  if (style.showDate) {
    ctx.fillStyle = withAlpha(ink, 0.5);
    ctx.font = `600 ${dateSize}px "SFMono-Regular", "Consolas", monospace`;
    drawSpacedText(ctx, formatDate(date), m.width - padX, midY, dateSize * 0.06, 'right');
  }
  ctx.restore();
}

function drawFooter(
  ctx: CanvasRenderingContext2D,
  m: StripMetrics,
  style: StripStyle,
  ink: string,
  date: Date,
  isCardSheet: boolean,
): void {
  const centerX = m.width / 2;
  const unit = m.width * 0.01;
  const footerTop = m.height - m.footer;

  const logoH = style.showLogo ? unit * 4.7 : 0;
  const logoGap = style.showLogo ? m.width * 0.016 : 0;
  const titleSize = m.width * (isCardSheet ? 0.032 : 0.041);
  const captionSize = m.width * 0.027;
  const dateSize = m.width * (isCardSheet ? 0.019 : 0.022);

  const contentH =
    logoH +
    logoGap +
    (style.title.trim() ? titleSize * 1.05 : 0) +
    (footerShowsCaption(style) ? captionSize * 1.15 : 0) +
    (style.showDate ? dateSize * 1.4 : 0);

  // Subtle archival rule separating the frames from the footer placard
  if (m.footer > m.width * 0.08) {
    ctx.save();
    ctx.strokeStyle = withAlpha(ink, 0.12);
    ctx.lineWidth = Math.max(0.75, m.width * 0.0015);
    ctx.beginPath();
    ctx.moveTo(m.pad, footerTop + m.pad * 0.18);
    ctx.lineTo(m.width - m.pad, footerTop + m.pad * 0.18);
    ctx.stroke();
    ctx.restore();
  }

  const checkerLift = style.themePattern === 'checker' ? Math.min(m.pad * 0.72, m.width * 0.064) : 0;
  let cursorY = footerTop + (m.footer - checkerLift - contentH) / 2 + m.pad * 0.04;

  if (style.showLogo) {
    const barW = unit * 5.4;
    const barH = unit * 1.12;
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
    const label = isCardSheet ? `${style.title.toUpperCase()} — UNCUT EDITION` : style.title;
    drawSpacedText(ctx, label, centerX, cursorY, titleSize * 0.1, 'center');
    cursorY += titleSize * 1.08;
  }

  if (footerShowsCaption(style)) {
    ctx.fillStyle = withAlpha(ink, 0.72);
    ctx.font = `500 ${captionSize}px "Inter", system-ui, sans-serif`;
    drawSpacedText(ctx, style.caption, centerX, cursorY, captionSize * 0.02, 'center');
    cursorY += captionSize * 1.18;
  }

  if (style.showDate) {
    ctx.fillStyle = withAlpha(ink, 0.54);
    ctx.font = `600 ${dateSize}px "SFMono-Regular", "Consolas", monospace`;
    drawSpacedText(
      ctx,
      formatDate(date),
      centerX,
      cursorY + dateSize * 0.2,
      dateSize * 0.16,
      'center',
    );
  }

  ctx.textBaseline = 'alphabetic';
}

/* --- Text layers & utilities --------------------------------------------- */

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
 * Canvas letter-spacing is still patchy across browsers, so glyphs are placed by
 * hand. Identical across browsers — critical when the same path exports PNGs.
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
