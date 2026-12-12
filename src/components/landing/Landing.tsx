import { lazy, Suspense, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { Button, Sheet } from '../ui/Primitives';
import { Logo, IconSparkle, IconHand, IconSticker, IconLayout, IconDownload } from '../ui/Icons';
import { GESTURE_HINTS } from '../../lib/mediapipe/GestureManager';
import { STRIP_LAYOUTS } from '../../lib/export/stripLayouts';
import type { StripLayout, StripLayoutId } from '../../types/photobooth';
import { useHeroMotion } from './useHeroMotion';
import { useSectionMotion } from './useSectionMotion';

/* Lazy: three.js and the scene are the heaviest thing on the page, and the copy must not wait for them. */
const HeroScene = lazy(() => import('./HeroScene').then((m) => ({ default: m.HeroScene })));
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

/** Target height for every strip mini, so their labels share a baseline. */
const MINI_HEIGHT = 168;

const COUNT_WORDS = ['No', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine'];

/** The room code RoomJoin generates is five characters (see its `slice(0, 5)`). */
const ROOM_CODE_SAMPLE = ['W', 'E', 'B', '6', 'K'];

/**
 * One dark page, top to bottom: the three.js hero, then three numbered
 * sections (how it works, the strips, the partner booth) and a close. The
 * sections are ruled rather than boxed, so the hero's room carries on down
 * the page instead of giving way to a stack of cards.
 */
export function Landing({ onOpen, onPickLayout, cameraSupported }: LandingProps) {
  const [howOpen, setHowOpen] = useState(false);
  const [showCouple, setShowCouple] = useState(false);
  /** The 3D headline is the visible one; the DOM h1 only shows if WebGL can't start. */
  const [sceneFailed, setSceneFailed] = useState(false);
  const rootRef = useRef<HTMLElement>(null);
  const { onSceneReady } = useHeroMotion(rootRef);
  useSectionMotion(rootRef);

  return (
    <main className="landing dark-scope" id="main" ref={rootRef}>
      {/* ---- hero: one three.js scene, copy in a band beneath it ------------ */}
      <section className="hero3d" aria-labelledby="hero-title" data-hero="section">
        <div className="hero3d__stage">
          {sceneFailed ? null : (
            <Suspense
              fallback={<div className="hero3d__scene hero3d__scene--loading" aria-hidden />}
            >
              <HeroScene onReady={onSceneReady} onUnavailable={() => setSceneFailed(true)} />
            </Suspense>
          )}

          <header className="landing__bar hero3d__bar">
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

          <h1
            id="hero-title"
            className={sceneFailed ? 'hero3d__title' : 'sr-only'}
            data-hero="title"
          >
            Make a <span className="lp-title-accent">moment</span>
          </h1>

          {sceneFailed ? null : (
            <span className="hero3d__hint" data-hero="hint" aria-hidden>
              <span className="hero3d__hint-dot" /> Drag the camera · click to flash
            </span>
          )}
        </div>

        <div className="hero3d__band">
          <div className="hero3d__lede">
            <p className="landing__eyebrow" data-hero="eyebrow">
              <span className="landing__dot" aria-hidden />
              Browser photobooth
            </p>
            <p className="landing__sub" data-hero="sub">
              Pick your strip, take four shots, save it. On your own, nothing leaves your browser.
              With someone across the room, your camera goes straight to their device and nowhere
              else.
            </p>
          </div>

          <div className="hero3d__actions">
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
              <p className="landing__note" data-hero="sub">
                Runs on the browser you already have. Nothing is stored on a server.
              </p>
            )}
          </div>
        </div>
      </section>

      {/* ---- 01 — how --------------------------------------------------- */}
      <section className="lp-section" id="how" aria-labelledby="how-title">
        <SectionHead
          n={1}
          label="How it works"
          id="how-title"
          title="Four steps, in order"
          note="The strip is chosen first, so the booth can frame every shot to match. What you see is what saves."
        />

        <ol className="lp-steps">
          {STEPS.map((step, i) => (
            <li className="lp-step" key={step.title} data-reveal="item">
              <div className="lp-step__top">
                <span className="lp-step__num">{pad(i + 1)}</span>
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
          <span className="lp-more__arrow" aria-hidden>
            →
          </span>
        </button>
      </section>

      {/* ---- 02 — strips -------------------------------------------------- */}
      <section className="lp-section" id="strips" aria-labelledby="strips-title">
        <SectionHead
          n={2}
          label="Strips"
          id="strips-title"
          title={`${COUNT_WORDS[STRIP_LAYOUTS.length] ?? STRIP_LAYOUTS.length} strips, chosen first`}
          note="Every layout is a real render target, not a filter over the same photo. Pick one to open the booth with it."
        />

        {/* A shelf: every mini stands on one shared line, labels underneath. */}
        <ul className="lp-shelf">
          {STRIP_LAYOUTS.map((layout) => (
            <li className="lp-shelf__item" key={layout.id} data-reveal="item">
              <button
                type="button"
                className="lp-strip"
                disabled={!cameraSupported}
                onClick={() => onPickLayout(layout.id)}
              >
                <span className="lp-strip__art">
                  <StripMini layout={layout} />
                </span>
                <span className="lp-strip__label">
                  <span className="lp-strip__title">{layout.label}</span>
                  {layout.badge ? <span className="lp-strip__badge">{layout.badge}</span> : null}
                </span>
                <span className="lp-strip__body">{layout.blurb}</span>
              </button>
            </li>
          ))}
        </ul>
      </section>

      {/* ---- 03 — partner ------------------------------------------------- */}
      <section className="lp-section" id="partner" aria-labelledby="partner-title">
        <SectionHead
          n={3}
          label="Partner booth"
          id="partner-title"
          title={
            <>
              Two people, one strip,
              <br />
              one shutter
            </>
          }
        />

        <div className="lp-partner">
          <div className="lp-partner__copy" data-reveal="item">
            <p className="lp-partner__lede">
              Share a five-character room code. Video runs directly between your two devices,
              encrypted, the countdown is synced, and the Duo layout lands each frame split down the
              middle — your half beside theirs.
            </p>

            <div className="lp-partner__row">
              <span className="lp-code" aria-hidden data-code>
                {ROOM_CODE_SAMPLE.map((char) => (
                  <span className="lp-code__key" key={char}>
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

            <p className="lp-partner__fine">
              Our room server only introduces your devices. Your video and photos never pass through
              it.
            </p>
          </div>

          {/* Two devices, one wire, and the strip they make together. */}
          <div className="lp-pair" aria-hidden data-reveal="item">
            <div className="lp-pair__devices">
              <figure className="lp-pair__device">
                <span className="lp-pair__screen lp-pair__screen--you" />
                <figcaption>You</figcaption>
              </figure>
              <span className="lp-pair__wire">
                <span className="lp-pair__pulse" data-pulse />
              </span>
              <figure className="lp-pair__device">
                <span className="lp-pair__screen lp-pair__screen--them" />
                <figcaption>Them</figcaption>
              </figure>
            </div>
            <div className="lp-pair__strip">
              {[0, 1, 2, 3].map((i) => (
                <span className="lp-pair__frame" key={i}>
                  <i className="lp-pair__half lp-pair__half--you" />
                  <i className="lp-pair__half lp-pair__half--them" />
                </span>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* ---- close + footer ----------------------------------------------- */}
      <section className="lp-close" aria-labelledby="close-title">
        <div className="lp-close__inner" data-reveal="item">
          <h2 className="lp-close__title" id="close-title">
            Go make
            <br />a moment.
          </h2>
          <div className="lp-close__cta">
            <Button
              size="lg"
              onClick={onOpen}
              disabled={!cameraSupported}
              icon={<span className="lp-shutter" aria-hidden />}
            >
              OPEN THE BOOTH
            </Button>
            <p className="lp-close__fine">No account · Nothing stored · Runs in your browser</p>
          </div>
        </div>
      </section>

      <footer className="lp-foot">
        <div className="lp-foot__inner">
          <span className="lp-foot__brand">
            <Logo size={18} />
            MAKE A MOMENT
          </span>
          <nav className="lp-foot__nav" aria-label="Footer">
            <a href="#how">How it works</a>
            <a href="#strips">Strips</a>
            <a href="#partner">Partner booth</a>
          </nav>
          {/* CC BY 4.0 asks for the title, author, licence and a note that it was changed. */}
          <p className="lp-foot__credit">
            Hero scene adapted from{' '}
            <a
              href="https://community.spline.design/file/ed8745f2-9694-4e88-b5d9-0d1630aa63e7"
              target="_blank"
              rel="noreferrer"
            >
              &ldquo;Impact full heading&rdquo;
            </a>{' '}
            by misterhs.002,{' '}
            <a href="https://creativecommons.org/licenses/by/4.0/" target="_blank" rel="noreferrer">
              CC BY 4.0
            </a>
            . Rebuilt in three.js with our own camera and copy.
          </p>
        </div>
      </footer>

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
          Camera frames are processed on this device and are never uploaded. In a partner booth,
          video and photos go directly to your partner&rsquo;s device, encrypted. Custom stickers
          stay in your browser&rsquo;s local storage.
        </p>
      </Sheet>
    </main>
  );
}

const pad = (n: number) => String(n).padStart(2, '0');

/** A section's running head: index and label, the heading, and an optional note. */
function SectionHead({
  n,
  label,
  id,
  title,
  note,
}: {
  n: number;
  label: string;
  id: string;
  title: ReactNode;
  note?: string;
}) {
  return (
    <header className="lp-head" data-reveal="item">
      <p className="lp-index">
        <span className="lp-index__n">{pad(n)}</span>
        {label}
      </p>
      <h2 className="lp-h2" id={id}>
        {title}
      </h2>
      {note ? <p className="lp-head__note">{note}</p> : null}
    </header>
  );
}

const STEPS = [
  {
    title: 'Pick your strip',
    body: 'Layout, colour and size before the camera opens. Square-cell strips tell you up front how much of each shot they keep.',
    icon: <IconLayout />,
  },
  {
    title: 'Let the camera in',
    body: 'One browser prompt, then the preview is live. No sign-up, and nothing is uploaded.',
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
