import type { StripStyle } from '../../types/photobooth';
import {
  CARD_BORDER_PX,
  CARD_CONTENT_W,
  CARD_FACE_PAD_X,
  CARD_GAP_PX,
  CARD_HEADER_H,
  CARD_PALETTE_BY_ID,
  CARD_PHOTO_H,
  CARD_PHOTO_TOP,
  CARD_RADIUS_PX,
  CARD_SPEC_H,
  CARD_SPEC_W,
  type CardPalette,
} from './cardPalettes';
import {
  DEFAULT_CARD_FLAVOR,
  DEFAULT_CARD_MOVE2_NAME,
  DEFAULT_CARD_MOVE2_TAG,
  DEFAULT_CARD_MOVE2_TEXT,
  DEFAULT_CARD_SKILL,
  DEFAULT_CARD_SKILL_TEXT,
} from './stripLayouts';

export interface TradingCardRenderArgs {
  ctx: CanvasRenderingContext2D;
  cellX: number;
  cellY: number;
  cellW: number;
  photo: CanvasImageSource | null;
  style: StripStyle;
  date: Date;
  index: number;
  total: number;
  dropShadow: boolean;
  drawCover: (
    ctx: CanvasRenderingContext2D,
    image: CanvasImageSource,
    x: number,
    y: number,
    w: number,
    h: number,
  ) => void;
  roundRectPath: (
    ctx: CanvasRenderingContext2D,
    x: number,
    y: number,
    w: number,
    h: number,
    r: number,
  ) => void;
  formatDate: (date: Date) => string;
}

const FACE_X = CARD_BORDER_PX;
const FACE_Y = CARD_BORDER_PX;
const FACE_W = CARD_SPEC_W - CARD_BORDER_PX * 2; // 586
const FACE_H = CARD_SPEC_H - CARD_BORDER_PX * 2; // 836
const FACE_R = CARD_RADIUS_PX - CARD_BORDER_PX * 0.45; // 21.1
const CONTENT_L = CARD_BORDER_PX + CARD_FACE_PAD_X; // 38
const CONTENT_R = CARD_SPEC_W - CONTENT_L; // 592

const INFO_Y = CARD_PHOTO_TOP + CARD_PHOTO_H + CARD_GAP_PX;
const INFO_H = CARD_SPEC_H * 0.04;
const MOVES_Y = INFO_Y + INFO_H + CARD_GAP_PX;
const MOVE_ROW_H = CARD_SPEC_H * 0.074;
const MOVES_H = MOVE_ROW_H * 2 + CARD_GAP_PX;
const STATS_Y = MOVES_Y + MOVES_H + CARD_GAP_PX;
const STATS_H = CARD_SPEC_H * 0.08;
const FLAVOR_Y = STATS_Y + STATS_H + CARD_GAP_PX;
const FLAVOR_H = CARD_SPEC_H * 0.08;
const BOTTOM_Y = FLAVOR_Y + FLAVOR_H + CARD_GAP_PX;
const BOTTOM_H = CARD_SPEC_H * 0.03;

/** Cached fine-grain noise tile so cardstock texture renders quickly. */
let cachedGrain: HTMLCanvasElement | null = null;
function getGrainTile(): HTMLCanvasElement | null {
  if (typeof document === 'undefined') return null;
  if (cachedGrain) return cachedGrain;
  const tile = document.createElement('canvas');
  tile.width = 96;
  tile.height = 96;
  const gctx = tile.getContext('2d');
  if (!gctx) return null;
  const img = gctx.createImageData(96, 96);
  const data = img.data;
  // Deterministic LCG so exports are bit-stable across renders.
  let seed = 0x51a7c3d1;
  for (let i = 0; i < data.length; i += 4) {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    const v = (seed >>> 24) & 0xff;
    data[i] = v;
    data[i + 1] = v;
    data[i + 2] = v;
    data[i + 3] = 28;
  }
  gctx.putImageData(img, 0, 0);
  cachedGrain = tile;
  return tile;
}

/**
 * Draws a single 5:7 trading card in canonical 630 x 880 spec coordinates,
 * scaled to `cellW`. Matches TradingCard.tsx / tradingCard.css anatomy 1:1.
 */
export function renderTradingCardCell(args: TradingCardRenderArgs): void {
  const { ctx, cellX, cellY, cellW, photo, style, date, index, total, dropShadow, drawCover, roundRectPath, formatDate } =
    args;
  const palette = CARD_PALETTE_BY_ID[style.cardVariant ?? 'classic'] ?? CARD_PALETTE_BY_ID.classic;
  const holo = style.cardHolo !== false;
  const scale = cellW / CARD_SPEC_W;

  ctx.save();
  ctx.translate(cellX, cellY);
  ctx.scale(scale, scale);

  // 1. Outer metallic stock border
  drawStock(ctx, palette, holo, dropShadow, roundRectPath);

  // 2. Printed woven face
  drawFace(ctx, palette, roundRectPath);

  // 3. Band 1 — Header (stage badge, name, HP, glossy type orb)
  drawHeader(ctx, palette, style, index, total, roundRectPath);

  // 4. Band 2 — 4:3 recessed metallic photo window + optional holo foil
  drawPhotoWindow(ctx, palette, photo, index, holo, drawCover, roundRectPath);

  // 5. Band 3 — Engraved metallic info strip
  drawInfoStrip(ctx, palette, style, date, index, total, formatDate, roundRectPath);

  // 6. Band 4 — Textured full-bleed two-row move box with shutter iris emblem
  drawMovesBox(ctx, palette, style, index, total, roundRectPath);

  // 7. Band 5 — Three-column Weakness / Resistance / Retreat stat footer
  drawStatsFooter(ctx, palette, style);

  // 8. Band 6 — Bordered flavor text plate
  drawFlavorBox(ctx, palette, style, roundRectPath);

  // 9. Band 7 — Bottom collector credit, set mark, number, and 5-point rarity star
  drawBottomLine(ctx, palette, style, index, total, holo, roundRectPath);

  // 10. Subtle foil sheen strictly on the outer border ring
  if (holo) {
    drawBorderFoilSheen(ctx, palette, roundRectPath);
  }

  ctx.restore();
}

