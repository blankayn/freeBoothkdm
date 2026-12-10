import type {
  StripLayoutId,
  StripSizeId,
  StripStyle,
  StripTheme,
  TradingCardStage,
  TradingCardVariant,
} from '../../types/photobooth';
import {
  DEFAULT_CARD_FLAVOR,
  DEFAULT_CARD_MOVE2_NAME,
  DEFAULT_CARD_MOVE2_TAG,
  DEFAULT_CARD_MOVE2_TEXT,
  DEFAULT_CARD_SKILL,
  DEFAULT_CARD_SKILL_TEXT,
  LAYOUT_BY_ID,
  STRIP_BACKGROUNDS,
  STRIP_LAYOUTS,
  STRIP_SIZES,
  STRIP_THEMES,
} from '../../lib/export/stripLayouts';
import { CARD_PALETTES, CARD_STAGES } from '../../lib/export/cardPalettes';
import { Segmented, Slider, Toggle } from '../ui/Primitives';

interface LayoutControlsProps {
  layout: StripLayoutId;
  onChange: (id: StripLayoutId) => void;
}

export function LayoutControls({ layout, onChange }: LayoutControlsProps) {
  return (
    <div className="panel">
      <div className="panel__group" role="radiogroup" aria-label="Strip layout">
        {STRIP_LAYOUTS.map((option) => {
          const selected = option.id === layout;
          return (
            <button
              key={option.id}
              type="button"
              role="radio"
              aria-checked={selected}
              className={`layout-card ${selected ? 'is-selected' : ''} ${
                option.cellChrome === 'card' ? 'layout-card--collector' : ''
              }`}
              onClick={() => onChange(option.id)}
            >
              <div className="layout-card__stage">
                <LayoutGlyph id={option.id} />
              </div>
              <div className="layout-card__meta">
                <span className="layout-card__head">
                  <span className="layout-card__name">{option.label}</span>
                  {option.badge ? <span className="layout-card__badge">{option.badge}</span> : null}
                </span>
                <span className="layout-card__blurb">{option.blurb}</span>
              </div>
            </button>
          );
        })}
      </div>
    </div>
  );
}

export function SizeControls({
  size,
  onChange,
}: {
  size: StripSizeId;
  onChange: (id: StripSizeId) => void;
}) {
  return (
    <div className="panel">
      <fieldset className="panel__field">
        <legend>Export size</legend>
        <p className="panel__hint">Bigger = sharper print, larger file. Preview stays the same.</p>
        <div className="size-grid" role="radiogroup" aria-label="Strip size">
          {STRIP_SIZES.map((option) => {
            const selected = option.id === size;
            return (
              <button
                key={option.id}
                type="button"
                role="radio"
                aria-checked={selected}
                className={`size-card ${selected ? 'is-selected' : ''}`}
                onClick={() => onChange(option.id)}
              >
                <span className="size-card__name">{option.label}</span>
                <span className="size-card__hint">{option.hint.replace(' • default', '')}</span>
                <span className="size-card__blurb">{option.blurb}</span>
              </button>
            );
          })}
        </div>
      </fieldset>
    </div>
  );
}

/**
 * Miniature color-accurate studio blueprint for every layout in STRIP_LAYOUTS.
 * Cards show authentic gold stock + header + 4:3 window + move box + star;
 * Polaroids show stacked white mounts with deep chins; Duo shows split seams.
 */
