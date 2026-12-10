import { useRef, type ReactNode } from 'react';

export type HoloStageMode = 'holo' | 'print' | 'flat';

interface HoloStageProps {
  /** 'holo' gives full 3D collector-foil shimmer; 'print' gives subtle glossy paper tilt; 'flat' disables tilt. */
  mode: HoloStageMode;
  /** Dark foil cards (e.g. midnight) use color-dodge instead of hard-light for true metallic sheen. */
  darkSurface?: boolean;
  /** Border radius class hint: standalone cards have die-cut 5% rounded corners. */
  rounded?: 'card' | 'strip';
  className?: string;
  children: ReactNode;
}

/**
 * Zero-rerender 3D tilt + prismatic holographic foil stage wrapper.
 *
 * Updates CSS custom properties directly on the DOM node during pointermove
 * (same pattern as TradingCard.tsx), so tilting runs at a locked 60-120fps
 * without waking React.
 */
export function HoloStage({
  mode,
  darkSurface = false,
  rounded = 'strip',
  className = '',
  children,
}: HoloStageProps) {
  const ref = useRef<HTMLDivElement>(null);

  const active = mode !== 'flat';

  const onMove = (event: React.PointerEvent<HTMLDivElement>) => {
    const el = ref.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    if (rect.width < 4 || rect.height < 4) return;
    const mx = Math.max(0, Math.min(1, (event.clientX - rect.left) / rect.width));
    const my = Math.max(0, Math.min(1, (event.clientY - rect.top) / rect.height));
    el.style.setProperty('--hs-mx', mx.toFixed(4));
    el.style.setProperty('--hs-my', my.toFixed(4));
  };

  const onLeave = () => {
    const el = ref.current;
    if (!el) return;
    el.style.setProperty('--hs-mx', '0.5');
    el.style.setProperty('--hs-my', '0.5');
  };

  const classes = [
    'holo-stage',
    `holo-stage--${mode}`,
    `holo-stage--${rounded}`,
    darkSurface ? 'holo-stage--dark' : '',
    className,
  ]
    .filter(Boolean)
    .join(' ');

  return (
    <div
      ref={ref}
      className={classes}
      onPointerMove={active ? onMove : undefined}
      onPointerLeave={active ? onLeave : undefined}
    >
      <div className="holo-stage__card">
        {children}
        {mode === 'holo' ? (
          <>
            <span className="holo-stage__foil" aria-hidden="true" />
            <span className="holo-stage__glare" aria-hidden="true" />
          </>
        ) : null}
        {mode === 'print' ? <span className="holo-stage__sheen" aria-hidden="true" /> : null}
      </div>
    </div>
  );
}
