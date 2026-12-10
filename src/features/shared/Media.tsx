import { Box } from 'lucide-react';
import { resolveText, type GradeBand, type MediaRef } from '@/contracts';
import { cn, t } from '@/ui';

/**
 * Lesson media; `src` is relative to public/ (content-schema). `model` and `sceneSnapshot` (src like
 * "after:build-05" — Stage 3 stands in for photos) render as a labelled card until the scene can
 * draw static snapshots.
 */
export function Media({ media, className, band = 'g3-4' }: { media: MediaRef; className?: string; band?: GradeBand }) {
  const src = `${import.meta.env.BASE_URL}${media.src.replace(/^\/+/, '')}`;
  const alt = media.alt?.ko ?? '';
  if (media.kind === 'image') return <img src={src} alt={alt} loading="lazy" className={className} />;
  if (media.kind === 'video')
    return (
      <video src={src} aria-label={alt} controls playsInline preload="metadata" className={className}>
        <track kind="captions" />
      </video>
    );
  if (media.kind === 'audio') return <audio src={src} controls aria-label={alt} />;
  const label = alt || resolveText(media.caption, band) || t('media.snapshot');
  return (
    <figure role="img" aria-label={label} className={cn('flex min-h-24 min-w-40 items-center gap-3 border border-border bg-viewport-bg p-4 text-lg', className)} data-testid="media-snapshot">
      <Box aria-hidden className="size-10 shrink-0 text-accent" />
      <figcaption>{label}</figcaption>
    </figure>
  );
}
