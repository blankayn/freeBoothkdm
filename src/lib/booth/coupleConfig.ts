/**
 * Coordinates SignalingClient + BoothSession into one connection lifecycle:
 * join a room, negotiate, publish local media, and expose connection status.
 *
 * The hook layer above this only sees `state` and a handful of actions.
 */

export interface CoupleConnectionState {
  phase:
    | 'idle'
    | 'connecting'
    | 'waiting-for-partner'
    | 'connecting-to-partner'
    | 'live'
    | 'partner-gone'
    | 'error';
  roomCode: string;
  isPolite: boolean;
  syncOffset: number;
  rtt: number;
}

export type CoupleAction =
  { type: 'host'; room: string } | { type: 'join'; room: string } | { type: 'leave' };

/** Public STUN servers; several so one outage doesn't stall ICE gathering. */
const STUN_SERVERS: RTCIceServer = {
  urls: [
    'stun:stun.l.google.com:19302',
    'stun:stun1.l.google.com:19302',
    'stun:global.stun.twilio.com:3478',
    'stun:stun.cloudflare.com:3478',
  ],
};

/** Split a comma/whitespace-separated env value into trimmed, non-empty parts. */
function envList(value: unknown): string[] {
  return typeof value === 'string'
    ? value
        .split(/[\s,]+/)
        .map((s) => s.trim())
        .filter(Boolean)
    : [];
}

/**
 * TURN relay from env. VITE_TURN_URLS takes a comma-separated list so one
 * provider can offer UDP, TCP and TLS-on-443 — the 443 variant is what gets
 * through corporate/school firewalls. VITE_TURN_URL (single) still works.
 *
 * Note: VITE_* values ship in the client bundle. Use a provider's
 * restricted/short-lived credentials, never an account master key.
 */
function turnServers(): RTCIceServer[] {
  const env = import.meta.env;
  const urls = [...envList(env.VITE_TURN_URLS), ...envList(env.VITE_TURN_URL)].filter((u) =>
    /^turns?:/i.test(u),
  );
  if (urls.length === 0) return [];

  const username = env.VITE_TURN_USER as string | undefined;
  const credential = env.VITE_TURN_CRED as string | undefined;
  if (!username || !credential) {
    console.warn('[ICE] TURN URLs set but VITE_TURN_USER/VITE_TURN_CRED missing; TURN disabled');
    return [];
  }
  return [{ urls, username, credential }];
}

/** WebRTC ICE servers. TURN is required for ~1-in-6 connections. */
export const ICE_SERVERS: RTCIceServer[] = [STUN_SERVERS, ...turnServers()];

/** Supabase project URL. Set VITE_SUPABASE_URL in .env.local. */
export function supabaseUrl(): string | undefined {
  return import.meta.env.VITE_SUPABASE_URL as string | undefined;
}