function drawStock(
  ctx: CanvasRenderingContext2D,
  p: CardPalette,
  holo: boolean,
  dropShadow: boolean,
  roundRectPath: TradingCardRenderArgs['roundRectPath'],
): void {
  ctx.save();
  if (dropShadow) {
    ctx.shadowColor = 'rgba(0, 0, 0, 0.36)';
    ctx.shadowBlur = 28;
    ctx.shadowOffsetY = 9;
  }
  const grad = ctx.createLinearGradient(0, 0, CARD_SPEC_W * 0.18, CARD_SPEC_H);
  grad.addColorStop(0, p.stockHi);
  grad.addColorStop(0.46, p.stock);
  grad.addColorStop(1, p.stockLo);
  ctx.fillStyle = grad;
  roundRectPath(ctx, 0, 0, CARD_SPEC_W, CARD_SPEC_H, CARD_RADIUS_PX);
  ctx.fill();
  ctx.restore();

  // Top radial studio highlight on the stock
  ctx.save();
  roundRectPath(ctx, 0, 0, CARD_SPEC_W, CARD_SPEC_H, CARD_RADIUS_PX);
  ctx.clip();
  const topLight = ctx.createRadialGradient(
    CARD_SPEC_W * 0.5,
    -CARD_SPEC_H * 0.1,
    10,
    CARD_SPEC_W * 0.5,
    -CARD_SPEC_H * 0.1,
    CARD_SPEC_W * 0.95,
  );
  topLight.addColorStop(0, p.isDark ? 'rgba(255, 255, 255, 0.24)' : 'rgba(255, 255, 255, 0.42)');
  topLight.addColorStop(0.55, 'rgba(255, 255, 255, 0)');
  ctx.fillStyle = topLight;
  ctx.fillRect(0, 0, CARD_SPEC_W, CARD_SPEC_H);

  // Subtle brushed metal micro-sheen if holo
  if (holo) {
    const sweep = ctx.createLinearGradient(0, CARD_SPEC_H * 0.15, CARD_SPEC_W, CARD_SPEC_H * 0.85);
    sweep.addColorStop(0, 'rgba(255, 255, 255, 0)');
    sweep.addColorStop(0.44, 'rgba(255, 255, 255, 0)');
    sweep.addColorStop(0.5, 'rgba(255, 255, 255, 0.22)');
    sweep.addColorStop(0.56, 'rgba(255, 255, 255, 0)');
    sweep.addColorStop(1, 'rgba(255, 255, 255, 0)');
    ctx.fillStyle = sweep;
    ctx.fillRect(0, 0, CARD_SPEC_W, CARD_SPEC_H);
  }
  ctx.restore();

  // Crisp 1.5px inset outer edge (matches box-shadow: inset 0 0 0 1px var(--tc-stock-edge))
  ctx.save();
  ctx.strokeStyle = p.stockEdge;
  ctx.lineWidth = 1.5;
  roundRectPath(ctx, 0.75, 0.75, CARD_SPEC_W - 1.5, CARD_SPEC_H - 1.5, CARD_RADIUS_PX - 0.75);
  ctx.stroke();

  // Inner top catch-light rim
  ctx.strokeStyle = p.isDark ? 'rgba(255, 255, 255, 0.16)' : 'rgba(255, 255, 255, 0.42)';
  ctx.lineWidth = 1;
  roundRectPath(ctx, 2, 2, CARD_SPEC_W - 4, CARD_SPEC_H - 4, CARD_RADIUS_PX - 2);
  ctx.stroke();
  ctx.restore();
}

function drawFace(
  ctx: CanvasRenderingContext2D,
  p: CardPalette,
  roundRectPath: TradingCardRenderArgs['roundRectPath'],
): void {
  ctx.save();
  roundRectPath(ctx, FACE_X, FACE_Y, FACE_W, FACE_H, FACE_R);
  ctx.fillStyle = p.face;
  ctx.fill();
  ctx.clip();

  // Top luminous paper sheen
  const sheen = ctx.createRadialGradient(
    FACE_X + FACE_W * 0.5,
    FACE_Y,
    0,
    FACE_X + FACE_W * 0.5,
    FACE_Y,
    FACE_W * 0.92,
  );
  sheen.addColorStop(0, p.sheen);
  sheen.addColorStop(0.62, 'rgba(255, 255, 255, 0)');
  ctx.fillStyle = sheen;
  ctx.fillRect(FACE_X, FACE_Y, FACE_W, FACE_H);

  // Bottom ambient chromatic glow
  const glow = ctx.createRadialGradient(
    FACE_X + FACE_W * 0.5,
    FACE_Y + FACE_H * 1.02,
    0,
    FACE_X + FACE_W * 0.5,
    FACE_Y + FACE_H * 1.02,
    FACE_W * 0.82,
  );
  glow.addColorStop(0, p.glow);
  glow.addColorStop(0.72, 'rgba(255, 255, 255, 0)');
  ctx.fillStyle = glow;
  ctx.fillRect(FACE_X, FACE_Y, FACE_W, FACE_H);

  // Fine 135deg cardstock weave (5px pitch)
  ctx.strokeStyle = p.weave;
  ctx.lineWidth = 1;
  ctx.beginPath();
  const diagSpan = FACE_W + FACE_H;
  for (let d = -FACE_H; d < diagSpan; d += 5) {
    ctx.moveTo(FACE_X + d, FACE_Y);
    ctx.lineTo(FACE_X + d - FACE_H, FACE_Y + FACE_H);
  }
  ctx.stroke();

  // Subtle printed paper micro-grain
  const grain = getGrainTile();
  if (grain) {
    const pat = ctx.createPattern(grain, 'repeat');
    if (pat) {
      ctx.globalAlpha = p.isDark ? 0.14 : 0.2;
      ctx.fillStyle = pat;
      ctx.fillRect(FACE_X, FACE_Y, FACE_W, FACE_H);
      ctx.globalAlpha = 1;
    }
  }
  ctx.restore();

  // Concentric hairline between stock and face
  ctx.save();
  ctx.strokeStyle = p.faceEdge;
  ctx.lineWidth = 1.2;
  roundRectPath(ctx, FACE_X + 0.6, FACE_Y + 0.6, FACE_W - 1.2, FACE_H - 1.2, FACE_R);
  ctx.stroke();
  ctx.restore();
}

