import { useRef } from 'react';

/** The card trims at 5:7; 880 is the height the spec asks to render at. */
export const CARD_W = 630;
export const CARD_H = 880;

/**
 * The card's design. Each is a block of colour tokens in tradingCard.css and
 * nothing else, so adding one means adding a palette, not a code path.
 */
export type TradingCardVariant = 'classic' | 'midnight' | 'rose' | 'tide' | 'fern' | 'ember';

/** Every design, in the order a picker should offer them. */
export const TRADING_CARD_VARIANTS: readonly TradingCardVariant[] = [
  'classic',
  'midnight',
  'rose',
  'tide',
  'fern',
  'ember',
];

export interface TradingCardMove {
  /** How many energy icons the move costs. */
  cost: number;
  name: string;
  /** Printed as-is, so a move can read "30", "30+" or "" for no damage. */
  damage: string;
  /**
   * What the move does, printed under its name and clamped to two lines --
   * the row is a fixed height, so long effect text is cut rather than allowed
   * to push the sections below it off the card.
   */
  text?: string;
  /** A banner ahead of the name, e.g. "ABILITY". Omitted when unset. */
  tag?: string;
}

export interface TradingCardProps {
  name: string;
  hp: number;
  photoUrl: string;
  /** Two rows are always printed; a third move and beyond is ignored. */
  moves: TradingCardMove[];
  flavor: string;
  /** Collector number, printed as `{number}/100`. */
  number: string;

  /*
   * The six props above are the spec's. The sections it describes also print
   * a stage tag, a date and place, three stats and a credit -- text no core
   * prop carries -- so those are optional here with printable defaults rather
   * than hardcoded into the markup where a caller could never change them.
   */
  stage?: string;
  date?: string;
  place?: string;
  weakness?: string;
  resistance?: string;
  retreat?: string;
  credit?: string;

  /** Which design to print. Defaults to the spec's gold-on-cream. */
  variant?: TradingCardVariant;

  /** Holo shimmer and tilt on hover. Off makes the card a still image. */
  holo?: boolean;
}

/**
 * A section's height, as its share of the CARD height rather than the face.
 *
 * The photo band is 47.2% because that is a 4:3 window at the 554px the other
 * sections span once their 16px padding is taken off -- 554 / (4/3) = 415.5px,
 * and 415.5 / 880 = 47.2%. The two move rows give up 2.6% each to pay for it,
 * so the sections still total 93% and the gutters are unchanged.
 */
function band(pct: number) {
  return { height: `calc(var(--tc-h) * ${pct / 100})` };
}

/**
 * The two move rows share one decorated box, so the face lays out seven
 * children rather than eight and would spread its free space over six gaps
 * instead of seven -- moving every section below them. The box is therefore
 * both bands plus the gap the face would have left between them, and puts
 * that gap back between the rows itself. `--tc-gap` is in the stylesheet.
 */
function movesBand(pct: number) {
  return { height: `calc(var(--tc-h) * ${(pct * 2) / 100} + var(--tc-gap))` };
}

/** A generic five-point star. Ours, not any game's rarity symbol. */
function RarityStar() {
  return (
    <svg className="tcard__star" viewBox="0 0 24 24" aria-hidden="true">
      <path d="M12 2.4l2.95 5.98 6.6.96-4.78 4.66 1.13 6.57L12 17.44l-5.9 3.1 1.13-6.56L2.45 9.34l6.6-.96z" />
    </svg>
  );
}

/**
 * Pass 3 of the trading-card export: the finished card, with an optional holo.
 *
 * The shimmer is driven by two custom properties the pointer handler writes
 * straight onto the node. Nothing is kept in state, so a pointermove does not
 * re-render the card -- the same reason the hero camera damps its look target
 * instead of starting a tween per event.
 */
export function TradingCard({
  name,
  hp,
  photoUrl,
  moves,
  flavor,
  number,
  stage = 'BASIC',
  date = '',
  place = '',
  weakness = '—',
  resistance = '—',
  retreat = '—',
  credit = 'MAKE A MOMENT',
  variant = 'classic',
  holo = true,
}: TradingCardProps) {
  const rootRef = useRef<HTMLDivElement>(null);

  // Two rows print whether or not two moves were supplied: the spec fixes the
  // card's geometry, so a one-move card leaves a row empty rather than letting
  // the sections above it grow.
  const rows = [moves[0], moves[1]];
  const info = [date, place].filter(Boolean).join(' • ');

  function trackPointer(event: React.PointerEvent<HTMLDivElement>) {
    const el = rootRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    el.style.setProperty('--tc-mx', `${(event.clientX - rect.left) / rect.width}`);
    el.style.setProperty('--tc-my', `${(event.clientY - rect.top) / rect.height}`);
  }

  function restPointer() {
    const el = rootRef.current;
    if (!el) return;
    el.style.setProperty('--tc-mx', '0.5');
    el.style.setProperty('--tc-my', '0.5');
  }

  return (
    <div
      ref={rootRef}
      className={`tcard tcard--${variant} ${holo ? 'tcard--holo' : ''}`}
      style={{ width: CARD_W, height: CARD_H }}
      onPointerMove={holo ? trackPointer : undefined}
      onPointerLeave={holo ? restPointer : undefined}
    >
      <div className="tcard__face">
        <header className="tcard__header" style={band(8)}>
          <span className="tcard__stage">{stage}</span>
          <h2 className="tcard__name">{name}</h2>
          <span className="tcard__hp">
            HP <b>{hp}</b>
          </span>
          <span className="tcard__type" aria-hidden="true" />
        </header>

        <div className="tcard__photo" style={band(47.2)}>
          <div className="tcard__window">
            <img className="tcard__shot" src={photoUrl} alt="" />
          </div>
        </div>

        <div className="tcard__info" style={band(4)}>
          {info}
        </div>

        <div className="tcard__moves" style={movesBand(7.4)}>
          {rows.map((move, i) => (
            <div
              key={i}
              className={`tcard__move ${i > 0 ? 'tcard__move--divided' : ''}`}
              style={band(7.4)}
            >
              <div className="tcard__move-head">
                <span className="tcard__cost">
                  {Array.from({ length: move?.cost ?? 0 }, (_, p) => (
                    <i key={p} className="tcard__pip" />
                  ))}
                </span>
                {move?.tag ? <span className="tcard__move-tag">{move.tag}</span> : null}
                <span className="tcard__move-name">{move?.name ?? ''}</span>
                <span className="tcard__damage">{move?.damage ?? ''}</span>
              </div>
              {move?.text ? <p className="tcard__move-text">{move.text}</p> : null}
            </div>
          ))}
        </div>

        <div className="tcard__stats" style={band(8)}>
          {[
            ['Weakness', weakness],
            ['Resistance', resistance],
            ['Retreat', retreat],
          ].map(([key, value]) => (
            <div className="tcard__stat" key={key}>
              <span className="tcard__stat-k">{key}</span>
              <span className="tcard__stat-v">{value}</span>
            </div>
          ))}
        </div>

        <div className="tcard__flavor" style={band(8)}>
          <p className="tcard__flavor-text">{flavor}</p>
        </div>

        <footer className="tcard__bottom" style={band(3)}>
          <span className="tcard__credit">{credit}</span>
          <span className="tcard__number">
            {number}/100
            <RarityStar />
          </span>
        </footer>
      </div>

      {holo ? (
        <>
          <span className="tcard__holo-sheet" aria-hidden="true" />
          <span className="tcard__glare" aria-hidden="true" />
        </>
      ) : null}
    </div>
  );
}
