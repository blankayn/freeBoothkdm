import type { StripLayoutId, StripSizeId, StripStyle } from '../../types/photobooth';
import {
  DEFAULT_CARD_SKILL,
  LAYOUT_BY_ID,
  STRIP_BACKGROUNDS,
  STRIP_LAYOUTS,
  STRIP_SIZES,
  STRIP_THEMES,
} from '../../lib/export/stripLayouts';
import { Slider, Toggle } from '../ui/Primitives';

interface LayoutControlsProps {
  layout: StripLayoutId;
  onChange: (id: StripLayoutId) => void;
}

export function LayoutControls({ layout, onChange }: LayoutControlsProps) {
  return (
    <div className="panel">
      <div className="panel__group" role="radiogroup" aria-label="Strip layout">
        {STRIP_LAYOUTS.map((option) => (
          <button
            key={option.id}
            type="button"
            role="radio"
            aria-checked={option.id === layout}
            className={`layout-card ${option.id === layout ? 'is-selected' : ''}`}
            onClick={() => onChange(option.id)}
          >
            <LayoutGlyph id={option.id} />
            <span className="layout-card__name">{option.label}</span>
            <span className="layout-card__blurb">{option.blurb}</span>
          </button>
        ))}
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
            // Visual bar scaled to width relative to XL (2400)
            const barWidth = 18 + (option.width / 2400) * 28;
            return (
              <button
                key={option.id}
                type="button"
                role="radio"
                aria-checked={selected}
                className={`size-card ${selected ? 'is-selected' : ''}`}
                onClick={() => onChange(option.id)}
              >
                <span className="size-card__bar" style={{ width: barWidth }} aria-hidden>
                  <span className="size-card__bar-fill" />
                </span>
                <span className="size-card__name">{option.label}</span>
                <span className="size-card__hint">{option.hint}</span>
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
 * The thumbnail on each layout button, derived from the layout record rather
 * than hardcoded per id -- so a layout added to STRIP_LAYOUTS gets a correct
 * glyph without this switch having to learn about it.
 */
function LayoutGlyph({ id }: { id: StripLayoutId }) {
  const layout = LAYOUT_BY_ID[id];
  const cols = layout.columns;
  const rows = layout.rows;
  const gap = id === 'minimal' ? 1.5 : 3;
  const cellW = (34 - gap * (cols + 1)) / cols;
  // The chin and the name band are shares of photo height, same as the renderer
  // reads them -- so the glyph shows a card's band on top, not just its chin.
  const photoH = cellW / layout.cellAspect;
  const chin = layout.perCellFooter ? photoH * layout.perCellFooter : 0;
  const band = layout.perCellHeader ? photoH * layout.perCellHeader : 0;
  const cellH = (46 - gap * (rows + 1) - (chin + band) * rows) / rows;
  const cells = Array.from({ length: cols * rows }, (_, i) => [i % cols, Math.floor(i / cols)]);
  const split = layout.cellSlots === 2;

  return (
    <svg viewBox="0 0 34 52" className="layout-card__glyph" aria-hidden>
      <rect x="0" y="0" width="34" height="52" rx="3" className="layout-card__bg" />
      {cells.map(([c, r], i) => {
        const x = gap + c * (cellW + gap);
        const cardTop = gap + r * (cellH + chin + band + gap);
        const y = cardTop + band;
        if (split) {
          const half = (cellW - 1) / 2;
          return (
            <g key={i}>
              <rect
                x={x}
                y={y}
                width={half}
                height={cellH}
                rx="1.5"
                className="layout-card__cell"
              />
              <rect
                x={x + half + 1}
                y={y}
                width={half}
                height={cellH}
                rx="1.5"
                className="layout-card__cell"
              />
            </g>
          );
        }
        return (
          <g key={i}>
            {/* A card names itself above the art and signs itself below it. */}
            {layout.cellChrome === 'card' ? (
              <rect
                x={x}
                y={cardTop}
                width={cellW}
                height={Math.max(1, band * 0.78)}
                rx="0.6"
                className="layout-card__mark"
              />
            ) : null}
            <rect x={x} y={y} width={cellW} height={cellH} rx="1.5" className="layout-card__cell" />
            {layout.cellChrome === 'card' ? (
              <rect
                x={x + 1}
                y={y + cellH + chin * 0.22}
                width={cellW - 2}
                height={Math.max(1, chin * 0.46)}
                rx="0.6"
                className="layout-card__mark"
              />
            ) : null}
          </g>
        );
      })}
      {id !== 'minimal' ? <circle cx="17" cy="48" r="1.6" className="layout-card__mark" /> : null}
    </svg>
  );
}

/**
 * Theme presets on their own, so the pre-capture chooser and the full editor
 * offer the same swatches from one definition.
 */
export function ThemeControls({
  style,
  onChange,
  hint = 'One tap sets background + accent together. You can fine-tune below.',
}: {
  style: StripStyle;
  onChange: (patch: Partial<StripStyle>) => void;
  hint?: string;
}) {
  return (
    <fieldset className="panel__field">
      <legend>Theme</legend>
      {hint ? <p className="panel__hint">{hint}</p> : null}
      <div className="swatches">
        {STRIP_THEMES.map((theme) => {
          const selected = style.background === theme.background && style.accent === theme.accent;
          return (
            <button
              key={theme.id}
              type="button"
              aria-label={theme.label}
              aria-pressed={selected}
              title={theme.label}
              className={`swatch swatch--theme ${selected ? 'is-selected' : ''}`}
              style={{
                background: theme.backgroundAlt
                  ? `linear-gradient(160deg, ${theme.background}, ${theme.backgroundAlt})`
                  : theme.background,
              }}
              onClick={() =>
                onChange({
                  background: theme.background,
                  backgroundAlt: theme.backgroundAlt,
                  accent: theme.accent,
                  frameColor: theme.frameColor,
                })
              }
            >
              <span className="swatch__dot" style={{ background: theme.accent }} aria-hidden />
            </button>
          );
        })}
      </div>
    </fieldset>
  );
}

interface StyleControlsProps {
  style: StripStyle;
  onChange: (patch: Partial<StripStyle>) => void;
}

export function StyleControls({ style, onChange }: StyleControlsProps) {
  return (
    <div className="panel">
      <ThemeControls style={style} onChange={onChange} />

      <fieldset className="panel__field">
        <legend>Background</legend>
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
      </div>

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
          <span>Caption</span>
          <input
            type="text"
            value={style.caption}
            maxLength={44}
            placeholder="Add a small caption"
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

      {/* Only the card layout prints an attack, so only it asks for one. */}
      {style.layout === 'card' ? (
        <fieldset className="panel__field">
          <legend>Card</legend>
          <p className="panel__hint">
            The attack printed on all four cards. The caption above becomes its effect line.
          </p>
          <label className="panel__input">
            <span>Skill name</span>
            <input
              type="text"
              value={style.cardSkill ?? ''}
              maxLength={24}
              placeholder={DEFAULT_CARD_SKILL}
              onChange={(e) => onChange({ cardSkill: e.target.value })}
            />
          </label>
        </fieldset>
      ) : null}
    </div>
  );
}