function drawHeader(
  ctx: CanvasRenderingContext2D,
  p: CardPalette,
  style: StripStyle,
  index: number,
  total: number,
  roundRectPath: TradingCardRenderArgs['roundRectPath'],
): void {
  const headerTop = FACE_Y;
  const headerMidY = headerTop + CARD_HEADER_H / 2;

  // Stage pill (top-left)
  const stage = (style.cardStage ?? 'BASIC').toUpperCase();
  ctx.save();
  ctx.font = '800 10px "Inter", system-ui, sans-serif';
  const stageTextW = measureTracked(ctx, stage, 0.8);
  const pillW = stageTextW + 16;
  const pillH = 17;
  const pillX = CONTENT_L;
  const pillY = headerTop + 9;

  // Metallic pill for EX / PROMO, crisp ink badge for BASIC / STAGE 1
  if (stage === 'EX' || stage === 'PROMO') {
    const badgeGrad = ctx.createLinearGradient(pillX, pillY, pillX + pillW, pillY + pillH);
    badgeGrad.addColorStop(0, p.stockHi);
    badgeGrad.addColorStop(0.5, p.stock);
    badgeGrad.addColorStop(1, p.stockEdge);
    ctx.fillStyle = badgeGrad;
    roundRectPath(ctx, pillX, pillY, pillW, pillH, 4);
    ctx.fill();
    ctx.strokeStyle = p.ink;
    ctx.lineWidth = 1;
    ctx.stroke();
    ctx.fillStyle = p.isDark ? '#ffffff' : p.ink;
  } else {
    ctx.fillStyle = p.ink;
    roundRectPath(ctx, pillX, pillY, pillW, pillH, 3.5);
    ctx.fill();
    ctx.fillStyle = p.face;
  }
  ctx.textBaseline = 'middle';
  drawTracked(ctx, stage, pillX + pillW / 2, pillY + pillH / 2 + 0.5, 0.8, 'center');
  ctx.restore();

  // Glossy ringed Type Orb (far right)
  const orbR = 15.5;
  const orbCX = CONTENT_R - orbR;
  const orbCY = headerMidY + 1;
  drawEnergyOrb(ctx, orbCX, orbCY, orbR, p, true);

  // HP block right-aligned beside the Type Orb
  const baseHp = clampNum(style.cardHp ?? 120, 40, 340);
  const hpVal = total > 1 ? Math.max(50, baseHp - (total - 1 - index) * 10) : baseHp;
  const hpNumText = String(hpVal);
  const hpRight = orbCX - orbR - 11;

  ctx.save();
  ctx.fillStyle = p.ink;
  ctx.textBaseline = 'alphabetic';
  const hpBaseY = headerTop + CARD_HEADER_H - 15;

  ctx.font = '800 28px "Bricolage Grotesque", "Inter", system-ui, sans-serif';
  const numW = ctx.measureText(hpNumText).width;
  ctx.textAlign = 'right';
  ctx.fillText(hpNumText, hpRight, hpBaseY);

  ctx.font = '700 13px "Bricolage Grotesque", "Inter", system-ui, sans-serif';
  const hpLabelW = ctx.measureText('HP ').width;
  ctx.fillStyle = p.inkSoft;
  ctx.fillText('HP ', hpRight - numW - 1, hpBaseY - 1);
  ctx.restore();

  // Card Name (bottom-left, auto-shrinking cleanly so it never touches HP)
  const rawName = style.cardName?.trim();
  const titleFallback = style.title.trim() || 'MAKE A MOMENT';
  const displayName =
    total === 1
      ? rawName || titleFallback
      : rawName
        ? `${rawName} ${String(index + 1).padStart(2, '0')}`
        : `FRAME ${String(index + 1).padStart(2, '0')}`;

  const nameRoom = hpRight - numW - hpLabelW - 14 - CONTENT_L;
  ctx.save();
  ctx.fillStyle = p.ink;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
  const fittedName = fitShrink(
    ctx,
    displayName,
    nameRoom,
    30,
    18,
    (sz) => `800 ${sz}px "Bricolage Grotesque", "Inter", system-ui, sans-serif`,
  );
  ctx.fillText(fittedName, CONTENT_L, headerTop + CARD_HEADER_H - 13);
  ctx.restore();
}

