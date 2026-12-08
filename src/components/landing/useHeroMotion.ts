import { useCallback, useLayoutEffect, useRef } from 'react';
import type { RefObject } from 'react';
import gsap from 'gsap';
import { animate, splitText, stagger, utils } from 'animejs';
import type { Camera3DApi } from './Camera3D';

/**
 * The hero's motion, split across three libraries by what each is actually best at.
 *
 * - **three.js** builds the camera model and owns its render loop (see Camera3D).
 * - **GSAP** is the conductor: one master timeline sequences the copy reveal and
 *   the showcase, and it drives the pointer parallax. Timelines are used over
 *   setTimeout chains so an interrupted animation rewinds cleanly instead of
 *   leaving a half-applied transform behind.
 * - **anime.js** handles the two things it does better than GSAP here: splitting
 *   the headline into characters (`splitText`) for a per-glyph reveal, and the
 *   ambient loops on the showcase, which read better with anime's stagger.
 *
 * Nothing is hidden in CSS. Every start state is set here with `gsap.set`, so a
 * visitor with JS disabled or a failed chunk still gets the full hero, and a
 * visitor who asked for reduced motion gets it without any of the movement.
 */
export function useHeroMotion(rootRef: RefObject<HTMLElement | null>) {
  const cameraApi = useRef<Camera3DApi | null>(null);

  const onCameraReady = useCallback((api: Camera3DApi) => {
    cameraApi.current = api;
  }, []);

  useLayoutEffect(() => {
    const root = rootRef.current;
    if (!root) return;

    const prefersReduced =
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    // Split first: the chars have to exist before the timeline can stagger them.
    const title = root.querySelector<HTMLElement>('[data-hero="title"]');
    /*
     * `wrap: 'clip'` gives each glyph its own overflow box so the characters
     * slide up from behind the baseline rather than just fading in.
     *
     * Words are split too, and that is load-bearing: inline-block characters are
     * individually breakable, so without a word wrapper the browser happily
     * splits the headline mid-word ("MOME / NT") at narrow widths.
     */
    const splitter =
      title && !prefersReduced
        ? splitText(title, {
            words: { class: 'hero-word' },
            chars: { class: 'hero-char', wrap: 'clip' },
          })
        : null;
    const chars = (splitter?.chars ?? []) as HTMLElement[];

    const ambient: { pause: () => void }[] = [];

    const ctx = gsap.context(() => {
      const q = gsap.utils.selector(root);
      const eyebrow = q('[data-hero="eyebrow"]');
      const sub = q('[data-hero="sub"]');
      const actions = q('[data-hero="action"]');
      const showcase = q('[data-hero="showcase"]');
      const stage = q('[data-hero="stage"]');

      if (prefersReduced) {
        // Arrive, don't animate. Still clear any inline state from a prior run.
        gsap.set([eyebrow, sub, actions, showcase, stage], { clearProps: 'all' });
        return;
      }

      gsap.set([eyebrow, sub], { opacity: 0, y: 18 });
      gsap.set(actions, { opacity: 0, y: 14 });
      gsap.set(showcase, { opacity: 0, y: 40, rotate: -8, scale: 0.92 });
      if (chars.length) utils.set(chars, { opacity: 0, y: '110%', rotateZ: 6 });

      const tl = gsap.timeline({ defaults: { ease: 'power3.out' } });

      tl.to(eyebrow, { opacity: 1, y: 0, duration: 0.5 }, 0.15)
        // Hand the headline to anime: per-character, rolling out from the left.
        .add(() => {
          if (!chars.length) return;
          animate(chars, {
            opacity: [0, 1],
            y: ['110%', '0%'],
            rotateZ: [6, 0],
            duration: 900,
            delay: stagger(26, { from: 'first' }),
            ease: 'out(3)',
          });
        }, 0.3)
        .to(sub, { opacity: 1, y: 0, duration: 0.6 }, 0.75)
        .to(actions, { opacity: 1, y: 0, duration: 0.5, stagger: 0.08 }, 0.9)
        .to(
          showcase,
          { opacity: 1, y: 0, rotate: -2.5, scale: 1, duration: 1, ease: 'back.out(1.3)' },
          0.85,
        )
        // Punctuate: the 3D camera fires its shutter as the strip lands.
        .add(() => cameraApi.current?.flash(), 1.5);

      // --- ambient loops, anime.js ------------------------------------------
      const frames = root.querySelectorAll<HTMLElement>('[data-hero="frame"]');
      if (frames.length) {
        ambient.push(
          animate(frames, {
            translateY: [0, -5, 0],
            rotateZ: [0, 0.5, 0],
            duration: 5200,
            delay: stagger(340),
            ease: 'inOutSine',
            loop: true,
          }),
        );
      }

      const stickers = root.querySelectorAll<HTMLElement>('[data-hero="sticker"]');
      if (stickers.length) {
        ambient.push(
          animate(stickers, {
            translateY: [0, -11, 0],
            rotateZ: [0, 4.5, 0],
            duration: 4600,
            delay: stagger(420),
            ease: 'inOutQuad',
            loop: true,
          }),
        );
      }

      // --- pointer parallax --------------------------------------------------
      const parallaxX = gsap.quickTo(stage, 'x', { duration: 0.8, ease: 'power3.out' });
      const parallaxY = gsap.quickTo(stage, 'y', { duration: 0.8, ease: 'power3.out' });

      const onPointerMove = (event: PointerEvent) => {
        const nx = (event.clientX / window.innerWidth) * 2 - 1;
        const ny = (event.clientY / window.innerHeight) * 2 - 1;
        parallaxX(nx * 14);
        parallaxY(ny * 10);
        cameraApi.current?.look(nx, ny);
      };

      // Pointer parallax is a mouse affordance; a touch drag already spins the model.
      const fine = window.matchMedia('(pointer: fine)').matches;
      if (fine) window.addEventListener('pointermove', onPointerMove, { passive: true });

      return () => {
        if (fine) window.removeEventListener('pointermove', onPointerMove);
      };
    }, root);

    return () => {
      for (const loop of ambient) loop.pause();
      ctx.revert();
      splitter?.revert();
    };
  }, [rootRef]);

  return { onCameraReady };
}
