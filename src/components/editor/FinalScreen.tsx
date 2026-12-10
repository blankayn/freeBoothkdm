import { useEffect, useRef, useState } from 'react';
import { usePhotobooth } from '../../state/photoboothStore';
import { photoExporter } from '../../lib/export/PhotoExporter';
import type { ExportResult } from '../../lib/export/PhotoExporter';
import { LAYOUT_BY_ID, STRIP_SIZE_BY_ID } from '../../lib/export/stripLayouts';
import { CARD_PALETTE_BY_ID } from '../../lib/export/cardPalettes';
import { useDecodedPhotos } from './useDecodedPhotos';
import { HoloStage } from './HoloStage';
import { haptic, playChime } from '../../lib/utils/feedback';
import { Button, LiveRegion } from '../ui/Primitives';
import { IconDownload, IconRetake, IconShare, IconChevronLeft, IconSparkle } from '../ui/Icons';

interface FinalScreenProps {
  onTakeAnother: () => void;
  onBackToEditor: () => void;
}

export function FinalScreen({ onTakeAnother, onBackToEditor }: FinalScreenProps) {
  const status = usePhotobooth((s) => s.status);
  const photos = usePhotobooth((s) => s.photos);
  const style = usePhotobooth((s) => s.stripStyle);
  const size = usePhotobooth((s) => s.stripSize);
  const texts = usePhotobooth((s) => s.stripTexts);
  const stickers = usePhotobooth((s) => s.stripStickers);
  const settings = usePhotobooth((s) => s.settings);
  const pushToast = usePhotobooth((s) => s.pushToast);

  const layout = LAYOUT_BY_ID[style.layout];
  const isCard = layout.cellChrome === 'card';
  const cardPalette = CARD_PALETTE_BY_ID[style.cardVariant ?? 'classic'] ?? CARD_PALETTE_BY_ID.classic;

  const { images, ready } = useDecodedPhotos(photos);
  const [result, setResult] = useState<ExportResult | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const previewUrlRef = useRef<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [announcement, setAnnouncement] = useState('');
  const startedRef = useRef(false);

  useEffect(() => {
    previewUrlRef.current = previewUrl;
  }, [previewUrl]);

  useEffect(() => {
    if (startedRef.current || !ready || status !== 'EXPORTING') return;
    startedRef.current = true;

    const run = async () => {
      try {
        const width = STRIP_SIZE_BY_ID[size]?.width ?? 1200;
        const exported = await photoExporter.render({
          photos: images,
          document: { style, texts, stickers, createdAt: Date.now() },
          width,
        });
        setResult(exported);
        if (previewUrlRef.current) URL.revokeObjectURL(previewUrlRef.current);
        const url = URL.createObjectURL(exported.blob);
        previewUrlRef.current = url;
        setPreviewUrl(url);
        usePhotobooth.getState().transition('COMPLETE');
        playChime(settings.soundEnabled);
        haptic(settings.hapticsEnabled, 'success');
        setAnnouncement(
          isCard ? 'Your trading card is ready to download' : 'Your strip is ready to download',
        );
      } catch (err) {
        pushToast(err instanceof Error ? err.message : 'The strip could not be exported.', 'error');
        usePhotobooth.getState().transition('EDITING');
        startedRef.current = false;
      }
    };
    void run();
  }, [ready, status, images, style, texts, stickers, settings, pushToast, size, isCard]);

  useEffect(() => {
    return () => {
      if (previewUrlRef.current) {
        URL.revokeObjectURL(previewUrlRef.current);
        previewUrlRef.current = null;
      }
    };
  }, []);

  const download = () => {
    if (!result) return;
    photoExporter.download(result);
    setAnnouncement(isCard ? 'Downloading your trading card' : 'Downloading your strip');
    haptic(settings.hapticsEnabled, 'tick');
  };

  const share = async () => {
    if (!result || busy) return;
    setBusy(true);
    try {
      const outcome = await photoExporter.share(result);
      if (outcome === 'downloaded') {
        pushToast('Sharing is not available here, so it downloaded instead.', 'info');
      } else if (outcome === 'shared') {
        setAnnouncement('Shared');
      }
    } finally {
      setBusy(false);
    }
  };

  const exporting = status === 'EXPORTING' || !result;
  const stageAccent = isCard ? cardPalette.stock : style.accent;
  const tiltMode = isCard && style.cardHolo !== false ? 'holo' : 'print';

  return (
    <div
      className="final"
      id="main"
      style={{ ['--stage-glow' as string]: stageAccent }}
    >
      <header className="final__top">
        <button className="final__back" onClick={onBackToEditor}>
          <IconChevronLeft size={17} />
          Keep editing
        </button>
        <span className="studio-pill">{layout.badge ?? layout.label}</span>
      </header>

      <div className="final__stage">
        {exporting ? (
          <div className="final__loading">
            <div className="final__spinner" aria-hidden />
            <p>{isCard ? 'Minting your card…' : 'Developing your strip…'}</p>
          </div>
        ) : (
          <figure className="final__figure">
            <HoloStage
              mode={tiltMode}
              darkSurface={isCard && cardPalette.isDark}
              rounded={layout.standalone ? 'card' : 'strip'}
            >
              <img
                src={previewUrl ?? ''}
                alt={
                  isCard
                    ? 'Your finished trading card, ready to download'
                    : 'Your finished strip, ready to download'
                }
                className={layout.standalone ? 'final__img final__img--card' : 'final__img'}
              />
            </HoloStage>
            <figcaption className="final__meta">
              <span className="studio-spec">
                {result.width} × {result.height} PNG
              </span>
              {isCard ? (
                <span className="studio-spec studio-spec--accent">
                  <IconSparkle size={12} />
                  {cardPalette.label}
                  {style.cardHolo !== false ? ' · Hover to tilt foil' : ''}
                </span>
              ) : null}
            </figcaption>
          </figure>
        )}
      </div>

      <div className="final__actions">
        <Button size="lg" icon={<IconDownload size={19} />} onClick={download} disabled={exporting}>
          DOWNLOAD
        </Button>
        <Button
          size="lg"
          variant="secondary"
          icon={<IconShare size={19} />}
          onClick={() => void share()}
          disabled={exporting || busy}
        >
          SHARE
        </Button>
        <Button
          size="lg"
          variant="ghost"
          icon={<IconRetake size={19} />}
          onClick={onTakeAnother}
        >
          TAKE ANOTHER
        </Button>
      </div>

      <p className="final__note">
        Saved straight from your browser. Nothing was uploaded.
      </p>

      <LiveRegion message={announcement} />
    </div>
  );
}