function drawPhotoWindow(
  ctx: CanvasRenderingContext2D,
  p: CardPalette,
  photo: CanvasImageSource | null,
  index: number,
  holo: boolean,
  drawCover: TradingCardRenderArgs['drawCover'],
  roundRectPath: TradingCardRenderArgs['roundRectPath'],
): void {
  const x = CONTENT_L;
  const y = CARD_PHOTO_TOP;
  const w = CARD_CONTENT_W;
  const h = CARD_PHOTO_H;
  const bezel = 4.5;

  // Outer recessed drop lip beneath metallic frame
  ctx.save();
  ctx.shadowColor = 'rgba(0, 0, 0, 0.22)';
  ctx.shadowBlur = 6;
  ctx.shadowOffsetY = 2;
  const bezelGrad = ctx.createLinearGradient(x, y, x + w, y + h);
  bezelGrad.addColorStop(0, p.windowEdgeHi);
  bezelGrad.addColorStop(0.35, p.windowEdge);
  bezelGrad.addColorStop(0.7, p.stockEdge);
  bezelGrad.addColorStop(1, p.windowEdgeHi);
  ctx.fillStyle = bezelGrad;
  roundRectPath(ctx, x, y, w, h, 4);
  ctx.fill();
  ctx.restore();

  // Inner aperture
  const ix = x + bezel;
  const iy = y + bezel;
  const iw = w - bezel * 2;
  const ih = h - bezel * 2;

  ctx.save();
  roundRectPath(ctx, ix, iy, iw, ih, 1.5);
  ctx.clip();

  if (photo) {
    drawCover(ctx, photo, ix, iy, iw, ih);
  } else {
    // Tactile viewfinder placeholder before photos are taken
    const bgGrad = ctx.createLinearGradient(ix, iy, ix, iy + ih);
    bgGrad.addColorStop(0, p.windowBg);
    bgGrad.addColorStop(1, p.face);
    ctx.fillStyle = bgGrad;
    ctx.fillRect(ix, iy, iw, ih);

    // Subtle viewfinder thirds grid & corner brackets
    ctx.strokeStyle = p.isDark ? 'rgba(255, 255, 255, 0.08)' : 'rgba(42, 37, 32, 0.08)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(ix + iw / 3, iy);
    ctx.lineTo(ix + iw / 3, iy + ih);
    ctx.moveTo(ix + (iw * 2) / 3, iy);
    ctx.lineTo(ix + (iw * 2) / 3, iy + ih);
    ctx.moveTo(ix, iy + ih / 3);
    ctx.lineTo(ix + iw, iy + ih / 3);
    ctx.moveTo(ix, iy + (ih * 2) / 3);
    ctx.lineTo(ix + iw, iy + (ih * 2) / 3);
    ctx.stroke();

    // Corner focus brackets
    const bLen = 22;
    const bPad = 24;
    ctx.strokeStyle = p.stockEdge;
    ctx.lineWidth = 2;
    ctx.globalAlpha = 0.5;
    ctx.beginPath();
    // TL
    ctx.moveTo(ix + bPad, iy + bPad + bLen);
    ctx.lineTo(ix + bPad, iy + bPad);
    ctx.lineTo(ix + bPad + bLen, iy + bPad);
    // TR
    ctx.moveTo(ix + iw - bPad - bLen, iy + bPad);
    ctx.lineTo(ix + iw - bPad, iy + bPad);
    ctx.lineTo(ix + iw - bPad, iy + bPad + bLen);
    // BL
    ctx.moveTo(ix + bPad, iy + ih - bPad - bLen);
    ctx.lineTo(ix + bPad, iy + ih - bPad);
    ctx.lineTo(ix + bPad + bLen, iy + ih - bPad);
    // BR
    ctx.moveTo(ix + iw - bPad - bLen, iy + ih - bPad);
    ctx.lineTo(ix + iw - bPad, iy + ih - bPad);
    ctx.lineTo(ix + iw - bPad, iy + ih - bPad - bLen);
    ctx.stroke();
    ctx.globalAlpha = 1;

    ctx.fillStyle = p.inkSoft;
    ctx.globalAlpha = 0.65;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = '800 44px "Bricolage Grotesque", "Inter", system-ui, sans-serif';
    ctx.fillText(String(index + 1).padStart(2, '0'), ix + iw / 2, iy + ih / 2 - 8);
    ctx.font = '700 11px "Inter", system-ui, sans-serif';
    drawTracked(ctx, '4:3 ART WINDOW', ix + iw / 2, iy + ih / 2 + 24, 1.8, 'center');
    ctx.globalAlpha = 1;
  }

  // Holographic foil finish over art window
  if (holo) {
    const rainbow = ctx.createLinearGradient(ix, iy + ih, ix + iw, iy);
    rainbow.addColorStop(0, 'rgba(255, 0, 128, 0)');
    rainbow.addColorStop(0.24, 'rgba(255, 0, 128, 0.08)');
    rainbow.addColorStop(0.42, 'rgba(0, 255, 198, 0.09)');
    rainbow.addColorStop(0.54, 'rgba(255, 255, 255, 0.16)');
    rainbow.addColorStop(0.68, 'rgba(86, 124, 255, 0.09)');
    rainbow.addColorStop(0.84, 'rgba(255, 214, 0, 0.08)');
    rainbow.addColorStop(1, 'rgba(255, 214, 0, 0)');
    ctx.fillStyle = rainbow;
    ctx.fillRect(ix, iy, iw, ih);

    // Delicate foil cosmos glints tucked near frame corners (never over faces)
    drawSparkleGlint(ctx, ix + iw * 0.12, iy + ih * 0.15, 9, 'rgba(255, 255, 255, 0.62)');
    drawSparkleGlint(ctx, ix + iw * 0.87, iy + ih * 0.18, 12, 'rgba(255, 255, 255, 0.72)');
    drawSparkleGlint(ctx, ix + iw * 0.82, iy + ih * 0.84, 8, 'rgba(255, 248, 210, 0.58)');
    drawSparkleGlint(ctx, ix + iw * 0.16, iy + ih * 0.82, 6, 'rgba(210, 245, 255, 0.52)');
  }

  // Crisp inner inset recess shadow along top & left lip
  const topShadow = ctx.createLinearGradient(ix, iy, ix, iy + 14);
  topShadow.addColorStop(0, 'rgba(0, 0, 0, 0.34)');
  topShadow.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = topShadow;
  ctx.fillRect(ix, iy, iw, 14);

  const leftShadow = ctx.createLinearGradient(ix, iy, ix + 10, iy);
  leftShadow.addColorStop(0, 'rgba(0, 0, 0, 0.18)');
  leftShadow.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = leftShadow;
  ctx.fillRect(ix, iy, 10, ih);

  ctx.restore();

  // Crisp inner hairline rim inside bezel
  ctx.save();
  ctx.strokeStyle = 'rgba(0, 0, 0, 0.32)';
  ctx.lineWidth = 1;
  roundRectPath(ctx, ix, iy, iw, ih, 1.5);
  ctx.stroke();

  // Subtle bottom catch-light under bezel
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.32)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(x + 3, y + h + 0.75);
  ctx.lineTo(x + w - 3, y + h + 0.75);
  ctx.stroke();
  ctx.restore();
}

