import type { StripStyle, StripThemePattern } from '../../types/photobooth';
import type { StripMetrics } from './StripRenderer';

type RoundRectFn = (
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
) => void;

type WithAlphaFn = (hex: string, alpha: number) => string;

const VHS_STRIPES = ['#FF3B6B', '#FF8A00', '#FFD166', '#2FB573', '#3B82F6'];

/**
 * Draws the theme's signature graphic backdrop inside the clipped strip stock.
 * Every dimension scales off `m.width` so preview and 2400px export match 1:1.
 */
export function drawThemeBackdrop(
  ctx: CanvasRenderingContext2D,
  m: StripMetrics,
  style: StripStyle,
  ink: string,
  roundRectPath: RoundRectFn,
  withAlpha: WithAlphaFn,
): void {
  const pattern: StripThemePattern = style.themePattern ?? 'none';
  if (pattern === 'none') return;

  switch (pattern) {
    case 'film':
      drawFilmBackdrop(ctx, m, roundRectPath);
      break;
    case 'atelier':
      drawAtelierBackdrop(ctx, m, ink, withAlpha);
      break;
    case 'coquette':
      drawCoquetteBackdrop(ctx, m, style, roundRectPath, withAlpha);
      break;
    case 'gingham':
      drawGinghamBackdrop(ctx, m);
      break;
    case 'checker':
      drawCheckerBackdrop(ctx, m, style);
      break;
    case 'y2k':
      drawY2kBackdrop(ctx, m, style, withAlpha);
      break;
    case 'celestial':
      drawCelestialBackdrop(ctx, m, style, withAlpha);
      break;
    case 'riso':
      drawRisoBackdrop(ctx, m, style, withAlpha);
      break;
    case 'aura':
      drawAuraBackdrop(ctx, m);
      break;
    case 'editorial':
      drawEditorialBackdrop(ctx, m, style, ink, withAlpha);
      break;
    case 'vhs':
      drawVhsBackdrop(ctx, m);
      break;
    case 'botanical':
      drawBotanicalBackdrop(ctx, m, style, withAlpha);
      break;
  }
}

/**
 * Draws frame-level graphic styling (offset shadows, mats, foil keylines, bows)
 * behind or around each photo cell.
 */
export function drawThemeFrameBefore(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  radius: number,
  style: StripStyle,
  roundRectPath: RoundRectFn,
): void {
  const pattern: StripThemePattern = style.themePattern ?? 'none';
  if (pattern === 'none') return;

  if (pattern === 'checker') {
    // Hard neo-brutalist graphic offset shadow behind each photo window
    const off = Math.max(2, w * 0.024);
    ctx.save();
    ctx.fillStyle = '#0E4D38';
    roundRectPath(ctx, x + off, y + off, w, h, radius);
    ctx.fill();
    ctx.restore();
  } else if (pattern === 'riso') {
    // Authentic risograph hot-magenta + black misregistration print shadows
    const off = Math.max(2, w * 0.022);
    ctx.save();
    ctx.fillStyle = style.accent;
    roundRectPath(ctx, x + off, y + off, w, h, radius);
    ctx.fill();
    ctx.fillStyle = '#141418';
    roundRectPath(ctx, x - off * 0.45, y - off * 0.45, w, h, radius);
    ctx.fill();
    ctx.restore();
  } else if (pattern === 'gingham') {
    // Crisp white sticker-cut paper mat halo so photos pop off the plaid
    const halo = Math.max(2.5, w * 0.026);
    ctx.save();
    ctx.shadowColor = 'rgba(107, 67, 0, 0.14)';
    ctx.shadowBlur = halo * 2;
    ctx.shadowOffsetY = halo * 0.5;
    ctx.fillStyle = '#FFFDF7';
    roundRectPath(ctx, x - halo, y - halo, w + halo * 2, h + halo * 2, radius + halo * 0.6);
    ctx.fill();
    ctx.restore();
  } else if (pattern === 'coquette') {
    // Soft silky white pearl frame mat
    const halo = Math.max(2, w * 0.02);
    ctx.save();
    ctx.fillStyle = 'rgba(255, 255, 255, 0.88)';
    roundRectPath(ctx, x - halo, y - halo, w + halo * 2, h + halo * 2, radius + halo * 0.5);
    ctx.fill();
    ctx.restore();
  }
}

