import { useEffect, useRef, useState } from 'react';
import { useCouple } from '../../state/coupleStore';
import { Button } from '../ui/Primitives';

/**
 * The couple-booth door: host a room, get a code, or join with your partner's.
 * Rendered above the camera once the user opts into the couple booth.
 */
export function RoomJoin({ onDone, onCancel }: { onDone: () => void; onCancel: () => void }) {
  const host = useCouple((s) => s.host);
  const join = useCouple((s) => s.join);
  const partner = useCouple((s) => s.partner);
  const error = useCouple((s) => s.error);
  const [code, setCode] = useState('');
  const [mode, setMode] = useState<'choose' | 'host' | 'join'>('choose');

  const normalized = code
    .toUpperCase()
    .replace(/[^A-Z2-9]/g, '')
    .slice(0, 5);

  const [hostRoom, setHostRoom] = useState<string | null>(null);
  // Create the room once when the host screen first appears.
  useEffect(() => {
    if (mode === 'host' && hostRoom === null) setHostRoom(host());
  }, [mode, hostRoom, host]);

  // The host walks into the booth on their own once the partner is through.
  // Once only: onDone is a fresh closure on every parent render.
  const entered = useRef(false);
  useEffect(() => {
    if (entered.current) return;
    if (mode === 'host' && hostRoom !== null && partner === 'live') {
      entered.current = true;
      onDone();
    }
  }, [mode, hostRoom, partner, onDone]);

  if (mode === 'host' && hostRoom === null) {
    return (
      <div className="room-join">
        <p className="room-join__title">Creating room…</p>
      </div>
    );
  }

  if (mode === 'choose') {
    return (
      <div className="room-join">
        <p className="room-join__title">Booth with your partner</p>
        <div className="room-join__row">
          <Button onClick={() => setMode('host')}>Host a room</Button>
          <Button variant="ghost" onClick={() => setMode('join')}>
            Join with a code
          </Button>
        </div>
        <button type="button" className="room-join__back" onClick={onCancel}>
          Never mind, shoot on my own
        </button>
      </div>
    );
  }

  if (mode === 'host') {
    return (
      <div className="room-join">
        <p className="room-join__title">Share this code</p>
        {/*
         * The code is spelled out for screen readers rather than labelled:
         * `paragraph` is one of the roles ARIA prohibits naming on, so an
         * aria-label here is dropped. Read as one word a five-letter code is
         * useless to copy down; one letter at a time is the point of it.
         */}
        <p className="room-join__code">
          <span aria-hidden="true">{hostRoom}</span>
          <span className="sr-only">Room code: {(hostRoom ?? '').split('').join(' ')}</span>
        </p>
        {/* Polite, so the partner arriving is announced without cutting off
         * whatever is being read -- this text is the only sign it happened. */}
        <p className="room-join__hint" aria-live="polite">
          {error
            ? 'Can’t reach the room server right now, so your partner can’t join. Try again in a moment.'
            : partner === 'live'
              ? 'Partner connected — entering the booth…'
              : partner === 'connecting'
                ? 'Partner found — connecting…'
                : 'Waiting for your partner…'}
        </p>
        {partner === 'live' ? (
          <Button onClick={onDone}>Enter the booth</Button>
        ) : (
          <Button
            variant="ghost"
            onClick={() => {
              useCouple.getState().leave();
              setHostRoom(null);
              setMode('choose');
            }}
          >
            Cancel
          </Button>
        )}
      </div>
    );
  }

  return (
    <div className="room-join">
      <p className="room-join__title">Enter your partner&rsquo;s code</p>
      <input
        className="room-join__input"
        value={normalized}
        onChange={(e) => setCode(e.target.value)}
        placeholder="ABCDE"
        aria-label="Room code"
        maxLength={5}
      />
      <div className="room-join__row">
        <Button
          disabled={normalized.length !== 5}
          onClick={() => {
            join(normalized);
            onDone();
          }}
        >
          Join
        </Button>
        <Button variant="ghost" onClick={() => setMode('choose')}>
          Back
        </Button>
      </div>
    </div>
  );
}