function drawInfoStrip(
  ctx: CanvasRenderingContext2D,
  p: CardPalette,
  style: StripStyle,
  date: Date,
  index: number,
  total: number,
  formatDate: TradingCardRenderArgs['formatDate'],
  roundRectPath: TradingCardRenderArgs['roundRectPath'],
): void {
  const barW = CARD_CONTENT_W - 12;
  const barH = 22;
  const barX = CONTENT_L + 6;
  const barY = INFO_Y + (INFO_H - barH) / 2;

  ctx.save();
  const stripGrad = ctx.createLinearGradient(barX, barY, barX + barW, barY);
  stripGrad.addColorStop(0, 'rgba(255, 255, 255, 0)');
  stripGrad.addColorStop(0.14, p.plate);
  stripGrad.addColorStop(0.5, p.isDark ? 'rgba(255, 255, 255, 0.1)' : 'rgba(255, 255, 255, 0.56)');
  stripGrad.addColorStop(0.86, p.plate);
  stripGrad.addColorStop(1, 'rgba(255, 255, 255, 0)');
  ctx.fillStyle = stripGrad;
  roundRectPath(ctx, barX, barY, barW, barH, 3);
  ctx.fill();

  // Hairline metallic top/bottom rules on the species bar
  ctx.strokeStyle = p.rule;
  ctx.lineWidth = 0.9;
  ctx.beginPath();
  ctx.moveTo(barX + 12, barY + 0.5);
  ctx.lineTo(barX + barW - 12, barY + 0.5);
  ctx.moveTo(barX + 12, barY + barH - 0.5);
  ctx.lineTo(barX + barW - 12, barY + barH - 0.5);
  ctx.stroke();

  const num = total === 1 ? 'NO. 001' : `NO. ${String(index + 1).padStart(3, '0')}`;
  const place = (style.cardPlace?.trim() || 'STUDIO BOOTH').toUpperCase();
  const infoText = `${num}  •  ${formatDate(date)}  •  ${place}`;

  ctx.fillStyle = p.inkSoft;
  ctx.font = 'italic 600 11.5px "Inter", system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(fitText(ctx, infoText, barW - 24), CARD_SPEC_W / 2, barY + barH / 2 + 0.5);
  ctx.restore();
}

function drawMovesBox(
  ctx: CanvasRenderingContext2D,
  p: CardPalette,
  style: StripStyle,
  index: number,
  total: number,
  roundRectPath: TradingCardRenderArgs['roundRectPath'],
): void {
  const x = FACE_X;
  const y = MOVES_Y;
  const w = FACE_W;
  const h = MOVES_H;

  ctx.save();
  ctx.beginPath();
  ctx.rect(x, y, w, h);
  ctx.clip();

  // Base vertical chroma gradient
  const baseGrad = ctx.createLinearGradient(x, y, x, y + h);
  baseGrad.addColorStop(0, p.moveLight);
  baseGrad.addColorStop(0.55, p.moveDeep);
  baseGrad.addColorStop(1, p.moveMid);
  ctx.fillStyle = baseGrad;
  ctx.fillRect(x, y, w, h);

  // Center luminous radial pool
  const pool = ctx.createRadialGradient(x + w / 2, y + h / 2, 12, x + w / 2, y + h / 2, w * 0.45);
  pool.addColorStop(0, p.movePool);
  pool.addColorStop(0.75, 'rgba(255, 255, 255, 0)');
  ctx.fillStyle = pool;
  ctx.fillRect(x, y, w, h);

  // Fine 135deg weave lines inside move box (4px pitch)
  ctx.strokeStyle = p.moveLine;
  ctx.lineWidth = 1;
  ctx.beginPath();
  for (let d = -h; d < w + h; d += 4) {
    ctx.moveTo(x + d, y);
    ctx.lineTo(x + d - h, y + h);
  }
  ctx.stroke();

  // Diagonal 115deg specular shine band
  const shine = ctx.createLinearGradient(x + w * 0.25, y, x + w * 0.72, y + h);
  shine.addColorStop(0, 'rgba(255, 255, 255, 0)');
  shine.addColorStop(0.35, 'rgba(255, 255, 255, 0)');
  shine.addColorStop(0.48, p.moveShine);
  shine.addColorStop(0.6, 'rgba(255, 255, 255, 0)');
  shine.addColorStop(1, 'rgba(255, 255, 255, 0)');
  ctx.fillStyle = shine;
  ctx.fillRect(x, y, w, h);

  // Six-blade camera shutter iris watermark (exact SVG coordinates from tradingCard.css!)
  drawShutterWatermark(ctx, x + w / 2, y + h / 2, h * 0.88, p.tokenLo, p.moveEmblemAlpha);

  // Subtle bottom depth inset shadow
  const innerShade = ctx.createLinearGradient(x, y + h - 18, x, y + h);
  innerShade.addColorStop(0, 'rgba(0, 0, 0, 0)');
  innerShade.addColorStop(1, 'rgba(0, 0, 0, 0.08)');
  ctx.fillStyle = innerShade;
  ctx.fillRect(x, y + h - 18, w, 18);

  // Top & bottom engraved inset edges + top glint lip
  ctx.fillStyle = p.moveEdge;
  ctx.fillRect(x, y, w, 2);
  ctx.fillRect(x, y + h - 2, w, 2);
  ctx.fillStyle = p.moveLip;
  ctx.fillRect(x, y + 2, w, 1.2);

  ctx.restore();

  // Move 1
  const move1Cost = clampNum(style.cardSkillCost ?? 2, 0, 3);
  const move1Name = style.cardSkill?.trim() || DEFAULT_CARD_SKILL;
  const rawDmg1 = style.cardSkillDamage ?? '60+';
  const move1Dmg =
    total > 1 && rawDmg1 === '60+'
      ? `${(index + 1) * 20 + 20}${index === total - 1 ? '+' : ''}`
      : rawDmg1;
  const move1Text =
    style.cardSkillText !== undefined ? style.cardSkillText.trim() : DEFAULT_CARD_SKILL_TEXT;

  drawMoveRow(
    ctx,
    p,
    y + 2,
    MOVE_ROW_H - 1,
    {
      cost: move1Cost,
      tag: '',
      name: move1Name,
      damage: move1Dmg,
      text: move1Text,
    },
    roundRectPath,
  );

  // Divider rule between Move 1 and Move 2
  const dividerY = y + MOVE_ROW_H + CARD_GAP_PX / 2;
  ctx.save();
  ctx.strokeStyle = p.rule;
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(CONTENT_L, dividerY);
  ctx.lineTo(CONTENT_R, dividerY);
  ctx.stroke();
  ctx.restore();

  // Move 2 / Ability
  const move2Tag =
    style.cardMove2Tag !== undefined ? style.cardMove2Tag.trim() : DEFAULT_CARD_MOVE2_TAG;
  const move2Name =
    style.cardMove2Name !== undefined ? style.cardMove2Name.trim() : DEFAULT_CARD_MOVE2_NAME;
  const move2Damage = style.cardMove2Damage?.trim() ?? '';
  const move2Text =
    style.cardMove2Text !== undefined ? style.cardMove2Text.trim() : DEFAULT_CARD_MOVE2_TEXT;

  if (move2Name || move2Text) {
    drawMoveRow(
      ctx,
      p,
      y + MOVE_ROW_H + CARD_GAP_PX,
      MOVE_ROW_H - 2,
      {
        cost: move2Tag ? 0 : 1,
        tag: move2Tag,
        name: move2Name,
        damage: move2Damage,
        text: move2Text,
      },
      roundRectPath,
    );
  }
}