export function drawThemeFrameAfter(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  radius: number,
  style: StripStyle,
  index: number,
  roundRectPath: RoundRectFn,
  withAlpha: WithAlphaFn,
): void {
  const pattern: StripThemePattern = style.themePattern ?? 'none';
  if (pattern === 'none') return;

  ctx.save();
  if (pattern === 'checker') {
    ctx.strokeStyle = '#0E4D38';
    ctx.lineWidth = Math.max(1.2, w * 0.01);
    roundRectPath(ctx, x, y, w, h, radius);
    ctx.stroke();
  } else if (pattern === 'riso') {
    ctx.strokeStyle = '#141418';
    ctx.lineWidth = Math.max(1.2, w * 0.009);
    roundRectPath(ctx, x, y, w, h, radius);
    ctx.stroke();
  } else if (pattern === 'celestial') {
    // Antique gold filigree double-keyline + corner star dots
    const lw = Math.max(0.9, w * 0.006);
    ctx.strokeStyle = withAlpha('#F5D576', 0.85);
    ctx.lineWidth = lw;
    roundRectPath(ctx, x, y, w, h, radius);
    ctx.stroke();

    const inset = Math.max(2.5, w * 0.018);
    ctx.strokeStyle = withAlpha('#F5D576', 0.35);
    ctx.lineWidth = lw * 0.65;
    roundRectPath(ctx, x + inset, y + inset, w - inset * 2, h - inset * 2, Math.max(0, radius - inset));
    ctx.stroke();

    drawStar4(ctx, x + w - inset * 1.4, y + inset * 1.4, Math.max(2.5, w * 0.028), '#F5D576');
  } else if (pattern === 'y2k') {
    // Liquid chrome silver-white beveled rim + Y2K corner starburst
    const grad = ctx.createLinearGradient(x, y, x + w, y + h);
    grad.addColorStop(0, '#FFFFFF');
    grad.addColorStop(0.5, '#A9C8FF');
    grad.addColorStop(1, '#FFFFFF');
    ctx.strokeStyle = grad;
    ctx.lineWidth = Math.max(1.4, w * 0.012);
    roundRectPath(ctx, x, y, w, h, radius);
    ctx.stroke();

    drawStar4(ctx, x + w - w * 0.04, y + w * 0.04, Math.max(3, w * 0.048), '#FFFFFF');
    drawStar4(ctx, x + w - w * 0.04, y + w * 0.04, Math.max(2, w * 0.03), style.accent);
  } else if (pattern === 'aura') {
    // Frosted iridescent glass border
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.82)';
    ctx.lineWidth = Math.max(1.4, w * 0.011);
    roundRectPath(ctx, x, y, w, h, radius);
    ctx.stroke();
  } else if (pattern === 'coquette') {
    // Delicate rose stitched hairline + ribbon bow perched at the top of frame 1
    ctx.strokeStyle = withAlpha(style.accent, 0.45);
    ctx.lineWidth = Math.max(0.8, w * 0.005);
    roundRectPath(ctx, x, y, w, h, radius);
    ctx.stroke();

    if (index === 0) {
      drawCoquetteBow(ctx, x + w / 2, y, Math.max(7, w * 0.095), style.accent);
    }
  } else if (pattern === 'vhs') {
    // Camcorder viewfinder REC badge on frame 1 + subtle amber/white timecode on last
    if (index === 0 && w > 70) {
      const r = Math.max(2.2, w * 0.016);
      const pad = Math.max(6, w * 0.045);
      ctx.fillStyle = '#FF3B5C';
      ctx.beginPath();
      ctx.arc(x + pad + r, y + pad + r, r, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = 'rgba(255, 255, 255, 0.86)';
      ctx.font = `700 ${Math.max(5.5, w * 0.034)}px "SFMono-Regular", "Consolas", monospace`;
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      ctx.fillText('REC', x + pad + r * 2.8, y + pad + r + 0.5);
    }
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.18)';
    ctx.lineWidth = Math.max(0.8, w * 0.004);
    roundRectPath(ctx, x, y, w, h, radius);
    ctx.stroke();
  } else if (pattern === 'editorial') {
    ctx.strokeStyle = '#141316';
    ctx.lineWidth = Math.max(1, w * 0.006);
    roundRectPath(ctx, x, y, w, h, radius);
    ctx.stroke();

    const fSize = Math.max(4.5, w * 0.028);
    if (fSize >= 4.8) {
      ctx.fillStyle = 'rgba(20, 19, 22, 0.52)';
      ctx.font = `700 ${fSize}px "SFMono-Regular", "Consolas", monospace`;
      ctx.textAlign = 'right';
      ctx.textBaseline = 'top';
      ctx.fillText(`FIG.0${index + 1}`, x + w, y + h + fSize * 0.35);
    }
  } else if (pattern === 'botanical') {
    ctx.strokeStyle = withAlpha('#4A6B50', 0.45);
    ctx.lineWidth = Math.max(0.9, w * 0.006);
    roundRectPath(ctx, x, y, w, h, radius);
    ctx.stroke();
  } else if (pattern === 'film') {
    ctx.strokeStyle = 'rgba(255, 184, 77, 0.28)';
    ctx.lineWidth = Math.max(0.8, w * 0.004);
    roundRectPath(ctx, x, y, w, h, radius);
    ctx.stroke();
  }
  ctx.restore();
}

