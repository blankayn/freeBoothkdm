import { lazy, Suspense, useRef, useState } from 'react';
import { Button, Sheet } from '../ui/Primitives';
import { Logo, IconSparkle, IconHand, IconSticker, IconLayout, IconDownload } from '../ui/Icons';
import { BUILT_IN_STICKERS } from '../../lib/stickers/stickerLibrary';
import { GESTURE_HINTS } from '../../lib/mediapipe/GestureManager';
import { STRIP_LAYOUTS } from '../../lib/export/stripLayouts';
import type { StripLayout, StripLayoutId } from '../../types/photobooth';
import { useHeroMotion } from './useHeroMotion';

const Camera3D = lazy(() => import('./Camera3D').then((m) => ({ default: m.Camera3D })));
/*
 * Lazy on purpose. RoomJoin reaches Supabase Realtime through the couple store,
 * and a static import put the whole realtime client on the landing page's
 * critical path for a feature most visitors never open.
 */
const RoomJoin = lazy(() => import('../couple/RoomJoin').then((m) => ({ default: m.RoomJoin })));

interface LandingProps {
  onOpen: () => void;
  onPickLayout: (id: StripLayoutId) => void;
  cameraSupported: boolean;
}

const SHOWCASE_STICKERS = ['heart', 'sparkle', 'star5', 'boba'];

/** Target height for every strip mini, so their labels share a baseline. */
const MINI_HEIGHT = 168;