function LayoutGlyph({ id }: { id: StripLayoutId }) {
  const layout = LAYOUT_BY_ID[id];

  if (id === 'card-solo') {
    return (
      <svg viewBox="0 0 38 54" className="layout-card__glyph layout-card__glyph--card" aria-hidden>
        <defs>
          <linearGradient id="glyph-gold-solo" x1="0" y1="0" x2="0.3" y2="1">
            <stop offset="0%" stopColor="#f8dc62" />
            <stop offset="50%" stopColor="#f4d03f" />
            <stop offset="100%" stopColor="#d8ab17" />
          </linearGradient>
        </defs>
        <rect x="1" y="1" width="36" height="52" rx="4" fill="url(#glyph-gold-solo)" stroke="#c9a227" strokeWidth="0.9" />
        <rect x="3.5" y="3.5" width="31" height="47" rx="2.4" fill="#ede6d6" />
        {/* Header bar + type orb */}
        <rect x="5.5" y="5.5" width="7" height="2" rx="0.8" fill="#2a2520" />
        <rect x="5.5" y="8.4" width="14" height="2.4" rx="0.8" fill="#2a2520" />
        <circle cx="30.8" cy="8.2" r="2.2" fill="#f4d03f" stroke="#2a2520" strokeWidth="0.8" />
        {/* 4:3 recessed art window */}
        <rect x="5.5" y="12.2" width="27" height="20" rx="1" fill="#2b2735" stroke="#b8aa88" strokeWidth="1.2" />
        <path d="M9 32 L25 12.2 L29 12.2 L13 32 Z" fill="rgba(255,255,255,0.22)" />
        {/* Info strip */}
        <rect x="8.5" y="33.8" width="21" height="1.5" rx="0.6" fill="#cdc2a9" />
        {/* Textured move box */}
        <rect x="3.5" y="36.8" width="31" height="8" fill="#f6de80" />
        <circle cx="7" cy="39.4" r="1.1" fill="#2a2520" />
        <rect x="9.5" y="38.6" width="14" height="1.6" rx="0.6" fill="#2a2520" />
        <rect x="27" y="38.5" width="5" height="1.8" rx="0.6" fill="#2a2520" />
        <rect x="5.8" y="42.1" width="5" height="1.6" rx="0.6" fill="#b4442e" />
        <rect x="12" y="42.1" width="13" height="1.5" rx="0.6" fill="#574e44" />
        {/* Flavor & bottom star */}
        <rect x="5.5" y="46.2" width="20" height="2" rx="0.6" fill="#cdc2a9" />
        <circle cx="31.2" cy="47.3" r="1.2" fill="#c9a227" />
      </svg>
    );
  }

  if (id === 'card') {
    const miniCoords = [
      [3.5, 3.5],
      [20.2, 3.5],
      [3.5, 25.2],
      [20.2, 25.2],
    ];
    return (
      <svg viewBox="0 0 38 54" className="layout-card__glyph layout-card__glyph--card" aria-hidden>
        <rect x="0.5" y="0.5" width="37" height="53" rx="3.2" className="layout-card__bg" />
        {miniCoords.map(([cx, cy], i) => (
          <g key={i} transform={`translate(${cx}, ${cy})`}>
            <rect x="0" y="0" width="14.3" height="20" rx="1.6" fill="#f4d03f" />
            <rect x="1.2" y="1.2" width="11.9" height="17.6" rx="1" fill="#ede6d6" />
            <rect x="2.2" y="2.2" width="6.5" height="1.3" rx="0.4" fill="#2a2520" />
            <circle cx="11.2" cy="2.9" r="0.9" fill="#d8ab17" />
            <rect x="2.2" y="4.5" width="9.9" height="7.4" rx="0.5" fill="#312c3c" />
            <rect x="1.2" y="13" width="11.9" height="3.2" fill="#f6de80" />
            <rect x="2.4" y="14" width="6.2" height="1" rx="0.4" fill="#2a2520" />
            <rect x="2.4" y="17" width="7.2" height="0.9" rx="0.4" fill="#b8aa88" />
          </g>
        ))}
        <rect x="13" y="48.5" width="12" height="1.8" rx="0.9" className="layout-card__mark" />
      </svg>
    );
  }

  if (id === 'polaroid') {
    return (
      <svg viewBox="0 0 34 54" className="layout-card__glyph" aria-hidden>
        <rect x="0.5" y="0.5" width="33" height="53" rx="3" fill="#23212a" />
        {[0, 1, 2, 3].map((r) => {
          const y = 3 + r * 11.4;
          return (
            <g key={r}>
              <rect x="7" y={y} width="20" height="10" rx="1" fill="#fcfaf5" />
              <rect x="8.6" y={y + 1.1} width="16.8" height="6.1" rx="0.4" fill="#3b3647" />
              <rect x="9.5" y={y + 8.1} width="5.5" height="0.9" rx="0.4" fill="#bdb5a8" />
            </g>
          );
        })}
        <circle cx="17" cy="50.4" r="1.4" className="layout-card__mark" />
      </svg>
    );
  }

  const cols = layout.columns;
  const rows = layout.rows;
  const gap = id === 'minimal' ? 1.5 : 3;
  const cellW = (34 - gap * (cols + 1)) / cols;
  const cellH = (44 - gap * (rows + 1)) / rows;
  const cells = Array.from({ length: cols * rows }, (_, i) => [i % cols, Math.floor(i / cols)]);
  const split = layout.cellSlots === 2;

  return (
    <svg viewBox="0 0 34 54" className="layout-card__glyph" aria-hidden>
      <rect x="0.5" y="0.5" width="33" height="53" rx="3" className="layout-card__bg" />
      {cells.map(([c, r], i) => {
        const x = gap + c * (cellW + gap);
        const y = gap + r * (cellH + gap);
        if (split) {
          const half = (cellW - 1.4) / 2;
          return (
            <g key={i}>
              <rect x={x} y={y} width={half} height={cellH} rx="1.2" className="layout-card__cell" />
              <rect
                x={x + half + 1.4}
                y={y}
                width={half}
                height={cellH}
                rx="1.2"
                className="layout-card__cell"
              />
              <circle cx={x + cellW / 2} cy={y + cellH - 1.6} r="1" className="layout-card__mark" />
            </g>
          );
        }
        return (
          <rect
            key={i}
            x={x}
            y={y}
            width={cellW}
            height={cellH}
            rx={id === 'minimal' ? '0.6' : '1.4'}
            className="layout-card__cell"
          />
        );
      })}
      {id === 'minimal' ? (
        <rect x="4" y="49.5" width="26" height="1.2" rx="0.6" fill="rgba(255,255,255,0.45)" />
      ) : (
        <rect x="13" y="48.5" width="8" height="2" rx="1" className="layout-card__mark" />
      )}
    </svg>
  );
}

/**
 * Eight collector card editions rendered as miniature metallic trading cards
 * so users immediately see the stock border, inner face, and move-box palette.
 */