interface MoveRowData {
  cost: number;
  tag: string;
  name: string;
  damage: string;
  text: string;
}

function drawMoveRow(
  ctx: CanvasRenderingContext2D,
  p: CardPalette,
  rowY: number,
  rowH: number,
  move: MoveRowData,
  roundRectPath: TradingCardRenderArgs['roundRectPath'],
): void {
  const hasDesc = Boolean(move.text);
  const headY = hasDesc ? rowY + rowH * 0.34 : rowY + rowH * 0.5;
  let cursorX = CONTENT_L;

  // Energy pips
  if (move.cost > 0) {
    const pipR = 8;
    for (let i = 0; i < move.cost; i++) {
      drawEnergyOrb(ctx, cursorX + pipR, headY, pipR, p, false);
      cursorX += pipR * 2 + 4.5;
    }
    cursorX += 5;
  }

  // Optional ABILITY / FLASH tag pill
  if (move.tag) {
    ctx.save();
    ctx.font = '800 9px "Inter", system-ui, sans-serif';
    const tagUpper = move.tag.toUpperCase();
    const tw = measureTracked(ctx, tagUpper, 0.9);
    const pillW = tw + 13;
    const pillH = 16;
    ctx.fillStyle = p.tag;
    roundRectPath(ctx, cursorX, headY - pillH / 2, pillW, pillH, 3);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.textBaseline = 'middle';
    drawTracked(ctx, tagUpper, cursorX + pillW / 2, headY + 0.5, 0.9, 'center');
    ctx.restore();
    cursorX += pillW + 9;
  }

  // Damage (right-aligned, tabular)
  let dmgSpace = 0;
  if (move.damage) {
    ctx.save();
    ctx.font = '800 26px "Bricolage Grotesque", "Inter", system-ui, sans-serif';
    dmgSpace = ctx.measureText(move.damage).width + 12;
    ctx.fillStyle = p.ink;
    ctx.textAlign = 'right';
    ctx.textBaseline = 'middle';
    ctx.fillText(move.damage, CONTENT_R, headY + 1);
    ctx.restore();
  }

  // Move name
  const nameRoom = CONTENT_R - dmgSpace - cursorX;
  if (move.name && nameRoom > 20) {
    ctx.save();
    ctx.fillStyle = p.ink;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    const shown = fitShrink(
      ctx,
      move.name,
      nameRoom,
      19.5,
      13.5,
      (sz) => `700 ${sz}px "Inter", system-ui, sans-serif`,
    );
    ctx.fillText(shown, cursorX, headY + 0.5);
    ctx.restore();
  }

  // Wrapped effect text (max 2 lines)
  if (hasDesc) {
    ctx.save();
    ctx.fillStyle = p.moveInkSoft;
    ctx.font = '400 11.2px "Inter", system-ui, sans-serif';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    const lines = wrapLines(ctx, move.text, CARD_CONTENT_W, 2);
    const startY = headY + 13;
    lines.forEach((line, i) => {
      ctx.fillText(line, CONTENT_L, startY + i * 13.8);
    });
    ctx.restore();
  }
}

