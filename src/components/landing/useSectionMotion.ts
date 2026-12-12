import { useLayoutEffect } from 'react';
import type { RefObject } from 'react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { animate, stagger, utils } from 'animejs';

gsap.registerPlugin(ScrollTrigger);

/**
 * Motion for the sections below the hero.
 *
 * - **GSAP ScrollTrigger** reveals every `[data-reveal="item"]` as it scrolls
 *   in, batched so items that arrive together rise together with a stagger.
 * - **anime.js** does the two small set pieces in the partner section: the
 *   room-code keys flip in one by one, and a pulse runs along the wire
 *   between the two devices.
 *
 * Start states are set here rather than in CSS, so with JS off, a failed
 * chunk, or reduced motion asked for, everything is simply there.
 */
export function useSectionMotion(rootRef: RefObject<HTMLElement | null>) {
  useLayoutEffect(() => {
    const root = rootRef.current;
    if (!root) return;

    const prefersReduced =
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (prefersReduced) return;

    const animeTargets: HTMLElement[] = [];
    const animations: { cancel: () => unknown }[] = [];

    const ctx = gsap.context(() => {
      const items = gsap.utils.toArray<HTMLElement>('[data-reveal="item"]', root);
      gsap.set(items, { opacity: 0, y: 28 });
      ScrollTrigger.batch(items, {
        start: 'top 88%',
        once: true,
        onEnter: (batch) =>
          gsap.to(batch, {
            opacity: 1,
            y: 0,
            duration: 0.8,
            ease: 'power3.out',
            stagger: 0.08,
            overwrite: true,
          }),
      });

      const code = root.querySelector<HTMLElement>('[data-code]');
      if (code) {
        const keys = Array.from(code.querySelectorAll<HTMLElement>('.lp-code__key'));
        animeTargets.push(...keys);
        utils.set(keys, { opacity: 0, rotateX: 90, translateY: -8 });
        ScrollTrigger.create({
          trigger: code,
          start: 'top 85%',
          once: true,
          onEnter: () => {
            animations.push(
              animate(keys, {
                opacity: 1,
                rotateX: 0,
                translateY: 0,
                delay: stagger(90, { start: 200 }),
                duration: 650,
                ease: 'outBack(1.6)',
              }),
            );
          },
        });
      }

      const pulse = root.querySelector<HTMLElement>('[data-pulse]');
      if (pulse) {
        animeTargets.push(pulse);
        animations.push(
          animate(pulse, {
            left: ['0%', '100%'],
            opacity: [
              { to: 1, duration: 200 },
              { to: 1, duration: 1100 },
              { to: 0, duration: 300 },
            ],
            duration: 1600,
            ease: 'inOutSine',
            loop: true,
            loopDelay: 700,
          }),
        );
      }
    }, root);

    return () => {
      ctx.revert();
      // cancel(), never revert(): revert rewinds and writes the start values back.
      animations.forEach((a) => a.cancel());
      utils.remove(animeTargets);
      animeTargets.forEach((el) => el.removeAttribute('style'));
    };
  }, [rootRef]);
}