/**
 * Draws signature decorative micro-details in the footer margin (chops, moons,
 * ribbons, barcodes, VHS color bars, botanical sprigs).
 */
export function drawThemeFooterOrnament(
  ctx: CanvasRenderingContext2D,
  m: StripMetrics,
  style: StripStyle,
  ink: string,
  roundRectPath: RoundRectFn,
  withAlpha: WithAlphaFn,
): void {
  const pattern: StripThemePattern = style.themePattern ?? 'none';
  if (pattern === 'none' || m.footer < m.width * 0.08) return;

  const top = m.height - m.footer;

  ctx.save();
  if (pattern === 'atelier') {
    // Vermilion atelier chop seal tucked into bottom-right footer corner
    const size = Math.max(8, m.width * 0.056);
    const sx = m.width - m.pad - size;
    const sy = m.height - m.pad * 0.65 - size;
    if (sy > top) {
      ctx.strokeStyle = style.accent;
      ctx.lineWidth = Math.max(1, size * 0.11);
      roundRectPath(ctx, sx, sy, size, size, size * 0.12);
      ctx.stroke();
      ctx.fillStyle = style.accent;
      ctx.font = `800 ${size * 0.56}px "Bricolage Grotesque", Georgia, serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('M', sx + size / 2, sy + size / 2 + size * 0.04);
    }
  } else if (pattern === 'celestial') {
    // Symmetrical gold crescents & North Stars flanking the footer title (never colliding with logo)
    const r = Math.max(2.6, m.width * 0.02);
    const ly = top + m.footer * 0.52;
    const insetX = m.pad + r * 2.4;
    drawCrescent(ctx, insetX, ly, r, '#F5D576', style.background, 1);
    drawCrescent(ctx, m.width - insetX, ly, r, '#F5D576', style.background, -1);
    drawStar4(ctx, insetX + r * 2.2, ly - r * 1.1, r * 0.65, '#F5D576');
    drawStar4(ctx, m.width - insetX - r * 2.2, ly - r * 1.1, r * 0.65, '#F5D576');
  } else if (pattern === 'editorial') {
    // Crisp miniature magazine UPC barcode tucked into bottom-right corner
    const bw = m.width * 0.16;
    const bh = Math.min(m.footer * 0.32, m.width * 0.068);
    const bx = m.width - m.pad - bw;
    const by = m.height - m.pad * 0.5 - bh;
    if (bw > 18 && by > top) {
      const bars = [2, 1, 3, 1, 2, 1, 1, 3, 2, 1, 2, 1, 3, 1, 2];
      const totalUnits = bars.reduce((a, b) => a + b, 0) + bars.length;
      const unit = bw / totalUnits;
      let cursor = bx;
      ctx.fillStyle = withAlpha(ink, 0.78);
      for (const wUnit of bars) {
        ctx.fillRect(cursor, by, unit * wUnit, bh);
        cursor += unit * (wUnit + 1);
      }
    }
  } else if (pattern === 'vhs') {
    // Classic 5-color analog stripe band right across top of footer
    const bandH = Math.max(2.5, m.width * 0.012);
    const segW = (m.width - m.pad * 2) / VHS_STRIPES.length;
    VHS_STRIPES.forEach((color, idx) => {
      ctx.fillStyle = color;
      ctx.fillRect(m.pad + idx * segW, top + m.pad * 0.14, segW + 0.5, bandH);
    });
  } else if (pattern === 'botanical') {
    // Symmetrical botanical leaf sprigs flanking the footer
    const s = Math.max(8, m.width * 0.075);
    const fy = top + m.footer * 0.56;
    drawBotanicalSprig(ctx, m.pad + s * 0.6, fy, s, 1, withAlpha('#4A6B50', 0.65));
    drawBotanicalSprig(ctx, m.width - m.pad - s * 0.6, fy, s, -1, withAlpha('#4A6B50', 0.65));
  } else if (pattern === 'coquette') {
    // Tiny pearl sparkle dots flanking footer
    const r = Math.max(2.5, m.width * 0.018);
    const fy = top + m.footer * 0.52;
    drawStar4(ctx, m.pad + r * 2.2, fy, r * 1.3, withAlpha(style.accent, 0.65));
    drawStar4(ctx, m.width - m.pad - r * 2.2, fy, r * 1.3, withAlpha(style.accent, 0.65));
  } else if (pattern === 'y2k') {
    // Twin cyber orbit rings in footer corners
    const r = Math.max(4, m.width * 0.032);
    const fy = top + m.footer * 0.54;
    drawY2kOrbit(ctx, m.pad + r * 1.1, fy, r, style.accent);
    drawY2kOrbit(ctx, m.width - m.pad - r * 1.1, fy, r, style.accent);
  }
  ctx.restore();
}

/* --- Individual Theme Backdrop Painters ---------------------------------- */

function drawFilmBackdrop(
  ctx: CanvasRenderingContext2D,
  m: StripMetrics,
  roundRectPath: RoundRectFn,
): void {
  const holeW = Math.max(3, Math.min(m.pad * 0.42, m.width * 0.028));
  const holeH = holeW * 1.42;
  const step = holeH * 1.9;
  if (holeW < 2.5 || m.pad < holeW * 1.5) return;

  const leftX = (m.pad - holeW) / 2;
  const rightX = m.width - m.pad + (m.pad - holeW) / 2;

  ctx.save();
  for (let y = m.pad * 0.55; y < m.height - holeH - m.pad * 0.4; y += step) {
    // Perforation punch holes on left & right cinema film rails
    ctx.fillStyle = 'rgba(255, 255, 255, 0.14)';
    roundRectPath(ctx, leftX, y, holeW, holeH, holeW * 0.24);
    ctx.fill();
    roundRectPath(ctx, rightX, y, holeW, holeH, holeW * 0.24);
    ctx.fill();

    ctx.strokeStyle = 'rgba(255, 184, 77, 0.2)';
    ctx.lineWidth = Math.max(0.6, m.width * 0.0012);
    roundRectPath(ctx, leftX, y, holeW, holeH, holeW * 0.24);
    ctx.stroke();
    roundRectPath(ctx, rightX, y, holeW, holeH, holeW * 0.24);
    ctx.stroke();
  }

  // Kodak-style amber top film header code
  const codeSize = Math.max(4.5, m.width * 0.02);
  if (codeSize >= 4.5 && m.pad > codeSize * 1.4) {
    ctx.fillStyle = 'rgba(255, 184, 77, 0.72)';
    ctx.font = `700 ${codeSize}px "SFMono-Regular", "Consolas", monospace`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('▸ 400TX   35MM   SAFETY FILM ▸', m.width / 2, m.pad * 0.5);
  }
  ctx.restore();
}

function drawAtelierBackdrop(
  ctx: CanvasRenderingContext2D,
  m: StripMetrics,
  ink: string,
  withAlpha: WithAlphaFn,
): void {
  const inset = Math.max(4, m.pad * 0.34);
  ctx.save();
  // Fine pressed-cotton horizontal laid lines
  ctx.strokeStyle = withAlpha(ink, 0.022);
  ctx.lineWidth = 1;
  const pitch = Math.max(4, m.width * 0.012);
  ctx.beginPath();
  for (let y = 0; y < m.height; y += pitch) {
    ctx.moveTo(0, y);
    ctx.lineTo(m.width, y);
  }
  ctx.stroke();

  // Architectural hairline museum border + corner L-ticks
  ctx.strokeStyle = withAlpha(ink, 0.16);
  ctx.lineWidth = Math.max(0.8, m.width * 0.0018);
  ctx.strokeRect(inset, inset, m.width - inset * 2, m.height - inset * 2);

  const tick = Math.max(5, inset * 0.9);
  ctx.strokeStyle = withAlpha(ink, 0.42);
  ctx.lineWidth = Math.max(1, m.width * 0.0024);
  ctx.beginPath();
  // TL
  ctx.moveTo(inset, inset + tick);
  ctx.lineTo(inset, inset);
  ctx.lineTo(inset + tick, inset);
  // TR
  ctx.moveTo(m.width - inset - tick, inset);
  ctx.lineTo(m.width - inset, inset);
  ctx.lineTo(m.width - inset, inset + tick);
  // BL
  ctx.moveTo(inset, m.height - inset - tick);
  ctx.lineTo(inset, m.height - inset);
  ctx.lineTo(inset + tick, m.height - inset);
  // BR
  ctx.moveTo(m.width - inset - tick, m.height - inset);
  ctx.lineTo(m.width - inset, m.height - inset);
  ctx.lineTo(m.width - inset, m.height - inset - tick);
  ctx.stroke();
  ctx.restore();
}

function drawCoquetteBackdrop(
  ctx: CanvasRenderingContext2D,
  m: StripMetrics,
  style: StripStyle,
  roundRectPath: RoundRectFn,
  withAlpha: WithAlphaFn,
): void {
  ctx.save();
  // Delicate pearl polka-dot satin ground
  const step = Math.max(10, m.width * 0.055);
  const dotR = Math.max(1.2, step * 0.12);
  ctx.fillStyle = 'rgba(255, 255, 255, 0.65)';
  for (let row = 0, y = step * 0.5; y < m.height; row++, y += step) {
    const offset = row % 2 === 0 ? 0 : step * 0.5;
    for (let x = offset; x < m.width + step; x += step) {
      ctx.beginPath();
      ctx.arc(x, y, dotR, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // Delicate stitched lace perimeter frame
  const inset = Math.max(4, m.pad * 0.34);
  ctx.strokeStyle = withAlpha(style.accent, 0.42);
  ctx.lineWidth = Math.max(1, m.width * 0.003);
  ctx.setLineDash([m.width * 0.015, m.width * 0.012]);
  roundRectPath(ctx, inset, inset, m.width - inset * 2, m.height - inset * 2, style.cornerRadius * m.width * 0.72);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.restore();
}

function drawGinghamBackdrop(ctx: CanvasRenderingContext2D, m: StripMetrics): void {
  const band = Math.max(8, m.width * 0.075);
  ctx.save();
  // Horizontal warm honey-butter gingham weave
  ctx.fillStyle = 'rgba(245, 192, 66, 0.24)';
  for (let y = 0; y < m.height; y += band * 2) {
    ctx.fillRect(0, y, m.width, band);
  }
  // Vertical intersecting weave (creates classic 3-tone translucent gingham squares)
  for (let x = 0; x < m.width; x += band * 2) {
    ctx.fillRect(x, 0, band, m.height);
  }
  // Subtle fine gingham thread lines
  ctx.strokeStyle = 'rgba(217, 119, 6, 0.1)';
  ctx.lineWidth = Math.max(0.6, m.width * 0.0014);
  ctx.beginPath();
  for (let x = band * 0.5; x < m.width; x += band * 2) {
    ctx.moveTo(x, 0);
    ctx.lineTo(x, m.height);
  }
  for (let y = band * 0.5; y < m.height; y += band * 2) {
    ctx.moveTo(0, y);
    ctx.lineTo(m.width, y);
  }
  ctx.stroke();
  ctx.restore();
}

function drawCheckerBackdrop(
  ctx: CanvasRenderingContext2D,
  m: StripMetrics,
  style: StripStyle,
): void {
  // Bold 2-row Seoul streetwear racing checkerboard rails along top & bottom edges
  const cell = Math.max(4, Math.min(m.pad * 0.36, m.width * 0.032));
  const cols = Math.ceil(m.width / cell);

  ctx.save();
  for (let row = 0; row < 2; row++) {
    for (let col = 0; col < cols; col++) {
      const dark = (row + col) % 2 === 0;
      ctx.fillStyle = dark ? style.accent : '#FBF7F2';
      // Top rail
      ctx.fillRect(col * cell, row * cell, cell + 0.5, cell + 0.5);
      // Bottom rail
      ctx.fillRect(col * cell, m.height - (2 - row) * cell, cell + 0.5, cell + 0.5);
    }
  }
  // Crisp divider rules anchoring the checker bands
  ctx.fillStyle = style.accent;
  ctx.fillRect(0, cell * 2, m.width, Math.max(1, m.width * 0.003));
  ctx.fillRect(0, m.height - cell * 2 - Math.max(1, m.width * 0.003), m.width, Math.max(1, m.width * 0.003));
  ctx.restore();
}

function drawY2kBackdrop(
  ctx: CanvasRenderingContext2D,
  m: StripMetrics,
  style: StripStyle,
  withAlpha: WithAlphaFn,
): void {
  ctx.save();
  // Soft chrome iridescent airbrush clouds
  const cloud1 = ctx.createRadialGradient(m.width * 0.15, m.height * 0.12, 0, m.width * 0.15, m.height * 0.12, m.width * 0.7);
  cloud1.addColorStop(0, 'rgba(255, 255, 255, 0.72)');
  cloud1.addColorStop(1, 'rgba(255, 255, 255, 0)');
  ctx.fillStyle = cloud1;
  ctx.fillRect(0, 0, m.width, m.height);

  const cloud2 = ctx.createRadialGradient(m.width * 0.85, m.height * 0.82, 0, m.width * 0.85, m.height * 0.82, m.width * 0.75);
  cloud2.addColorStop(0, 'rgba(180, 150, 255, 0.35)');
  cloud2.addColorStop(1, 'rgba(180, 150, 255, 0)');
  ctx.fillStyle = cloud2;
  ctx.fillRect(0, 0, m.width, m.height);

  // Crisp translucent Y2K wireframe grid
  const step = Math.max(12, m.width * 0.08);
  ctx.strokeStyle = withAlpha(style.accent, 0.11);
  ctx.lineWidth = Math.max(0.75, m.width * 0.0016);
  ctx.beginPath();
  for (let x = step; x < m.width; x += step) {
    ctx.moveTo(x, 0);
    ctx.lineTo(x, m.height);
  }
  for (let y = step; y < m.height; y += step) {
    ctx.moveTo(0, y);
    ctx.lineTo(m.width, y);
  }
  ctx.stroke();

  // Metallic diagonal glare sweep
  const sweep = ctx.createLinearGradient(0, 0, m.width, m.height * 0.55);
  sweep.addColorStop(0, 'rgba(255, 255, 255, 0)');
  sweep.addColorStop(0.45, 'rgba(255, 255, 255, 0.32)');
  sweep.addColorStop(0.55, 'rgba(255, 255, 255, 0)');
  ctx.fillStyle = sweep;
  ctx.fillRect(0, 0, m.width, m.height);
  ctx.restore();
}

function drawCelestialBackdrop(
  ctx: CanvasRenderingContext2D,
  m: StripMetrics,
  style: StripStyle,
  withAlpha: WithAlphaFn,
): void {
  ctx.save();
  // Subtle nebula purple glow
  const nebula = ctx.createRadialGradient(m.width * 0.5, m.height * 0.35, 0, m.width * 0.5, m.height * 0.35, m.width * 0.95);
  nebula.addColorStop(0, 'rgba(139, 92, 246, 0.22)');
  nebula.addColorStop(1, 'rgba(23, 18, 43, 0)');
  ctx.fillStyle = nebula;
  ctx.fillRect(0, 0, m.width, m.height);

  // Deterministic twinkling starfield + constellation threads
  let seed = 0x7731a9c5;
  const rand = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 0xffffffff;
  };
  const stars: [number, number][] = [];
  const starCount = 48;
  for (let i = 0; i < starCount; i++) {
    const sx = rand() * m.width;
    const sy = rand() * m.height;
    stars.push([sx, sy]);
    const sr = Math.max(0.7, (0.6 + rand() * 1.6) * (m.width * 0.003));
    ctx.fillStyle = withAlpha('#F5D576', 0.35 + rand() * 0.55);
    ctx.beginPath();
    ctx.arc(sx, sy, sr, 0, Math.PI * 2);
    ctx.fill();
  }

  // Hair-thin gold constellation lines linking nearby margin stars
  ctx.strokeStyle = withAlpha('#F5D576', 0.18);
  ctx.lineWidth = Math.max(0.6, m.width * 0.0013);
  ctx.beginPath();
  for (let i = 0; i < stars.length - 1; i++) {
    const [x1, y1] = stars[i];
    const [x2, y2] = stars[i + 1];
    if (Math.hypot(x2 - x1, y2 - y1) < m.width * 0.34) {
      ctx.moveTo(x1, y1);
      ctx.lineTo(x2, y2);
    }
  }
  ctx.stroke();

  // Outer gold tarot filigree hairline border
  const inset = Math.max(4, m.pad * 0.32);
  ctx.strokeStyle = withAlpha(style.accent, 0.48);
  ctx.lineWidth = Math.max(0.9, m.width * 0.002);
  ctx.strokeRect(inset, inset, m.width - inset * 2, m.height - inset * 2);

  // Corner gold 4-point North Stars
  const sr = Math.max(3, m.width * 0.022);
  drawStar4(ctx, inset, inset, sr, '#F5D576');
  drawStar4(ctx, m.width - inset, inset, sr, '#F5D576');
  drawStar4(ctx, inset, m.height - inset, sr, '#F5D576');
  drawStar4(ctx, m.width - inset, m.height - inset, sr, '#F5D576');
  ctx.restore();
}

function drawRisoBackdrop(
  ctx: CanvasRenderingContext2D,
  m: StripMetrics,
  style: StripStyle,
  withAlpha: WithAlphaFn,
): void {
  ctx.save();
  // Ben-Day risograph halftone dots fading in from top and bottom edges
  const step = Math.max(7, m.width * 0.036);
  const bandH = Math.min(m.height * 0.28, m.width * 0.72);

  for (let row = 0, y = step * 0.5; y < m.height; row++, y += step) {
    const distTop = y / bandH;
    const distBot = (m.height - y) / bandH;
    const strength = Math.max(0, 1 - Math.min(distTop, distBot));
    if (strength <= 0.05) continue;

    const r = step * 0.36 * strength;
    const offset = row % 2 === 0 ? 0 : step * 0.5;
    ctx.fillStyle = distTop < distBot ? 'rgba(20, 20, 24, 0.16)' : withAlpha(style.accent, 0.22);
    for (let x = offset; x < m.width + step; x += step) {
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // Bold diagonal punk-zine stripe bar along very top edge
  const stripeH = Math.max(4, m.pad * 0.36);
  ctx.save();
  ctx.beginPath();
  ctx.rect(0, 0, m.width, stripeH);
  ctx.clip();
  ctx.fillStyle = '#141418';
  ctx.fillRect(0, 0, m.width, stripeH);
  ctx.fillStyle = style.accent;
  const sw = stripeH * 1.4;
  for (let x = -stripeH * 2; x < m.width + stripeH * 2; x += sw * 2) {
    ctx.beginPath();
    ctx.moveTo(x, stripeH);
    ctx.lineTo(x + sw, stripeH);
    ctx.lineTo(x + sw + stripeH, 0);
    ctx.lineTo(x + stripeH, 0);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();
  ctx.restore();
}

function drawAuraBackdrop(ctx: CanvasRenderingContext2D, m: StripMetrics): void {
  ctx.save();
  // Multi-cloud dreamy Korean Aura prism mesh (5 overlapping radial color clouds)
  const clouds: [number, number, number, string][] = [
    [0.18, 0.12, 0.78, 'rgba(255, 168, 204, 0.58)'],
    [0.86, 0.26, 0.74, 'rgba(155, 226, 255, 0.58)'],
    [0.2, 0.54, 0.8, 'rgba(196, 168, 255, 0.56)'],
    [0.84, 0.72, 0.78, 'rgba(255, 224, 152, 0.52)'],
    [0.42, 0.94, 0.82, 'rgba(164, 240, 228, 0.55)'],
  ];
  for (const [nx, ny, nr, color] of clouds) {
    const cx = m.width * nx;
    const cy = m.height * ny;
    const r = m.width * nr;
    const g = ctx.createRadialGradient(cx, cy, 0, cx, cy, r);
    g.addColorStop(0, color);
    g.addColorStop(1, 'rgba(255, 255, 255, 0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, m.width, m.height);
  }

  // Subtle translucent glass rings & pearl sparkles in corners
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.42)';
  ctx.lineWidth = Math.max(0.8, m.width * 0.002);
  ctx.beginPath();
  ctx.arc(m.width * 0.88, m.height * 0.08, m.width * 0.14, 0, Math.PI * 2);
  ctx.stroke();
  drawStar4(ctx, m.width * 0.12, m.height * 0.06, Math.max(3, m.width * 0.024), 'rgba(255, 255, 255, 0.9)');
  drawStar4(ctx, m.width * 0.89, m.height * 0.92, Math.max(3, m.width * 0.022), 'rgba(255, 255, 255, 0.9)');
  ctx.restore();
}

function drawEditorialBackdrop(
  ctx: CanvasRenderingContext2D,
  m: StripMetrics,
  style: StripStyle,
  ink: string,
  withAlpha: WithAlphaFn,
): void {
  ctx.save();
  // Bold crimson editorial masthead bar along the top edge
  const barH = Math.max(3, m.pad * 0.24);
  ctx.fillStyle = style.accent;
  ctx.fillRect(0, 0, m.width, barH);

  // Top hairline editorial masthead copy
  const labelSize = Math.max(4.5, m.width * 0.022);
  if (m.pad > labelSize * 1.8) {
    ctx.fillStyle = withAlpha(ink, 0.72);
    ctx.font = `800 ${labelSize}px "Bricolage Grotesque", Georgia, serif`;
    ctx.textBaseline = 'middle';
    ctx.textAlign = 'left';
    ctx.fillText('EDITION NO. 04', m.pad, barH + (m.pad - barH) * 0.52);
    ctx.textAlign = 'right';
    ctx.fillStyle = style.accent;
    ctx.fillText('ARCHIVE', m.width - m.pad, barH + (m.pad - barH) * 0.52);
  }
  ctx.restore();
}

function drawVhsBackdrop(ctx: CanvasRenderingContext2D, m: StripMetrics): void {
  ctx.save();
  // Subtle analog CRT scanlines across dark shell
  const pitch = Math.max(3, m.width * 0.008);
  ctx.fillStyle = 'rgba(255, 255, 255, 0.026)';
  for (let y = 0; y < m.height; y += pitch * 2) {
    ctx.fillRect(0, y, m.width, pitch * 0.7);
  }

  // Iconic 5-stripe retro analog diagonal ribbon slicing across top-right corner
  const stripeW = Math.max(3.5, m.width * 0.024);
  ctx.save();
  ctx.translate(m.width - m.width * 0.14, 0);
  ctx.rotate(Math.PI / 4);
  VHS_STRIPES.forEach((color, idx) => {
    ctx.fillStyle = color;
    ctx.fillRect(idx * stripeW - stripeW * 2.5, -m.width * 0.3, stripeW + 0.5, m.width * 0.7);
  });
  ctx.restore();
  ctx.restore();
}

function drawBotanicalBackdrop(
  ctx: CanvasRenderingContext2D,
  m: StripMetrics,
  style: StripStyle,
  withAlpha: WithAlphaFn,
): void {
  const inset = Math.max(4, m.pad * 0.3);
  const gap = Math.max(2, m.width * 0.008);

  ctx.save();
  // Double museum herbarium specimen border
  ctx.strokeStyle = withAlpha(style.accent, 0.48);
  ctx.lineWidth = Math.max(1, m.width * 0.0022);
  ctx.strokeRect(inset, inset, m.width - inset * 2, m.height - inset * 2);

  ctx.strokeStyle = withAlpha('#9E8C4F', 0.35);
  ctx.lineWidth = Math.max(0.7, m.width * 0.0014);
  ctx.strokeRect(inset + gap, inset + gap, m.width - (inset + gap) * 2, m.height - (inset + gap) * 2);

  // Delicate pressed botanical corner sprigs
  const s = Math.max(8, m.width * 0.075);
  drawBotanicalSprig(ctx, inset + gap + s * 0.45, inset + gap + s * 0.35, s * 0.85, 1, withAlpha(style.accent, 0.55));
  drawBotanicalSprig(
    ctx,
    m.width - inset - gap - s * 0.45,
    inset + gap + s * 0.35,
    s * 0.85,
    -1,
    withAlpha(style.accent, 0.55),
  );
  ctx.restore();
}

/* --- Crisp Vector Micro-Motifs ------------------------------------------- */

function drawStar4(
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

function drawCrescent(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  r: number,
  color: string,
  cutout: string,
  dir: 1 | -1,
): void {
  ctx.save();
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = cutout;
  ctx.beginPath();
  ctx.arc(cx + dir * r * 0.48, cy - r * 0.08, r * 0.82, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawCoquetteBow(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  size: number,
  color: string,
): void {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.fillStyle = color;
  ctx.strokeStyle = '#FFFFFF';
  ctx.lineWidth = Math.max(0.8, size * 0.08);

  // Left & right silk bow loops
  for (const dir of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.bezierCurveTo(dir * size * 0.45, -size * 0.6, dir * size, -size * 0.25, dir * size * 0.86, size * 0.14);
    ctx.bezierCurveTo(dir * size * 0.72, size * 0.46, dir * size * 0.3, size * 0.24, 0, 0);
    ctx.fill();
    ctx.stroke();

    // Flowing ribbon tails
    ctx.beginPath();
    ctx.moveTo(0, size * 0.04);
    ctx.quadraticCurveTo(dir * size * 0.24, size * 0.46, dir * size * 0.56, size * 0.66);
    ctx.lineTo(dir * size * 0.34, size * 0.74);
    ctx.quadraticCurveTo(dir * size * 0.14, size * 0.46, 0, size * 0.12);
    ctx.fill();
  }

  // Center knot
  ctx.beginPath();
  ctx.arc(0, 0, size * 0.18, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.restore();
}

function drawY2kOrbit(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  r: number,
  color: string,
): void {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(-0.42);
  ctx.strokeStyle = color;
  ctx.lineWidth = Math.max(0.8, r * 0.14);
  ctx.beginPath();
  ctx.ellipse(0, 0, r * 1.15, r * 0.42, 0, 0, Math.PI * 2);
  ctx.stroke();
  ctx.rotate(0.42);
  drawStar4(ctx, 0, 0, r * 0.52, '#FFFFFF');
  drawStar4(ctx, 0, 0, r * 0.34, color);
  ctx.restore();
}

function drawBotanicalSprig(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  size: number,
  dir: 1 | -1,
  color: string,
): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(dir, 1);
  ctx.strokeStyle = color;
  ctx.fillStyle = color;
  ctx.lineWidth = Math.max(0.8, size * 0.055);
  ctx.lineCap = 'round';

  // Graceful curved stem
  ctx.beginPath();
  ctx.moveTo(-size * 0.4, size * 0.3);
  ctx.quadraticCurveTo(0, -size * 0.05, size * 0.45, -size * 0.25);
  ctx.stroke();

  // Three delicate elliptical leaves along the stem
  const leaves: [number, number, number][] = [
    [-size * 0.15, size * 0.1, -0.7],
    [size * 0.06, -size * 0.06, 0.65],
    [size * 0.28, -size * 0.18, -0.45],
  ];
  for (const [lx, ly, rot] of leaves) {
    ctx.save();
    ctx.translate(lx, ly);
    ctx.rotate(rot);
    ctx.beginPath();
    ctx.ellipse(size * 0.12, 0, size * 0.14, size * 0.055, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
  ctx.restore();
}