export function CardVariantControls({
  style,
  onChange,
  showHoloToggle = true,
}: {
  style: StripStyle;
  onChange: (patch: Partial<StripStyle>) => void;
  showHoloToggle?: boolean;
}) {
  const active: TradingCardVariant = style.cardVariant ?? 'classic';

  return (
    <div className="panel__stack">
      <fieldset className="panel__field">
        <legend>Card edition</legend>
        <div className="edition-grid" role="radiogroup" aria-label="Trading card edition">
          {CARD_PALETTES.map((palette) => {
            const selected = active === palette.id;
            return (
              <button
                key={palette.id}
                type="button"
                role="radio"
                aria-checked={selected}
                aria-label={palette.label}
                title={palette.label}
                className={`edition-tile ${selected ? 'is-selected' : ''}`}
                onClick={() => onChange({ cardVariant: palette.id })}
              >
                <span
                  className="edition-tile__card"
                  style={{
                    background: `linear-gradient(155deg, ${palette.stockHi}, ${palette.stock} 50%, ${palette.stockLo})`,
                    boxShadow: `inset 0 0 0 1px ${palette.stockEdge}`,
                  }}
                  aria-hidden
                >
                  <span className="edition-tile__face" style={{ background: palette.face }}>
                    <span
                      className="edition-tile__art"
                      style={{
                        background: palette.isDark ? '#2c2c38' : palette.windowBg,
                        borderColor: palette.windowEdge,
                      }}
                    />
                    <span
                      className="edition-tile__move"
                      style={{ background: palette.moveDeep }}
                    />
                  </span>
                </span>
                <span className="edition-tile__name">{palette.shortLabel}</span>
              </button>
            );
          })}
        </div>
      </fieldset>

      {showHoloToggle ? (
        <Toggle
          tone="light"
          label="Holographic foil"
          hint="Iridescent prism sheen over the art window and metallic stock border."
          checked={style.cardHolo !== false}
          onChange={(v) => onChange({ cardHolo: v })}
        />
      ) : null}
    </div>
  );
}

/**
 * Miniature graphic art preview rendered inside each Theme Picker tile.
 * Mirrors the exact procedural artwork StripRenderer draws onto the strip.
 */
