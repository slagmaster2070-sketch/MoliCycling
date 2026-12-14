import { useEffect, useState } from 'react';
import type { PhotoResult } from '../data/photos';
import { registerCredit } from '../data/credits';
import { safeHttpUrl } from '../lib/safeUrl';

/** How wide each slot renders, so the browser picks a sharp rendition from srcset. */
export const SIZES = {
  card: '(max-width: 734px) 82vw, 372px',
  tile: '(max-width: 734px) 100vw, 50vw',
  sheet: '(max-width: 800px) 100vw, 760px',
  theme: '(max-width: 600px) 50vw, 260px',
  hero: '100vw',
} as const;

/**
 * A real photograph that fades in when loaded, over a quiet dark placeholder
 * (never an illustration). `photo === undefined` = still resolving (shimmer);
 * `null` = no suitable photo exists (dark panel with the name).
 * First try: responsive srcset. If that fails: thumb → large → original file.
 */
export function RealPhoto({ photo, alt, size = 'thumb', sizes = SIZES.card, label }: {
  photo: PhotoResult | null | undefined; alt: string; size?: 'thumb' | 'src'; sizes?: string; credit?: boolean; label?: string;
}) {
  const fallbacks = photo ? [...new Set([photo[size], photo.src, photo.thumb, photo.original].filter(Boolean) as string[])] : [];
  const [attempt, setAttempt] = useState(0);
  const [loaded, setLoaded] = useState(false);
  useEffect(() => { setAttempt(0); setLoaded(false); }, [photo?.src]);
  const useSet = !!photo?.srcset && attempt === 0;
  const total = fallbacks.length + (photo?.srcset ? 1 : 0);
  const failed = photo && attempt >= total;
  const src = useSet ? photo![size] : fallbacks[attempt - (photo?.srcset ? 1 : 0)];
  const pending = photo === undefined || (photo && !loaded && !failed);
  return (
    <>
      <div className={`photo-ph ${pending ? 'shimmer' : ''}`} aria-hidden>{(photo === null || failed) && label && <span>{label}</span>}</div>
      {photo && !failed && (
        <img key={`${attempt}|${src}`} className={`media-photo ${loaded ? 'loaded' : ''} ${photo.fit === 'contain' ? 'contain' : ''}`} src={src}
          srcSet={useSet ? photo.srcset : undefined} sizes={useSet ? sizes : undefined} alt={alt} decoding="async"
          onLoad={() => { setLoaded(true); if (photo) registerCredit(photo, alt || label || ''); }} onError={() => { setLoaded(false); setAttempt((a) => a + 1); }} />
      )}
    </>
  );
}

/** Credits may link to the photo's Commons file page, never to a Wikipedia article. */
export const safeCreditUrl = (u: string) => !!safeHttpUrl(u) && !/wikipedia\.org/i.test(u);