function drawStatsFooter(ctx: CanvasRenderingContext2D, p: CardPalette, style: StripStyle): void {
  const y = STATS_Y;
  const h = STATS_H;

  ctx.save();
  // Full-face top & bottom borders
  ctx.strokeStyle = p.rule;
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(FACE_X, y + 0.5);
  ctx.lineTo(FACE_X + FACE_W, y + 0.5);
  ctx.moveTo(FACE_X, y + h - 0.5);
  ctx.lineTo(FACE_X + FACE_W, y + h - 0.5);
  ctx.stroke();

  const colW = CARD_CONTENT_W / 3;
  // Column dividers
  ctx.beginPath();
  ctx.moveTo(CONTENT_L + colW, y + 11);
  ctx.lineTo(CONTENT_L + colW, y + h - 11);
  ctx.moveTo(CONTENT_L + colW * 2, y + 11);
  ctx.lineTo(CONTENT_L + colW * 2, y + h - 11);
  ctx.stroke();

  const labelY = y + h * 0.32;
  const valY = y + h * 0.68;

  const cols: [string, string | null][] = [
    ['WEAKNESS', style.cardWeakness?.trim() || 'Blink ×2'],
    ['RESISTANCE', style.cardResistance?.trim() || 'Blur -20'],
    ['RETREAT', null],
  ];

  cols.forEach(([label, value], i) => {
    const cx = CONTENT_L + colW * i + colW / 2;
    ctx.fillStyle = p.inkSoft;
    ctx.font = '700 9px "Inter", system-ui, sans-serif';
    ctx.textBaseline = 'middle';
    drawTracked(ctx, label, cx, labelY, 0.9, 'center');

    if (value !== null) {
      ctx.fillStyle = p.ink;
      ctx.font = '700 15px "Bricolage Grotesque", "Inter", system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(fitText(ctx, value, colW - 14), cx, valY);
    } else {
      const retreat = clampNum(style.cardRetreat ?? 1, 0, 3);
      if (retreat === 0) {
        ctx.fillStyle = p.ink;
        ctx.font = '700 15px "Bricolage Grotesque", "Inter", system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('—', cx, valY);
      } else {
        const pipR = 6.5;
        const step = pipR * 2 + 4.5;
        const totalW = (retreat - 1) * step;
        for (let r = 0; r < retreat; r++) {
          drawEnergyOrb(ctx, cx - totalW / 2 + r * step, valY, pipR, p, false);
        }
      }
    }
  });
  ctx.restore();
}

function drawFlavorBox(
  ctx: CanvasRenderingContext2D,
  p: CardPalette,
  style: StripStyle,
  roundRectPath: TradingCardRenderArgs['roundRectPath'],
): void {
  const x = CONTENT_L;
  const y = FLAVOR_Y + 3;
  const w = CARD_CONTENT_W;
  const h = FLAVOR_H - 6;

  ctx.save();
  ctx.fillStyle = p.plate;
  roundRectPath(ctx, x, y, w, h, 4.5);
  ctx.fill();
  ctx.strokeStyle = p.rule;
  ctx.lineWidth = 1;
  ctx.stroke();

  // Subtle left collector accent stripe inside the flavor box
  ctx.fillStyle = p.stockEdge;
  ctx.globalAlpha = 0.65;
  roundRectPath(ctx, x + 4, y + 8, 2.5, h - 16, 1.25);
  ctx.fill();
  ctx.globalAlpha = 1;

  const flavor = style.caption.trim() || DEFAULT_CARD_FLAVOR;
  ctx.fillStyle = p.inkSoft;
  ctx.font = 'italic 400 12.8px "Inter", system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  const lines = wrapLines(ctx, flavor, w - 30, 3);
  const leading = 17;
  const firstY = y + h / 2 - ((lines.length - 1) * leading) / 2;
  lines.forEach((line, i) => {
    ctx.fillText(line, x + 16, firstY + i * leading);
  });
  ctx.restore();
}

function drawBottomLine(
  ctx: CanvasRenderingContext2D,
  p: CardPalette,
  style: StripStyle,
  index: number,
  total: number,
  holo: boolean,
  roundRectPath: TradingCardRenderArgs['roundRectPath'],
): void {
  const midY = BOTTOM_Y + BOTTOM_H / 2;

  ctx.save();
  // Tiny 3-bar studio set symbol on the left
  const markW = 12;
  const markBarH = 2.1;
  const markGap = 1.4;
  const markY = midY - (markBarH * 3 + markGap * 2) / 2;
  for (let b = 0; b < 3; b++) {
    ctx.fillStyle = b === 1 ? p.stockEdge : p.inkSoft;
    roundRectPath(ctx, CONTENT_L, markY + b * (markBarH + markGap), markW, markBarH, 1);
    ctx.fill();
  }

  // Credit text
  const credit = `ILLUS. ${(style.title.trim() || 'MAKE A MOMENT').toUpperCase()}`;
  ctx.fillStyle = p.inkSoft;
  ctx.font = '700 10px "Inter", system-ui, sans-serif';
  ctx.textBaseline = 'middle';
  const numText =
    total === 1
      ? '001/100'
      : `${String(index + 1).padStart(2, '0')}/${String(total).padStart(2, '0')}`;
  const numW = ctx.measureText(numText).width + 24;
  const creditRoom = CARD_CONTENT_W - 22 - numW;
  drawTracked(ctx, fitText(ctx, credit, creditRoom), CONTENT_L + 18, midY + 0.5, 0.75, 'left');

  // Collector number + 5-point rarity star on the right
  const starR = 6.5;
  const starCX = CONTENT_R - starR;
  drawRarityStar(ctx, starCX, midY, starR, p.stockEdge, holo);

  ctx.fillStyle = p.inkSoft;
  ctx.font = '700 10.5px "Inter", system-ui, sans-serif';
  ctx.textAlign = 'right';
  ctx.fillText(numText, starCX - starR - 6, midY + 0.5);
  ctx.restore();
}

function drawBorderFoilSheen(
  ctx: CanvasRenderingContext2D,
  p: CardPalette,
  roundRectPath: TradingCardRenderArgs['roundRectPath'],
): void {
  // Clip strictly to the outer stock border (evenodd = outer minus inner face)
  ctx.save();
  ctx.beginPath();
  addRoundedRectSubpath(ctx, 0, 0, CARD_SPEC_W, CARD_SPEC_H, CARD_RADIUS_PX);
  addRoundedRectSubpath(ctx, FACE_X, FACE_Y, FACE_W, FACE_H, FACE_R);
  ctx.clip('evenodd');

  const prism = ctx.createLinearGradient(0, CARD_SPEC_H, CARD_SPEC_W, 0);
  prism.addColorStop(0, 'rgba(255, 255, 255, 0)');
  prism.addColorStop(0.22, p.isDark ? 'rgba(130, 120, 255, 0.2)' : 'rgba(255, 255, 255, 0.25)');
  prism.addColorStop(0.38, 'rgba(0, 255, 210, 0.16)');
  prism.addColorStop(0.52, 'rgba(255, 255, 255, 0.34)');
  prism.addColorStop(0.68, 'rgba(255, 110, 190, 0.16)');
  prism.addColorStop(0.84, 'rgba(255, 230, 120, 0.2)');
  prism.addColorStop(1, 'rgba(255, 255, 255, 0)');
  ctx.fillStyle = prism;
  ctx.fillRect(0, 0, CARD_SPEC_W, CARD_SPEC_H);
  ctx.restore();

  void roundRectPath;
}

