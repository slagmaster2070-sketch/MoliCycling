import { useEffect, useRef, useState, type ReactNode } from 'react';
import type { Place } from '../types';
import { usePhoto } from '../hooks';
import { RealPhoto } from './RealPhoto';
import { LogoMark } from './Logo';
import { openState } from '../lib/time';
import { CATEGORY_LABEL, SourceBadge } from './ui';
import { distanceKm, formatDistance } from '../lib/geo';

export function OpenLabel({ hours, tz, now }: { hours?: string; tz: string; now: Date }) {
  const s = openState(hours, tz, now);
  if (!s.known) return null;
  return <span className={`status ${s.open ? 'open' : 'closed'}`}>{s.label}</span>;
}

export function PlaceCard({ place, tz, now, onOpen, from }: { place: Place; tz: string; now: Date; onOpen: (p: Place) => void; from?: { lat: number; lon: number } }) {
  const local = place.images?.[0];
  const { photo, ref } = usePhoto(place.image || local ? undefined : { photo: place.photo, wiki: place.wiki, name: place.name, area: place.area });
  const shown = local ?? (place.image ? { src: place.image, thumb: place.image, credit: 'Wikimedia Commons', license: 'see source', pageUrl: '' } : photo);
  const price = place.priceLevel ? '€'.repeat(place.priceLevel) : null;
  return (
    <button ref={ref as never} className="card" onClick={() => onOpen(place)} aria-label={`${place.name}. ${place.tagline}`}>
      <div className="card-media media-stack" role="img" aria-label={place.name}>
        {place.photo === 'none' && !local
          ? <div className="noimg"><LogoMark size={44} /><span>{place.tags?.[0] ?? 'MoliCycling pick'} · {place.area}</span></div>
          : <RealPhoto photo={shown} alt={place.name} label={place.name} />}
      </div>
      <div className="card-body">
        <div className="card-eyebrow">
          <span>{place.area ?? CATEGORY_LABEL[place.category]}</span>
          <SourceBadge source={place.source} />
        </div>
        <h3 className="card-title">{place.name}</h3>
        <p className="card-text">{place.tagline}</p>
        <div className="card-foot">
          <OpenLabel hours={place.openingHours} tz={tz} now={now} />
          {price && <span>{price}</span>}
          {from && <span>{formatDistance(distanceKm(from.lat, from.lon, place.lat, place.lon))}</span>}
          {place.tags?.filter((t) => isNaN(Number(t))).slice(0, 2).map((t) => <span key={t}>· {t}</span>)}
        </div>
      </div>
    </button>
  );
}

/** Horizontal, snap-scrolling gallery with paddle controls — the apple.com "Get to know" pattern. */
export function Gallery({ children, label }: { children: ReactNode; label: string }) {
  const track = useRef<HTMLDivElement>(null);
  const [edge, setEdge] = useState({ start: true, end: false });
  const update = () => {
    const t = track.current;
    if (!t) return;
    setEdge({ start: t.scrollLeft < 8, end: t.scrollLeft + t.clientWidth >= t.scrollWidth - 8 });
  };
  useEffect(() => { update(); const t = track.current; t?.addEventListener('scroll', update, { passive: true }); window.addEventListener('resize', update); return () => { t?.removeEventListener('scroll', update); window.removeEventListener('resize', update); }; }, [children]);
  const page = (dir: 1 | -1) => track.current?.scrollBy({ left: dir * track.current.clientWidth * 0.8, behavior: 'smooth' });
  return (
    <div className="gallery">
      <div className="gallery-track" ref={track} role="list" aria-label={label} tabIndex={0}
        onKeyDown={(e) => { if (e.key === 'ArrowRight') page(1); if (e.key === 'ArrowLeft') page(-1); }}>
        {Array.isArray(children) ? children.map((c, i) => <div role="listitem" key={i} style={{ display: 'flex' }}>{c}</div>) : children}
      </div>
      <div className="gallery-paddles">
        <button className="paddle" onClick={() => page(-1)} disabled={edge.start} aria-label="Previous">‹</button>
        <button className="paddle" onClick={() => page(1)} disabled={edge.end} aria-label="Next">›</button>
      </div>
    </div>
  );
}

export function SkeletonCards({ n = 4 }: { n?: number }) {
  return <>{Array.from({ length: n }, (_, i) => <div key={i} className="skeleton" style={{ height: 420, borderRadius: 28 }} />)}</>;
}