function ThemeArtSwatch({ theme }: { theme: StripTheme }) {
  const bg = theme.backgroundAlt
    ? `linear-gradient(155deg, ${theme.background}, ${theme.backgroundAlt})`
    : theme.background;

  return (
    <span className={`theme-tile__art theme-tile__art--${theme.pattern}`} style={{ background: bg }} aria-hidden>
      {theme.pattern === 'film' ? (
        <svg viewBox="0 0 96 58" className="theme-tile__svg">
          {/* 35mm sprocket holes down both rails */}
          {[5, 16, 27, 38, 49].map((y) => (
            <g key={y}>
              <rect x="4" y={y} width="5" height="7" rx="1.2" fill="rgba(255,255,255,0.22)" stroke="rgba(255,184,77,0.4)" strokeWidth="0.6" />
              <rect x="87" y={y} width="5" height="7" rx="1.2" fill="rgba(255,255,255,0.22)" stroke="rgba(255,184,77,0.4)" strokeWidth="0.6" />
            </g>
          ))}
          <rect x="16" y="13" width="64" height="32" rx="2" fill="rgba(255,255,255,0.08)" stroke="rgba(255,184,77,0.55)" strokeWidth="1" />
          <text x="48" y="9" textAnchor="middle" fill="#FFB84D" fontSize="5" fontFamily="monospace" fontWeight="700">
            ▸ 400TX 35MM ▸
          </text>
          <text x="48" y="53" textAnchor="middle" fill="rgba(255,184,77,0.75)" fontSize="4.5" fontFamily="monospace" fontWeight="700">
            01A · 02A · 03A
          </text>
        </svg>
      ) : null}

      {theme.pattern === 'atelier' ? (
        <svg viewBox="0 0 96 58" className="theme-tile__svg">
          <rect x="6" y="6" width="84" height="46" fill="none" stroke="rgba(26,24,29,0.24)" strokeWidth="0.9" />
          <path d="M6 14V6h8 M82 6h8v8 M6 44v8h8 M82 52h8v-8" fill="none" stroke="#1A181D" strokeWidth="1.4" />
          <rect x="20" y="14" width="46" height="30" rx="1.5" fill="rgba(26,24,29,0.08)" stroke="rgba(26,24,29,0.2)" strokeWidth="0.8" />
          {/* Vermilion chop seal */}
          <rect x="72" y="34" width="12" height="12" rx="1.8" fill="none" stroke="#E5384F" strokeWidth="1.4" />
          <text x="78" y="42.5" textAnchor="middle" fill="#E5384F" fontSize="7.5" fontWeight="800">
            M
          </text>
        </svg>
      ) : null}

      {theme.pattern === 'coquette' ? (
        <svg viewBox="0 0 96 58" className="theme-tile__svg">
          {/* Silk pearl dots */}
          {[14, 30, 46, 62, 78].map((x) =>
            [12, 28, 44].map((y) => (
              <circle key={`${x}-${y}`} cx={x} cy={y} r="1.4" fill="rgba(255,255,255,0.85)" />
            )),
          )}
          <rect x="6" y="6" width="84" height="46" rx="6" fill="none" stroke="rgba(217,59,107,0.45)" strokeWidth="1" strokeDasharray="3 2.4" />
          <rect x="22" y="16" width="52" height="28" rx="3" fill="rgba(255,255,255,0.9)" stroke="rgba(217,59,107,0.42)" strokeWidth="0.9" />
          {/* Cute crisp vector ribbon bow */}
          <path
            d="M48 16 C43 10 37 13 39 17.5 C40.5 20.5 45 18 48 16 C51 18 55.5 20.5 57 17.5 C59 13 53 10 48 16 Z"
            fill="#D93B6B"
            stroke="#FFFFFF"
            strokeWidth="0.8"
          />
          <path d="M48 16.5 L43 23 L45.5 23.5 L48 18 L50.5 23.5 L53 23 Z" fill="#D93B6B" />
          <circle cx="48" cy="16" r="2" fill="#D93B6B" stroke="#FFFFFF" strokeWidth="0.7" />
        </svg>
      ) : null}

      {theme.pattern === 'gingham' ? (
        <svg viewBox="0 0 96 58" className="theme-tile__svg">
          {/* Woven sunlit gingham plaid */}
          {[0, 24, 48, 72].map((x) => (
            <rect key={`vx-${x}`} x={x} y="0" width="12" height="58" fill="rgba(245,192,66,0.3)" />
          ))}
          {[0, 24, 48].map((y) => (
            <rect key={`hy-${y}`} x="0" y={y} width="96" height="12" fill="rgba(245,192,66,0.3)" />
          ))}
          {/* White sticker-cut photo mat */}
          <rect x="20" y="11" width="56" height="36" rx="4" fill="#FFFDF7" stroke="rgba(180,115,0,0.22)" strokeWidth="0.9" />
          <rect x="25" y="16" width="46" height="26" rx="2" fill="rgba(217,119,6,0.14)" />
        </svg>
      ) : null}

      {theme.pattern === 'checker' ? (
        <svg viewBox="0 0 96 58" className="theme-tile__svg">
          {/* Top & bottom racing checkerboard rails */}
          {[0, 1].map((row) =>
            Array.from({ length: 12 }, (_, col) => (
              <g key={`${row}-${col}`}>
                <rect
                  x={col * 8}
                  y={row * 6}
                  width="8"
                  height="6"
                  fill={(row + col) % 2 === 0 ? '#0E4D38' : '#FBF7F2'}
                />
                <rect
                  x={col * 8}
                  y={46 + row * 6}
                  width="8"
                  height="6"
                  fill={(row + col) % 2 === 0 ? '#0E4D38' : '#FBF7F2'}
                />
              </g>
            )),
          )}
          {/* Offset neo-brutalist frame block */}
          <rect x="26" y="20" width="48" height="22" rx="2.5" fill="#0E4D38" />
          <rect x="22" y="16" width="48" height="22" rx="2.5" fill="#FBF7F2" stroke="#0E4D38" strokeWidth="1.4" />
        </svg>
      ) : null}

      {theme.pattern === 'y2k' ? (
        <svg viewBox="0 0 96 58" className="theme-tile__svg">
          {/* Cyber wireframe grid */}
          {[16, 32, 48, 64, 80].map((x) => (
            <line key={`gx-${x}`} x1={x} y1="0" x2={x} y2="58" stroke="rgba(37,99,235,0.16)" strokeWidth="0.8" />
          ))}
          {[14, 29, 44].map((y) => (
            <line key={`gy-${y}`} x1="0" y1={y} x2="96" y2={y} stroke="rgba(37,99,235,0.16)" strokeWidth="0.8" />
          ))}
          {/* Metallic chrome frame + orbit ring + 4-point cyber star */}
          <rect x="22" y="13" width="52" height="32" rx="5" fill="rgba(255,255,255,0.45)" stroke="#FFFFFF" strokeWidth="2" />
          <ellipse cx="48" cy="29" rx="26" ry="9" transform="rotate(-18 48 29)" fill="none" stroke="#2563EB" strokeWidth="1.2" />
          <path d="M74 10 Q74 16 80 16 Q74 16 74 22 Q74 16 68 16 Q74 16 74 10 Z" fill="#FFFFFF" stroke="#2563EB" strokeWidth="0.7" />
          <path d="M18 39 Q18 43 22 43 Q18 43 18 47 Q18 43 14 43 Q18 43 18 39 Z" fill="#2563EB" />
        </svg>
      ) : null}

      {theme.pattern === 'celestial' ? (
        <svg viewBox="0 0 96 58" className="theme-tile__svg">
          {/* Gold filigree frame */}
          <rect x="6" y="6" width="84" height="46" rx="2" fill="none" stroke="rgba(245,213,118,0.55)" strokeWidth="0.9" />
          {/* Constellation line + stars */}
          <path d="M16 18 L28 13 L39 24 L25 38" fill="none" stroke="rgba(245,213,118,0.32)" strokeWidth="0.7" />
          {[
            [16, 18],
            [28, 13],
            [39, 24],
            [25, 38],
            [74, 15],
            [80, 34],
            [68, 43],
          ].map(([cx, cy], i) => (
            <circle key={i} cx={cx} cy={cy} r="1.2" fill="#F5D576" />
          ))}
          {/* Lunar phase trio */}
          <circle cx="48" cy="29" r="7.5" fill="#F5D576" />
          <circle cx="52" cy="28" r="6.2" fill="#1F173B" />
          <path d="M68 17 Q68 23 74 23 Q68 23 68 29 Q68 23 62 23 Q68 23 68 17 Z" fill="#F5D576" />
        </svg>
      ) : null}

      {theme.pattern === 'riso' ? (
        <svg viewBox="0 0 96 58" className="theme-tile__svg">
          {/* Top punk hazard stripe */}
          <rect x="0" y="0" width="96" height="8" fill="#141418" />
          {[0, 18, 36, 54, 72, 90].map((x) => (
            <polygon key={x} points={`${x},8 ${x + 9},8 ${x + 15},0 ${x + 6},0`} fill="#FF2E6E" />
          ))}
          {/* Halftone dot cluster bottom */}
          {[8, 18, 28, 38, 48, 58, 68, 78, 88].map((x) => (
            <g key={x}>
              <circle cx={x} cy="49" r="2.2" fill="rgba(255,46,110,0.42)" />
              <circle cx={x + 4} cy="42" r="1.3" fill="rgba(20,20,24,0.28)" />
            </g>
          ))}
          {/* Offset riso misregistration frame */}
          <rect x="26" y="17" width="46" height="22" rx="1.5" fill="#FF2E6E" />
          <rect x="22" y="13" width="46" height="22" rx="1.5" fill="#E3FF73" stroke="#141418" strokeWidth="1.6" />
        </svg>
      ) : null}

      {theme.pattern === 'aura' ? (
        <svg viewBox="0 0 96 58" className="theme-tile__svg">
          <defs>
            <radialGradient id="aura-1" cx="22%" cy="24%" r="55%">
              <stop offset="0%" stopColor="#FF9AC8" stopOpacity="0.88" />
              <stop offset="100%" stopColor="#FF9AC8" stopOpacity="0" />
            </radialGradient>
            <radialGradient id="aura-2" cx="80%" cy="32%" r="55%">
              <stop offset="0%" stopColor="#8EE2FF" stopOpacity="0.9" />
              <stop offset="100%" stopColor="#8EE2FF" stopOpacity="0" />
            </radialGradient>
            <radialGradient id="aura-3" cx="50%" cy="84%" r="55%">
              <stop offset="0%" stopColor="#FFE18C" stopOpacity="0.85" />
              <stop offset="100%" stopColor="#FFE18C" stopOpacity="0" />
            </radialGradient>
          </defs>
          <rect width="96" height="58" fill="url(#aura-1)" />
          <rect width="96" height="58" fill="url(#aura-2)" />
          <rect width="96" height="58" fill="url(#aura-3)" />
          <rect x="20" y="13" width="56" height="32" rx="5" fill="rgba(255,255,255,0.34)" stroke="rgba(255,255,255,0.9)" strokeWidth="1.5" />
          <path d="M74 11 Q74 15 78 15 Q74 15 74 19 Q74 15 70 15 Q74 15 74 11 Z" fill="#FFFFFF" />
        </svg>
      ) : null}

      {theme.pattern === 'editorial' ? (
        <svg viewBox="0 0 96 58" className="theme-tile__svg">
          <rect x="0" y="0" width="96" height="5" fill="#A61C34" />
          <text x="8" y="13" fill="#141316" fontSize="6" fontWeight="800" fontFamily="Georgia, serif">
            EDITION 04
          </text>
          <text x="88" y="13" textAnchor="end" fill="#A61C34" fontSize="5" fontWeight="800">
            VOGUE
          </text>
          <line x1="8" y1="16" x2="88" y2="16" stroke="#141316" strokeWidth="0.8" />
          <rect x="8" y="20" width="50" height="30" fill="rgba(20,19,22,0.1)" stroke="#141316" strokeWidth="1" />
          {/* Mini magazine barcode */}
          {[66, 69, 71, 74, 76, 79, 82, 85].map((x, i) => (
            <rect key={x} x={x} y="34" width={i % 3 === 0 ? '2' : '1'} height="16" fill="#141316" />
          ))}
        </svg>
      ) : null}

      {theme.pattern === 'vhs' ? (
        <svg viewBox="0 0 96 58" className="theme-tile__svg">
          {/* Iconic 5-color retro diagonal ribbon */}
          <g transform="translate(66,-6) rotate(42)">
            {['#FF3B6B', '#FF8A00', '#FFD166', '#2FB573', '#3B82F6'].map((c, i) => (
              <rect key={c} x={i * 4.5} y="-10" width="4.8" height="65" fill={c} />
            ))}
          </g>
          {/* Glowing camcorder REC badge */}
          <circle cx="13" cy="14" r="3.2" fill="#FF3B5C" />
          <text x="19" y="16.5" fill="#FFFFFF" fontSize="6.5" fontFamily="monospace" fontWeight="700">
            REC
          </text>
          <text x="10" y="50" fill="rgba(255,255,255,0.68)" fontSize="5.2" fontFamily="monospace" fontWeight="700">
            SP 00:04:26
          </text>
        </svg>
      ) : null}

      {theme.pattern === 'botanical' ? (
        <svg viewBox="0 0 96 58" className="theme-tile__svg">
          {/* Double herbarium specimen border */}
          <rect x="5" y="5" width="86" height="48" fill="none" stroke="rgba(74,107,80,0.55)" strokeWidth="1" />
          <rect x="8.5" y="8.5" width="79" height="41" fill="none" stroke="rgba(158,140,79,0.45)" strokeWidth="0.7" />
          {/* Pressed olive-sage leaf sprig */}
          <path d="M22 42 Q44 28 74 16" fill="none" stroke="#4A6B50" strokeWidth="1.2" strokeLinecap="round" />
          <ellipse cx="36" cy="30" rx="6" ry="2.6" transform="rotate(-38 36 30)" fill="#4A6B50" />
          <ellipse cx="47" cy="31" rx="6.2" ry="2.6" transform="rotate(24 47 31)" fill="#4A6B50" />
          <ellipse cx="56" cy="21" rx="5.6" ry="2.4" transform="rotate(-34 56 21)" fill="#4A6B50" />
          <ellipse cx="66" cy="22" rx="5" ry="2.2" transform="rotate(22 66 22)" fill="#758F6B" />
        </svg>
      ) : null}
    </span>
  );
}