const COUNT_WORDS = ['No', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine'];

/** The room code RoomJoin generates is five characters (see its `slice(0, 5)`). */
const ROOM_CODE_SAMPLE = ['W', 'E', 'B', '6', 'K'];

/**
 * The landing page is built as a photo strip: four numbered frames stacked down
 * a dark page, flanked by the rails you get along the edge of a real strip. The
 * numbering is not decoration -- it matches the four shots the booth takes, so
 * the page explains the product by being shaped like its output.
 */
export function Landing({ onOpen, onPickLayout, cameraSupported }: LandingProps) {
  const [howOpen, setHowOpen] = useState(false);
  const [showCouple, setShowCouple] = useState(false);
  const rootRef = useRef<HTMLElement>(null);
  const { onCameraReady } = useHeroMotion(rootRef);

  return (
    <main className="landing dark-scope" id="main" ref={rootRef}>
      <div className="landing__grain" aria-hidden />

      <header className="landing__bar">
        <span className="landing__brand">
          <Logo size={24} />
          <span>MAKE A MOMENT</span>
        </span>
        <nav className="lp-nav" aria-label="Sections">
          <a href="#how">How it works</a>
          <a href="#strips">Strips</a>
          <a href="#partner">Partner booth</a>
        </nav>
      </header>

      {/* ---- FRAME 01 — hero ------------------------------------------- */}
      <section className="lp-section lp-section--hero">
        <span className="lp-rail" aria-hidden>
          4 shots · no upload · no account ·
        </span>

        <div className="lp-cell lp-hero">
          <div className="lp-cell__meta">
            <FrameTag n={1} />
            <span className="lp-live">
              <span className="lp-live__dot" aria-hidden />
              LIVE
            </span>
          </div>

          <div className="lp-hero__copy">
            <p className="landing__eyebrow" data-hero="eyebrow">
              <span className="landing__dot" aria-hidden />
              Browser photobooth
            </p>
            <h1 className="landing__title" data-hero="title">
              MAKE A<br />
              <span className="lp-title-accent">MOMENT</span>
            </h1>
            <p className="landing__sub" data-hero="sub">
              Pick your strip, take four shots, save it. On your own or with someone across the room
              — and nothing ever leaves your browser.
            </p>

            <div className="landing__cta">
              <Button
                size="lg"
                onClick={onOpen}
                disabled={!cameraSupported}
                data-hero="action"
                icon={<span className="lp-shutter" aria-hidden />}
              >
                OPEN THE BOOTH
              </Button>
              <button
                className="landing__secondary"
                onClick={() => setShowCouple(true)}
                disabled={!cameraSupported}
                data-hero="action"
              >
                Booth with a partner
              </button>
            </div>

            {!cameraSupported ? (
              <p className="landing__warning" role="alert">
                This browser does not expose a camera API. Try Chrome, Edge, Firefox, or Safari over
                HTTPS.
              </p>
            ) : (
              <p className="landing__note">
                Runs on the browser you already have. Photos stay on this device.
              </p>
            )}
          </div>

          <div className="lp-hero__visual">
            <div className="landing__camera" data-hero="stage" aria-hidden>
              <Suspense
                fallback={
                  <div className="camera3d camera3d--loading" aria-hidden>
                    <div className="camera3d__spinner" />
                  </div>
                }
              >
                <Camera3D onReady={onCameraReady} />
              </Suspense>
            </div>

            <div className="lp-hero__aside">
              <StripShowcase />
              <span className="lp-hand" aria-hidden>
                four shots,
                <br />
                then it&rsquo;s yours
              </span>
            </div>
          </div>
        </div>

        <span className="lp-rail" aria-hidden>
          make a moment · browser photobooth ·
        </span>
      </section>

      {/* ---- FRAME 02 — how -------------------------------------------- */}
      <section className="lp-section" id="how">
        <div className="lp-head">
          <div>
            <FrameTag n={2} />
            <h2 className="lp-h2">Four steps, in order</h2>
          </div>
          <p className="lp-head__note">
            The strip is chosen first, so the booth can frame every shot to match. What you see is
            what saves.
          </p>
        </div>

        <ol className="lp-steps">
          {STEPS.map((step, i) => (
            <li className="lp-cell lp-cell--paper lp-step" key={step.title}>
              <div className="lp-step__top">
                <span className="lp-num">{String(i + 1).padStart(2, '0')}</span>
                <span className="lp-step__icon" aria-hidden>
                  {step.icon}
                </span>
              </div>
              <h3 className="lp-step__title">{step.title}</h3>
              <p className="lp-step__body">{step.body}</p>
            </li>
          ))}
        </ol>

        <button className="lp-more" onClick={() => setHowOpen(true)}>
          Everything the booth does — effects, stickers, hand tracking
        </button>
      </section>

      {/* ---- FRAME 03 — strips ------------------------------------------ */}
      <section className="lp-section" id="strips">
        <div className="lp-cell lp-cell--dark">
          <div className="lp-head">
            <div>
              <FrameTag n={3} />
              <h2 className="lp-h2">
                {COUNT_WORDS[STRIP_LAYOUTS.length] ?? STRIP_LAYOUTS.length} strips, chosen first
              </h2>
            </div>
            <p className="lp-head__note">
              Every layout is a real render target, not a filter over the same photo. Colour and
              size are chosen separately.
            </p>
          </div>

          <ul className="lp-strips">
            {STRIP_LAYOUTS.map((layout) => (
              <li className="lp-strip" key={layout.id}>
                <button
                  type="button"
                  className={`lp-strip__btn${layout.cellChrome === 'card' ? ' lp-strip__btn--card' : ''}`}
                  disabled={!cameraSupported}
                  onClick={() => onPickLayout(layout.id)}
                >
                  {layout.badge ? <span className="lp-strip__badge">{layout.badge}</span> : null}
                  <span className="lp-strip__art">
                    <StripMini layout={layout} />
                  </span>
                  <div className="lp-strip__info">
                    <h3 className="lp-strip__title">{layout.label}</h3>
                    <p className="lp-strip__body">{layout.blurb}</p>
                  </div>
                </button>
              </li>
            ))}
          </ul>
        </div>
      </section>

      {/* ---- FRAME 04 — partner ----------------------------------------- */}
      <section className="lp-section" id="partner">
        <div className="lp-cell lp-cell--paper lp-partner">
          <div className="lp-partner__copy">
            <FrameTag n={4} />
            <h2 className="lp-h2">
              Two people,
              <br />
              one strip, one shutter
            </h2>
            <p className="lp-partner__lede">
              Share a five-character room code. Both cameras stay local, the countdown is synced,
              and the Duo layout lands each frame split down the middle — your half beside theirs.
            </p>

            <div className="lp-partner__row">
              <span className="lp-code" aria-hidden>
                {ROOM_CODE_SAMPLE.map((char, i) => (
                  <span
                    className={`lp-code__key${i === ROOM_CODE_SAMPLE.length - 1 ? ' is-accent' : ''}`}
                    key={char}
                  >
                    {char}
                  </span>
                ))}
              </span>
              <Button
                variant="dark"
                onClick={() => setShowCouple(true)}
                disabled={!cameraSupported}
              >
                Start a room
              </Button>
            </div>

            <p className="lp-partner__fine">The code is the only thing that travels between you.</p>
          </div>

          <div className="lp-link" aria-hidden>
            <figure className="lp-link__end">
              <div className="lp-link__tile lp-link__tile--you">YOU</div>
              <figcaption>LOCAL</figcaption>
            </figure>
            <span className="lp-link__wire">
              <svg width="34" height="20" viewBox="0 0 34 20" fill="none">
                <path d="M2 10h30" stroke="currentColor" strokeWidth="1.6" strokeDasharray="4 4" />
                <circle cx="17" cy="10" r="5" fill="var(--accent)" />
              </svg>
              SYNCED
            </span>
            <figure className="lp-link__end">
              <div className="lp-link__tile lp-link__tile--them">THEM</div>
              <figcaption>REMOTE</figcaption>
            </figure>
          </div>
        </div>
      </section>

      {/* ---- close ------------------------------------------------------- */}
      <section className="lp-section lp-section--close">
        <div className="lp-close">
          <h2 className="lp-close__title">
            Go make
            <br />a moment
          </h2>
          <Button
            variant="dark"
            size="lg"
            onClick={onOpen}
            disabled={!cameraSupported}
            icon={<span className="lp-shutter lp-shutter--light" aria-hidden />}
          >
            OPEN THE BOOTH
          </Button>
        </div>
        <footer className="lp-foot">
          <span className="lp-foot__brand">MAKE A MOMENT</span>
          <span className="lp-foot__fine">No account · No upload · Runs in your browser</span>
        </footer>
      </section>

      <Sheet
        open={showCouple}
        title="Booth with a partner"
        tone="light"
        onClose={() => setShowCouple(false)}
      >
        <Suspense fallback={<p className="room-join__title">Loading…</p>}>
          <RoomJoin
            onDone={() => {
              setShowCouple(false);
              onOpen();
            }}
            onCancel={() => setShowCouple(false)}
          />
        </Suspense>
      </Sheet>

      <Sheet open={howOpen} title="How it works" tone="light" onClose={() => setHowOpen(false)}>
        <ol className="how">
          <li>
            <span className="how__icon">
              <IconLayout />
            </span>
            <div>
              <h3>Pick your strip first</h3>
              <p>
                Choose the layout, colour, and size before the camera opens. The booth then frames
                every shot to match, so what you see is what prints.
              </p>
            </div>
          </li>
          <li>
            <span className="how__icon">
              <IconSparkle />
            </span>
            <div>
              <h3>Pick something weird</h3>
              <p>
                Ten live effects, from a gentle spherical lens to full VHS breakdown. Every one runs
                on your camera in real time.
              </p>
            </div>
          </li>
          <li>
            <span className="how__icon">
              <IconSticker />
            </span>
            <div>
              <h3>Decorate</h3>
              <p>
                Drag, scale, and spin stickers — or upload your own. Pin a pair of shades to your
                face and they will stay there as you move.
              </p>
            </div>
          </li>
          <li>
            <span className="how__icon">
              <IconHand />
            </span>
            <div>
              <h3>Use your hands</h3>
              <p>Optional hand tracking turns gestures into controls:</p>
              <ul className="how__gestures">
                {GESTURE_HINTS.map((hint) => (
                  <li key={hint.gesture}>
                    <span aria-hidden>{hint.icon}</span>
                    {hint.does}
                  </li>
                ))}
              </ul>
            </div>
          </li>
          <li>
            <span className="how__icon">
              <IconDownload />
            </span>
            <div>
              <h3>Four shots, then save</h3>
              <p>
                Your strip is already set up, so the last step is just saving it — a high-resolution
                PNG, or share it straight from your phone. Want to fiddle first? The editor is still
                there.
              </p>
            </div>
          </li>
          <li>
            <span className="how__icon">
              <IconHand />
            </span>
            <div>
              <h3>Or bring someone</h3>
              <p>
                Host a room, share the five-letter code, and your partner joins from their own
                device. One countdown fires both shutters at the same moment and you each end up
                with the same strip.
              </p>
            </div>
          </li>
        </ol>
        <p className="how__privacy">
          Camera frames are processed on this device and are never uploaded. Custom stickers stay in
          your browser&rsquo;s local storage.
        </p>
      </Sheet>
    </main>
  );
}

/** The strip-frame counter that runs down the page. */
function FrameTag({ n }: { n: number }) {
  return <p className="lp-num lp-num--tag">FRAME {String(n).padStart(2, '0')} / 04</p>;
}

const STEPS = [
  {
    title: 'Pick your strip',
    body: 'Layout, colour and size before the camera opens. Square-cell strips tell you up front how much of each shot they keep.',
    icon: <IconLayout />,
  },
  {
    title: 'Let the camera in',
    body: 'One browser prompt, then the preview is live. No sign-up, no upload, no server in the middle.',
    icon: <IconSparkle />,
  },
  {
    title: 'Four shots',
    body: 'A countdown per frame, filters and stickers live, and the strip filling in beside you as you go. Retake any cell.',
    icon: <IconSticker />,
  },
  {
    title: 'Save it',
    body: 'The preview is the render, so saving is one tap. Keep going into the editor only if you want to.',
    icon: <IconDownload />,
  },
];

/**
 * A miniature of a strip layout, built from the same record the renderer uses.
 * Driving it off STRIP_LAYOUTS means the landing page cannot drift out of step
 * with the layouts the booth actually offers.
 */
function StripMini({ layout }: { layout: StripLayout }) {
  const count = layout.columns * layout.rows;
  const slots = layout.cellSlots ?? 1;
  const light = layout.id === 'polaroid' || layout.id === 'minimal';

  if (layout.id === 'card-solo') {
    return (
      <div className="lp-mini-card lp-mini-card--solo" aria-hidden>
        <div className="lp-mini-card__face">
          <div className="lp-mini-card__head">
            <span className="lp-mini-card__stage">BASIC</span>
            <span className="lp-mini-card__hp">
              120
              <i className="lp-mini-card__orb" />
            </span>
          </div>
          <div className="lp-mini-card__art">
            <span className="lp-mini-card__glint" />
          </div>
          <div className="lp-mini-card__info" />
          <div className="lp-mini-card__moves">
            <span className="lp-mini-card__row">
              <i className="lp-mini-card__pip" />
              <i className="lp-mini-card__bar" />
              <i className="lp-mini-card__dmg" />
            </span>
            <span className="lp-mini-card__row">
              <i className="lp-mini-card__tag" />
              <i className="lp-mini-card__bar lp-mini-card__bar--short" />
            </span>
          </div>
          <div className="lp-mini-card__stats">
            <i />
            <i />
            <i />
          </div>
          <div className="lp-mini-card__foot">
            <i className="lp-mini-card__credit" />
            <i className="lp-mini-card__star" />
          </div>
        </div>
      </div>
    );
  }

  if (layout.id === 'card') {
    return (
      <div className="lp-mini lp-mini--sheet" data-layout={layout.id} aria-hidden>
        <div className="lp-mini__grid lp-mini__grid--cards">
          {[0, 1, 2, 3].map((i) => (
            <div className="lp-mini-card lp-mini-card--sheet" key={i}>
              <div className="lp-mini-card__face">
                <div className="lp-mini-card__head">
                  <i className="lp-mini-card__bar lp-mini-card__bar--head" />
                  <i className="lp-mini-card__orb" />
                </div>
                <div className="lp-mini-card__art" data-tone={i} />
                <div className="lp-mini-card__moves" />
                <div className="lp-mini-card__foot">
                  <i className="lp-mini-card__credit" />
                  <i className="lp-mini-card__star" />
                </div>
              </div>
            </div>
          ))}
        </div>
        <div className="lp-mini__foot" style={{ ['--foot' as string]: '2' }} />
      </div>
    );
  }

  const cellW = 1 / layout.columns;
  const ratio = layout.rows * (cellW / layout.cellAspect + (layout.perCellFooter ?? 0) * cellW);

  return (
    <div
      className={`lp-mini${light ? ' lp-mini--light' : ''}`}
      data-layout={layout.id}
      style={{
        ['--mini-cols' as string]: String(layout.columns),
        width: `clamp(38px, calc(${MINI_HEIGHT}px / ${ratio}), 112px)`,
      }}
      aria-hidden
    >
      <div className="lp-mini__grid">
        {Array.from({ length: count }, (_, i) => (
          <div
            className={`lp-mini__shot${layout.id === 'polaroid' ? ' lp-mini__shot--polaroid' : ''}`}
            key={i}
          >
            <div className="lp-mini__cell" style={{ aspectRatio: String(layout.cellAspect) }}>
              {Array.from({ length: slots }, (_, s) => (
                <span className="lp-mini__slot" key={s} data-tone={(i + s) % 4} />
              ))}
              {slots === 2 ? <span className="lp-mini__seam-dot" /> : null}
            </div>
            {layout.perCellFooter ? <span className="lp-mini__chin" /> : null}
          </div>
        ))}
      </div>
      <div className="lp-mini__foot" style={{ ['--foot' as string]: String(layout.footerScale) }} />
    </div>
  );
}

/**
 * An illustrative strip, not a fake photo. The frames are abstract gradients so
 * nothing here pretends to be a real person's picture.
 */
function StripShowcase() {
  const frames = [
    { from: '#FFB6C8', to: '#FF6B8A', tilt: '-1.2deg' },
    { from: '#B8E4FF', to: '#5AA8FF', tilt: '0.8deg' },
    { from: '#FFE59E', to: '#FFB13D', tilt: '-0.6deg' },
    { from: '#D9C6FF', to: '#8B5CF6', tilt: '1deg' },
  ];

  return (
    <div className="showcase" data-hero="showcase" aria-hidden>
      <div className="showcase__strip">
        {frames.map((frame, i) => (
          <div
            key={i}
            className="showcase__frame"
            data-hero="frame"
            style={{
              background: `linear-gradient(155deg, ${frame.from}, ${frame.to})`,
              ['--tilt' as string]: frame.tilt,
            }}
          >
            <span className="showcase__face" />
          </div>
        ))}
        <div className="showcase__footer">
          <Logo size={18} />
          <span>MAKE A MOMENT</span>
        </div>
      </div>

      {SHOWCASE_STICKERS.map((id, i) => {
        const asset = BUILT_IN_STICKERS.find((s) => s.id === id);
        if (!asset) return null;
        return (
          <img
            key={id}
            src={asset.src}
            alt=""
            className={`showcase__sticker showcase__sticker--${i + 1}`}
            data-hero="sticker"
          />
        );
      })}
    </div>
  );
}