/** Ringed specular energy orb / type disc matching .tcard__type and .tcard__pip. */
function drawEnergyOrb(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  r: number,
  p: CardPalette,
  large: boolean,
): void {
  ctx.save();
  // Specular sphere gradient
  const grad = ctx.createRadialGradient(
    cx - r * 0.32,
    cy - r * 0.36,
    r * 0.08,
    cx,
    cy,
    r,
  );
  grad.addColorStop(0, p.tokenHi);
  grad.addColorStop(0.58, p.stock);
  grad.addColorStop(1, p.tokenLo);

  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.fillStyle = grad;
  ctx.fill();

  // Inner bright highlight rim
  ctx.beginPath();
  ctx.arc(cx, cy, Math.max(1, r - (large ? 3.2 : 2.2)), 0, Math.PI * 2);
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.55)';
  ctx.lineWidth = large ? 1.2 : 0.9;
  ctx.stroke();

  if (large) {
    // Signature four-point gleam inside the header type disc
    drawSparkleGlint(ctx, cx, cy, r * 0.56, 'rgba(255, 255, 255, 0.88)');
  } else {
    // Crisp inner specular light dot (matches .tcard__pip radial center)
    ctx.beginPath();
    ctx.arc(cx, cy, r * 0.32, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(255, 255, 255, 0.88)';
    ctx.fill();
  }

  // Dark outer ring
  ctx.beginPath();
  ctx.arc(cx, cy, r - (large ? 1.4 : 0.9), 0, Math.PI * 2);
  ctx.strokeStyle = p.ink;
  ctx.lineWidth = large ? 2.8 : 1.9;
  ctx.stroke();
  ctx.restore();
}

/** Exact six-blade shutter iris watermark from tradingCard.css (.tcard__moves::before). */
function drawShutterWatermark(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  size: number,
  color: string,
  alpha: number,
): void {
  const s = size / 100;
  ctx.save();
  ctx.translate(cx - size / 2, cy - size / 2);
  ctx.scale(s, s);
  ctx.strokeStyle = color;
  ctx.globalAlpha = alpha;
  ctx.lineWidth = 4;
  ctx.lineCap = 'round';

  ctx.beginPath();
  ctx.arc(50, 50, 46, 0, Math.PI * 2);
  const blades: [number, number, number, number][] = [
    [50, 33, 95.1, 59],
    [64.7, 41.5, 64.7, 93.6],
    [64.7, 58.5, 19.6, 84.5],
    [50, 67, 4.9, 41],
    [35.3, 58.5, 35.3, 6.4],
    [35.3, 41.5, 80.4, 15.5],
  ];
  for (const [x1, y1, x2, y2] of blades) {
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2, y2);
  }
  ctx.stroke();
  ctx.restore();
}

/** Five-point rarity star matching TradingCard.tsx RarityStar. */
function drawRarityStar(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  r: number,
  color: string,
  holo: boolean,
): void {
  ctx.save();
  ctx.beginPath();
  for (let i = 0; i < 10; i++) {
    const angle = -Math.PI / 2 + (i * Math.PI) / 5;
    const rad = i % 2 === 0 ? r : r * 0.44;
    const px = cx + Math.cos(angle) * rad;
    const py = cy + Math.sin(angle) * rad;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.fillStyle = color;
  ctx.fill();
  if (holo) {
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.48)';
    ctx.lineWidth = 0.7;
    ctx.stroke();
  }
  ctx.restore();
}

/** Four-point foil glint sparkle. */
function drawSparkleGlint(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  r: number,
  color: string,
): void {
  ctx.save();
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(cx, cy - r);
  ctx.quadraticCurveTo(cx, cy, cx + r, cy);
  ctx.quadraticCurveTo(cx, cy, cx, cy + r);
  ctx.quadraticCurveTo(cx, cy, cx - r, cy);
  ctx.quadraticCurveTo(cx, cy, cx, cy - r);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

function addRoundedRectSubpath(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  radius: number,
): void {
  const r = Math.max(0, Math.min(radius, Math.min(w, h) / 2));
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

function measureTracked(ctx: CanvasRenderingContext2D, text: string, spacing: number): number {
  const chars = Array.from(text);
  if (chars.length === 0) return 0;
  let w = 0;
  for (const ch of chars) w += ctx.measureText(ch).width + spacing;
  return w - spacing;
}

function drawTracked(
  ctx: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  spacing: number,
  align: CanvasTextAlign,
): void {
  const chars = Array.from(text);
  if (chars.length === 0) return;
  const total = measureTracked(ctx, text, spacing);
  let cursor = x;
  if (align === 'center') cursor = x - total / 2;
  else if (align === 'right') cursor = x - total;
  const prev = ctx.textAlign;
  ctx.textAlign = 'left';
  for (const ch of chars) {
    ctx.fillText(ch, cursor, y);
    cursor += ctx.measureText(ch).width + spacing;
  }
  ctx.textAlign = prev;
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

function fitShrink(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
  maxSize: number,
  minSize: number,
  font: (size: number) => string,
): string {
  let size = maxSize;
  ctx.font = font(size);
  const step = Math.max(0.5, maxSize * 0.04);
  while (size > minSize && ctx.measureText(text).width > maxWidth) {
    size = Math.max(minSize, size - step);
    ctx.font = font(size);
  }
  return fitText(ctx, text, maxWidth);
}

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
      return [...lines, fitText(ctx, [line, ...words.slice(i)].join(' '), maxWidth)];
    } else {
      lines.push(line);
      line = words[i];
    }
  }
  if (line) lines.push(line);
  return lines;
}

function clampNum(v: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, v));
}
