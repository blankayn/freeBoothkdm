import { useEffect, useState } from 'react';
import type { CapturedPhoto } from '../../types/photobooth';
import { decodePhoto } from '../../lib/export/PhotoExporter';

/*
 * One decode per photo, for the whole app.
 *
 * The cache is module-level rather than per hook instance. The rail, the booth
 * engine's frozen cells, the editor and the exporter all ask for the same four
 * object URLs, and a full-size decode is a few megabytes; a cache per instance
 * meant every consumer paid for its own copy of the same bitmaps.
 *
 * Keys are object URLs. The store revokes one when its photo is replaced or
 * discarded and never reuses it, so a key always means the same pixels. A
 * decoded <img> keeps those pixels after its URL is revoked, which is what
 * lets an entry outlive the blob it came from.
 */
const decoded = new Map<string, HTMLImageElement>();
const inFlight = new Map<string, Promise<HTMLImageElement>>();

function loadPhoto(url: string): Promise<HTMLImageElement> {
  const hit = decoded.get(url);
  if (hit) return Promise.resolve(hit);
  // Consumers mount together, so the same URL must not be decoded twice.
  const running = inFlight.get(url);
  if (running) return running;
  const started = decodePhoto(url)
    .then((img) => {
      decoded.set(url, img);
      return img;
    })
    .finally(() => {
      inFlight.delete(url);
    });
  inFlight.set(url, started);
  return started;
}

/**
 * Decodes captured blobs into <img> elements the strip renderer can draw.
 * Results are shared app-wide, so flipping between layouts — or a second
 * consumer asking for the same roll — never decodes again.
 */
export function useDecodedPhotos(photos: (CapturedPhoto | null)[]) {
  const [images, setImages] = useState<(HTMLImageElement | null)[]>(() => photos.map(() => null));
  const [ready, setReady] = useState(false);

  useEffect(() => {
    let cancelled = false;
    setReady(false);

    const load = async () => {
      const next = await Promise.all(
        photos.map(async (photo) => {
          if (!photo) return null;
          try {
            return await loadPhoto(photo.url);
          } catch {
            return null;
          }
        }),
      );
      if (cancelled) return;
      setImages(next);
      setReady(true);
    };

    void load();
    return () => {
      cancelled = true;
    };
  }, [photos]);

  // Drop entries whose photos are gone, so retakes do not leak memory. Every
  // consumer reads the same store roll, so pruning to it from any one of them
  // can never evict a photo another still wants.
  useEffect(() => {
    const live = new Set(photos.filter(Boolean).map((p) => p!.url));
    for (const key of decoded.keys()) {
      if (!live.has(key)) decoded.delete(key);
    }
  }, [photos]);

  return { images, ready };
}
