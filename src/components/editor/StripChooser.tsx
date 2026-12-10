import { useMemo } from 'react';
import { usePhotobooth } from '../../state/photoboothStore';
import { LAYOUT_BY_ID, STRIP_SIZE_BY_ID } from '../../lib/export/stripLayouts';
import { CARD_PALETTE_BY_ID } from '../../lib/export/cardPalettes';
import { measureStrip } from '../../lib/export/StripRenderer';
import { PhotoStripPreview } from './PhotoStripPreview';
import {
  CardVariantControls,
  LayoutControls,
  SizeControls,
  ThemeControls,
} from './StripStyleControls';
import { Button } from '../ui/Primitives';
import { IconChevronLeft, IconChevronRight, IconSparkle } from '../ui/Icons';
import { SHOT_COUNT } from '../../types/photobooth';

interface StripChooserProps {
  onStart: () => void;
  onBack: () => void;
}

const EMPTY_ROLL = new Array(SHOT_COUNT).fill(null);
const NO_OP = () => {};

/**
 * Picks the strip or trading card before the camera ever opens.
 *
 * The preview calls the real `renderStrip` with an empty roll, so every border,
 * crop window, and collector band on screen matches the final PNG export.
 */
export function StripChooser({ onStart, onBack }: StripChooserProps) {
  const style = usePhotobooth((s) => s.stripStyle);
  const size = usePhotobooth((s) => s.stripSize);
  const setStripStyle = usePhotobooth((s) => s.setStripStyle);
  const setStripLayout = usePhotobooth((s) => s.setStripLayout);
  const setStripSize = usePhotobooth((s) => s.setStripSize);

  const createdAt = useMemo(() => Date.now(), []);
  const layout = LAYOUT_BY_ID[style.layout];
  const isCard = layout.cellChrome === 'card';
  const isStandalone = !!layout.standalone;
  const cardPalette = CARD_PALETTE_BY_ID[style.cardVariant ?? 'classic'] ?? CARD_PALETTE_BY_ID.classic;

  const exportMetrics = useMemo(() => {
    const width = STRIP_SIZE_BY_ID[size]?.width ?? 1200;
    return measureStrip(style, width);
  }, [style, size]);

  const cropNote = useMemo(() => {
    const photoAspect = 4 / 5;
    if (Math.abs(layout.cellAspect - photoAspect) < 0.001) {
      return 'Keeps the full 4:5 frame — nothing is trimmed.';
    }
    if (layout.cellAspect > 1.05) {
      const kept = Math.round((photoAspect / layout.cellAspect) * 100);
      return `4:3 collector art window — each shot keeps the middle ${kept}% of its height.`;
    }
    if (layout.cellAspect > photoAspect) {
      const kept = Math.round((photoAspect / layout.cellAspect) * 100);
      return `Square 1:1 cells — each shot keeps the middle ${kept}% of its height.`;
    }
    const kept = Math.round((layout.cellAspect / photoAspect) * 100);
    return `Tall cells — each shot keeps the middle ${kept}% of its width.`;
  }, [layout.cellAspect]);

  const stageAccent = isCard ? cardPalette.stock : style.accent;
  const tiltMode = isCard ? (style.cardHolo !== false ? 'holo' : 'print') : 'print';

  return (
    <div className="chooser" id="main">
      <header className="chooser__top">
        <Button variant="ghost" size="sm" icon={<IconChevronLeft size={17} />} onClick={onBack}>
          Back
        </Button>

        <ol className="studio-steps" aria-label="Booth steps">
          <li className="is-current">
            <span className="studio-steps__num">01</span>
            <span>Design</span>
          </li>
          <li className="studio-steps__sep" aria-hidden />
          <li>
            <span className="studio-steps__num">02</span>
            <span>Shoot</span>
          </li>
        </ol>

        <span className="studio-pill">
          {layout.badge ?? layout.label}
        </span>
      </header>

      <div className="chooser__body">
        <div
          className="chooser__stage"
          style={{ ['--stage-glow' as string]: stageAccent }}
        >
          <div className="chooser__stage-canvas">
            <PhotoStripPreview
              photos={EMPTY_ROLL}
              style={style}
              texts={[]}
              stickers={[]}
              createdAt={createdAt}
              selection={null}
              onSelect={NO_OP}
              onStickersChange={NO_OP}
              onTextsChange={NO_OP}
              interactive={false}
              tiltMode={tiltMode}
            />
          </div>

          <div className="chooser__hud">
            <span className="studio-spec">
              {Math.round(exportMetrics.width)} × {Math.round(exportMetrics.height)} px
            </span>
            <span className="studio-spec studio-spec--muted">
              {isStandalone
                ? `${cardPalette.label}${style.cardHolo !== false ? ' · Holo' : ''}`
                : `${layout.label} · ${layout.columns * layout.rows} frames`}
            </span>
            {isCard && style.cardHolo !== false ? (
              <span className="studio-spec studio-spec--accent">
                <IconSparkle size={12} />
                Hover to tilt foil
              </span>
            ) : null}
          </div>
        </div>

        <div className="chooser__side">
          <div className="chooser__panel">
            <div className="chooser__intro">
              <h1>{isCard ? 'Craft your trading card' : 'Pick your strip'}</h1>
              <p>
                {isCard
                  ? 'Built to real 5:7 collector specs with metallic stock, two-move box, stats, and foil. Fine-tune every word after shooting.'
                  : 'Choose the shape first and the booth frames every shot to match. Fine-tune text, colours, and stickers after.'}
              </p>
            </div>

            <section className="chooser__section">
              <div className="chooser__heading-row">
                <h2 className="chooser__heading">Layout</h2>
                <span className="chooser__count">7 formats</span>
              </div>
              <LayoutControls layout={style.layout} onChange={setStripLayout} />
              <p className="chooser__note">{cropNote}</p>
            </section>

            {isCard ? (
              <section className="chooser__section">
                <div className="chooser__heading-row">
                  <h2 className="chooser__heading">Collector Edition</h2>
                  <span className="chooser__count">{cardPalette.label}</span>
                </div>
                <div className="panel__card panel__card--compact">
                  <CardVariantControls style={style} onChange={setStripStyle} />
                </div>
              </section>
            ) : null}

            {!isStandalone ? (
              <section className="chooser__section">
                <div className="chooser__heading-row">
                  <h2 className="chooser__heading">{isCard ? 'Sheet Theme' : 'Theme'}</h2>
                  <span className="chooser__count">12 designs</span>
                </div>
                <div className="panel__card panel__card--compact">
                  <ThemeControls style={style} onChange={setStripStyle} hint="" />
                </div>
              </section>
            ) : null}

            <section className="chooser__section">
              <div className="chooser__heading-row">
                <h2 className="chooser__heading">Print Resolution</h2>
                <span className="chooser__count">
                  {Math.round(exportMetrics.width)}×{Math.round(exportMetrics.height)}
                </span>
              </div>
              <SizeControls size={size} onChange={setStripSize} />
            </section>
          </div>

          <footer className="chooser__actions">
            <Button size="lg" data-autofocus onClick={onStart}>
              Start shooting
              <IconChevronRight size={18} />
            </Button>
          </footer>
        </div>
      </div>
    </div>
  );
}