/**
 * Twelve signature graphic art themes, each rendered as a bespoke miniature
 * visual preview tile that applies matching colours + procedural strip art.
 */
export function ThemeControls({
  style,
  onChange,
  hint = 'Each theme dresses your strip with custom artwork, borders, and matched colours.',
  showPatternToggle = false,
}: {
  style: StripStyle;
  onChange: (patch: Partial<StripStyle>) => void;
  hint?: string;
  showLabels?: boolean;
  showPatternToggle?: boolean;
}) {
  return (
    <div className="panel__stack">
      <fieldset className="panel__field">
        <legend>Theme</legend>
        {hint ? <p className="panel__hint">{hint}</p> : null}
        <div className="theme-grid" role="radiogroup" aria-label="Strip design theme">
          {STRIP_THEMES.map((theme) => {
            const selected =
              style.themePattern === theme.pattern &&
              style.background === theme.background &&
              style.accent === theme.accent;
            return (
              <button
                key={theme.id}
                type="button"
                role="radio"
                aria-checked={selected}
                aria-label={`${theme.label} — ${theme.tagline}`}
                className={`theme-tile ${selected ? 'is-selected' : ''}`}
                onClick={() =>
                  onChange({
                    background: theme.background,
                    backgroundAlt: theme.backgroundAlt,
                    accent: theme.accent,
                    frameColor: theme.frameColor,
                    themePattern: theme.pattern,
                  })
                }
              >
                <ThemeArtSwatch theme={theme} />
                <span className="theme-tile__meta">
                  <span className="theme-tile__name">{theme.label}</span>
                  <span className="theme-tile__tag">{theme.tagline}</span>
                </span>
              </button>
            );
          })}
        </div>
      </fieldset>

      {showPatternToggle ? (
        <Toggle
          tone="light"
          label="Graphic theme artwork"
          hint="Turn off for a pure solid/gradient strip using the same colours."
          checked={(style.themePattern ?? 'none') !== 'none'}
          onChange={(on) => {
            if (!on) {
              onChange({ themePattern: 'none' });
            } else {
              const matched = STRIP_THEMES.find(
                (t) => t.background === style.background && t.accent === style.accent,
              );
              onChange({ themePattern: matched?.pattern ?? 'film' });
            }
          }}
        />
      ) : null}
    </div>
  );
}

