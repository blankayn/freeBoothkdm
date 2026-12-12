import { useCallback, useLayoutEffect, useRef } from 'react';
import type { RefObject } from 'react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import type { HeroSceneApi } from './HeroScene';

gsap.registerPlugin(ScrollTrigger);

/**
 * The hero's page-side motion. Work is split by what each library is best at:
 *
 * - **three.js** renders the scene (HeroScene).
 * - **anime.js** animates inside it: the letter rises and hover hops, the
 *   camera dropping onto the ledge, the shutter, the light sweeping the chrome.
 * - **GSAP** (this hook) conducts the DOM: one timeline brings the copy in under
 *   the scene's entrance, ScrollTrigger scrubs the scene as the hero leaves, and
 *   pointer positions are handed to the scene, which damps them in its own loop.
 *
 * Nothing is hidden in CSS. Start states are set here with `gsap.set`, so a
 * visitor with JS off or a failed chunk still gets the whole hero, and a visitor
 * who asked for reduced motion gets it without the movement.
 */
export function useHeroMotion(rootRef: RefObject<HTMLElement | null>) {
  const sceneApi = useRef<HeroSceneApi | null>(null);

  const onSceneReady = useCallback((api: HeroSceneApi) => {
    sceneApi.current = api;
  }, []);

  useLayoutEffect(() => {
    const root = rootRef.current;
    if (!root) return;

    const prefersReduced =
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    const ctx = gsap.context(() => {
      const q = gsap.utils.selector(root);
      const section = q('[data-hero="section"]')[0];
      const bar = q('.hero3d__bar');
      const eyebrow = q('[data-hero="eyebrow"]');
      const sub = q('[data-hero="sub"]');
      const actions = q('[data-hero="action"]');
      const hint = q('[data-hero="hint"]');

      if (prefersReduced) {
        gsap.set([bar, eyebrow, sub, actions, hint], { clearProps: 'all' });
        return;
      }

      gsap.set(bar, { opacity: 0, y: -12 });
      gsap.set([eyebrow, sub], { opacity: 0, y: 16 });
      gsap.set(actions, { opacity: 0, y: 12 });
      gsap.set(hint, { opacity: 0 });

      // Timed against the scene's entrance: letters start rising ~0.25s in and
      // the camera lands with its flash at ~1.9s.
      gsap
        .timeline({ defaults: { ease: 'power3.out' } })
        .to(bar, { opacity: 1, y: 0, duration: 0.6 }, 0.2)
        .to(eyebrow, { opacity: 1, y: 0, duration: 0.5 }, 0.9)
        .to(sub, { opacity: 1, y: 0, duration: 0.6, stagger: 0.08 }, 1.0)
        .to(actions, { opacity: 1, y: 0, duration: 0.5, stagger: 0.08 }, 1.2)
        .to(hint, { opacity: 1, duration: 0.6 }, 2.2);

      // Scroll: as the hero leaves, the scene pushes in and the headline lifts away.
      if (section) {
        ScrollTrigger.create({
          trigger: section,
          start: 'top top',
          end: 'bottom top',
          scrub: 0.6,
          onUpdate: (self) => sceneApi.current?.scroll(self.progress),
        });
      }

      // Pointer parallax is a mouse affordance; on touch, a drag already turns the camera.
      const fine = window.matchMedia('(pointer: fine)').matches;
      const onPointerMove = (event: PointerEvent) => {
        sceneApi.current?.look(
          (event.clientX / window.innerWidth) * 2 - 1,
          (event.clientY / window.innerHeight) * 2 - 1,
        );
      };
      if (fine) window.addEventListener('pointermove', onPointerMove, { passive: true });

      return () => {
        if (fine) window.removeEventListener('pointermove', onPointerMove);
      };
    }, root);

    return () => ctx.revert();
  }, [rootRef]);

  return { onSceneReady };
}