interface StyleControlsProps {
  style: StripStyle;
  onChange: (patch: Partial<StripStyle>) => void;
}

export function StyleControls({ style, onChange }: StyleControlsProps) {
  const layout = LAYOUT_BY_ID[style.layout];
  const isCard = layout.cellChrome === 'card';
  const isStandalone = !!layout.standalone;

  return (
    <div className="panel">
      {/* Trading Card Collector Studio — shown for BOTH 'card' AND 'card-solo'. */}
      {isCard ? (
        <>
          <div className="panel__card">
            <CardVariantControls style={style} onChange={onChange} />
          </div>

          <div className="panel__card">
            <fieldset className="panel__field">
              <legend>Card identity</legend>
              <label className="panel__input">
                <span>Card name</span>
                <input
                  type="text"
                  value={style.cardName ?? ''}
                  maxLength={22}
                  placeholder={isStandalone ? 'MAKE A MOMENT' : 'FRAME (auto 01-04)'}
                  onChange={(e) => onChange({ cardName: e.target.value })}
                />
              </label>

              <div className="panel__subrow">
                <span className="panel__sublabel">Stage</span>
                <Segmented
                  label="Card stage"
                  value={(style.cardStage ?? 'BASIC') as TradingCardStage}
                  options={CARD_STAGES.map((stage) => ({ value: stage, label: stage }))}
                  onChange={(cardStage) => onChange({ cardStage })}
                />
              </div>

              <Slider
                label="HP"
                tone="light"
                value={style.cardHp ?? 120}
                min={50}
                max={300}
                step={10}
                display={`${style.cardHp ?? 120} HP`}
                onChange={(v) => onChange({ cardHp: v })}
              />
            </fieldset>
          </div>

          <div className="panel__card">
            <fieldset className="panel__field">
              <legend>Moves &amp; ability</legend>
              <div className="panel__split">
                <label className="panel__input panel__input--grow">
                  <span>Move 1 name</span>
                  <input
                    type="text"
                    value={style.cardSkill ?? ''}
                    maxLength={24}
                    placeholder={DEFAULT_CARD_SKILL}
                    onChange={(e) => onChange({ cardSkill: e.target.value })}
                  />
                </label>
                <label className="panel__input panel__input--compact">
                  <span>DMG</span>
                  <input
                    type="text"
                    value={style.cardSkillDamage ?? '60+'}
                    maxLength={5}
                    placeholder="60+"
                    onChange={(e) => onChange({ cardSkillDamage: e.target.value })}
                  />
                </label>
              </div>

              <div className="panel__subrow">
                <span className="panel__sublabel">Energy cost</span>
                <Segmented
                  label="Move 1 energy cost"
                  value={String(style.cardSkillCost ?? 2)}
                  options={[
                    { value: '1', label: '1' },
                    { value: '2', label: '2' },
                    { value: '3', label: '3' },
                  ]}
                  onChange={(v) => onChange({ cardSkillCost: Number(v) })}
                />
              </div>

              <label className="panel__input">
                <span>Move 1 effect</span>
                <input
                  type="text"
                  value={style.cardSkillText ?? DEFAULT_CARD_SKILL_TEXT}
                  maxLength={96}
                  placeholder={DEFAULT_CARD_SKILL_TEXT}
                  onChange={(e) => onChange({ cardSkillText: e.target.value })}
                />
              </label>

              <div className="panel__divider" />

              <div className="panel__split">
                <label className="panel__input panel__input--compact">
                  <span>Tag</span>
                  <input
                    type="text"
                    value={style.cardMove2Tag ?? DEFAULT_CARD_MOVE2_TAG}
                    maxLength={10}
                    placeholder="ABILITY"
                    onChange={(e) => onChange({ cardMove2Tag: e.target.value })}
                  />
                </label>
                <label className="panel__input panel__input--grow">
                  <span>Move 2 / Ability</span>
                  <input
                    type="text"
                    value={style.cardMove2Name ?? DEFAULT_CARD_MOVE2_NAME}
                    maxLength={24}
                    placeholder={DEFAULT_CARD_MOVE2_NAME}
                    onChange={(e) => onChange({ cardMove2Name: e.target.value })}
                  />
                </label>
                <label className="panel__input panel__input--compact">
                  <span>DMG</span>
                  <input
                    type="text"
                    value={style.cardMove2Damage ?? ''}
                    maxLength={5}
                    placeholder="—"
                    onChange={(e) => onChange({ cardMove2Damage: e.target.value })}
                  />
                </label>
              </div>

              <label className="panel__input">
                <span>Move 2 effect</span>
                <input
                  type="text"
                  value={style.cardMove2Text ?? DEFAULT_CARD_MOVE2_TEXT}
                  maxLength={96}
                  placeholder={DEFAULT_CARD_MOVE2_TEXT}
                  onChange={(e) => onChange({ cardMove2Text: e.target.value })}
                />
              </label>
            </fieldset>
          </div>

          <div className="panel__card">
            <fieldset className="panel__field">
              <legend>Stats &amp; collector print</legend>
              <div className="panel__tri">
                <label className="panel__input">
                  <span>Weakness</span>
                  <input
                    type="text"
                    value={style.cardWeakness ?? 'Blink ×2'}
                    maxLength={14}
                    placeholder="Blink ×2"
                    onChange={(e) => onChange({ cardWeakness: e.target.value })}
                  />
                </label>
                <label className="panel__input">
                  <span>Resistance</span>
                  <input
                    type="text"
                    value={style.cardResistance ?? 'Blur -20'}
                    maxLength={14}
                    placeholder="Blur -20"
                    onChange={(e) => onChange({ cardResistance: e.target.value })}
                  />
                </label>
                <label className="panel__input">
                  <span>Retreat</span>
                  <select
                    className="panel__select"
                    value={style.cardRetreat ?? 1}
                    onChange={(e) => onChange({ cardRetreat: Number(e.target.value) })}
                  >
                    <option value={0}>None</option>
                    <option value={1}>1 orb</option>
                    <option value={2}>2 orbs</option>
                    <option value={3}>3 orbs</option>
                  </select>
                </label>
              </div>

              <div className="panel__split">
                <label className="panel__input panel__input--grow">
                  <span>Place / Studio</span>
                  <input
                    type="text"
                    value={style.cardPlace ?? 'STUDIO BOOTH'}
                    maxLength={24}
                    placeholder="STUDIO BOOTH"
                    onChange={(e) => onChange({ cardPlace: e.target.value })}
                  />
                </label>
                <label className="panel__input panel__input--grow">
                  <span>Credit</span>
                  <input
                    type="text"
                    value={style.title}
                    maxLength={24}
                    placeholder="MAKE A MOMENT"
                    onChange={(e) => onChange({ title: e.target.value })}
                  />
                </label>
              </div>

              <label className="panel__input">
                <span>Flavor text</span>
                <textarea
                  rows={2}
                  maxLength={110}
                  value={style.caption}
                  placeholder={DEFAULT_CARD_FLAVOR}
                  onChange={(e) => onChange({ caption: e.target.value })}
                />
              </label>
            </fieldset>
          </div>
        </>
      ) : null}

      {/* Strip sheet & theme controls — omitted for standalone 5:7 single card */}
      {!isStandalone ? (
        <>
          <div className="panel__card">
            <ThemeControls
              style={style}
              onChange={onChange}
              showPatternToggle
              hint={
                isCard
                  ? 'Dresses the uncut press-sheet mat behind the four cards.'
                  : 'Pick a full graphic print theme, then fine-tune colours below.'
              }
            />
          </div>

          <div className="panel__card">
            <fieldset className="panel__field">
              <legend>{isCard ? 'Press sheet background' : 'Background'}</legend>
              <div className="swatches">
                {STRIP_BACKGROUNDS.map((option) => {
                  const selected =
                    style.background === option.color && style.backgroundAlt === option.alt;
                  return (
                    <button
                      key={option.id}
                      type="button"
                      aria-label={option.label}
                      aria-pressed={selected}
                      title={option.label}
                      className={`swatch ${selected ? 'is-selected' : ''}`}
                      style={{
                        background: option.alt
                          ? `linear-gradient(160deg, ${option.color}, ${option.alt})`
                          : option.color,
                      }}
                      onClick={() =>
                        onChange({
                          background: option.color,
                          backgroundAlt: option.alt,
                          frameColor: option.frame,
                        })
                      }
                    />
                  );
                })}
              </div>
              <div className="color-row">
                <label className="color-input">
                  <span>Custom background</span>
                  <input
                    type="color"
                    value={style.background}
                    onChange={(e) =>
                      onChange({
                        background: e.target.value,
                        backgroundAlt: null,
                        frameColor: e.target.value,
                      })
                    }
                    aria-label="Custom background color"
                  />
                </label>
                <label className="color-input">
                  <span>Gradient end</span>
                  <div className="color-input__with-clear">
                    <input
                      type="color"
                      value={style.backgroundAlt ?? style.background}
                      onChange={(e) => onChange({ backgroundAlt: e.target.value })}
                      aria-label="Gradient end color"
                    />
                    {style.backgroundAlt ? (
                      <button
                        type="button"
                        className="btn btn--ghost btn--sm"
                        onClick={() => onChange({ backgroundAlt: null })}
                      >
                        Clear
                      </button>
                    ) : null}
                  </div>
                </label>
              </div>
            </fieldset>
          </div>

          {!isCard ? (
            <div className="panel__card">
              <fieldset className="panel__field">
                <legend>Accent</legend>
                <div className="swatches">
                  {[
                    '#FF3B6B',
                    '#8B5CF6',
                    '#5AD2FF',
                    '#C8FF4D',
                    '#FFD166',
                    '#16151A',
                    '#FFFFFF',
                    '#FF8A00',
                  ].map((color) => (
                    <button
                      key={color}
                      type="button"
                      aria-label={`Accent ${color}`}
                      aria-pressed={style.accent === color}
                      className={`swatch swatch--sm ${style.accent === color ? 'is-selected' : ''}`}
                      style={{
                        background: color,
                        border: color === '#FFFFFF' ? '1px solid #E5E7EB' : undefined,
                      }}
                      onClick={() => onChange({ accent: color })}
                    />
                  ))}
                </div>
                <label className="color-input color-input--full">
                  <span>Custom accent</span>
                  <input
                    type="color"
                    value={style.accent}
                    onChange={(e) => onChange({ accent: e.target.value })}
                    aria-label="Custom accent color"
                  />
                </label>
              </fieldset>
            </div>
          ) : null}

          <div className="panel__card">
            <fieldset className="panel__field">
              <legend>Geometry</legend>
              <div className="panel__sliders">
                <Slider
                  label="Spacing"
                  tone="light"
                  value={style.gutter}
                  min={0.008}
                  max={0.09}
                  step={0.002}
                  display={`${Math.round(style.gutter * 1000) / 10}`}
                  onChange={(v) => onChange({ gutter: v })}
                />
                {!isCard ? (
                  <Slider
                    label="Photo corners"
                    tone="light"
                    value={style.photoRadius}
                    min={0}
                    max={0.09}
                    step={0.002}
                    display={`${Math.round(style.photoRadius * 1000) / 10}`}
                    onChange={(v) => onChange({ photoRadius: v })}
                  />
                ) : null}
                <Slider
                  label="Strip corners"
                  tone="light"
                  value={style.cornerRadius}
                  min={0}
                  max={0.1}
                  step={0.002}
                  display={`${Math.round(style.cornerRadius * 1000) / 10}`}
                  onChange={(v) => onChange({ cornerRadius: v })}
                />
                {!isCard ? (
                  <Slider
                    label="Photo border"
                    tone="light"
                    value={style.borderWidth}
                    min={0}
                    max={0.02}
                    step={0.001}
                    display={
                      style.borderWidth === 0 ? 'None' : `${Math.round(style.borderWidth * 1000) / 10}`
                    }
                    onChange={(v) => onChange({ borderWidth: v })}
                  />
                ) : null}
              </div>
            </fieldset>
          </div>

          {!isCard ? (
            <div className="panel__card">
              <fieldset className="panel__field">
                <legend>Footer</legend>
                <label className="panel__input">
                  <span>Title</span>
                  <input
                    type="text"
                    value={style.title}
                    maxLength={28}
                    placeholder="MAKE A MOMENT"
                    onChange={(e) => onChange({ title: e.target.value })}
                  />
                </label>
                <label className="panel__input">
                  <span>{style.layout === 'polaroid' ? 'Handwritten chin note' : 'Caption'}</span>
                  <input
                    type="text"
                    value={style.caption}
                    maxLength={44}
                    placeholder={
                      style.layout === 'polaroid' ? 'Summer nights…' : 'Add a small caption'
                    }
                    onChange={(e) => onChange({ caption: e.target.value })}
                  />
                </label>
                <Toggle
                  tone="light"
                  label="Show the mark"
                  checked={style.showLogo}
                  onChange={(v) => onChange({ showLogo: v })}
                />
                <Toggle
                  tone="light"
                  label="Show the date"
                  checked={style.showDate}
                  onChange={(v) => onChange({ showDate: v })}
                />
              </fieldset>
            </div>
          ) : null}
        </>
      ) : null}
    </div>
  );
}
