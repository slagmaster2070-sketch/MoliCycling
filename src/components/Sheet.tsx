import { BookNow, googlePlaceUrl, googleStaysUrl } from './BookNow';
import { useEffect, useRef, type ReactNode } from 'react';
import type { CityEvent, Festival, Place, Venue } from '../types';
import type { TravelMode } from '../lib/geo';
import { nextOccurrence, relativeDays } from '../lib/festivals';
import { wallClock } from '../lib/time';

import { useFestivalPhotos, usePhoto } from '../hooks';
import { RealPhoto, SIZES } from './RealPhoto';
import { openState, formatDayIn, formatTimeIn } from '../lib/time';
import { distanceKm, formatDistance, mapsUrl, travelLabel } from '../lib/geo';
import { CATEGORY_LABEL, KIND_LABEL, SourceBadge, provenanceText } from './ui';
import { safeHref } from '../lib/safeUrl';

export function Sheet({ onClose, children, label }: { onClose: () => void; children: ReactNode; label: string }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const prev = document.activeElement as HTMLElement | null;
    ref.current?.focus({ preventScroll: true });
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    document.addEventListener('keydown', onKey);
    const o = document.body.style.overflow; document.body.style.overflow = 'hidden';
    return () => { document.removeEventListener('keydown', onKey); document.body.style.overflow = o; prev?.focus(); };
  }, [onClose]);
  return (
    <div className="scrim" onMouseDown={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div className="sheet" role="dialog" aria-modal="true" aria-label={label} ref={ref} tabIndex={-1} style={{ position: 'relative', outline: 'none' }}>
        <button className="sheet-close" onClick={onClose} aria-label="Close">✕</button>
        {children}
      </div>
    </div>
  );
}

function Fact({ label, children }: { label: string; children: ReactNode }) {
  return <div><p className="fact-label">{label}</p><p className="fact-value">{children}</p></div>;
}

export function PlaceSheet({ place, tz, now, from, mode = 'walk', fromLabel, onClose }: { place: Place; tz: string; now: Date; from: { lat: number; lon: number }; mode?: TravelMode; fromLabel?: string; onClose: () => void }) {
  const gallery = place.images ?? [];
  const { photo: found } = usePhoto(gallery.length ? undefined : { photo: place.photo, wiki: place.wiki, name: place.name, area: place.area }, true);
  const photo = gallery[0] ?? found;
  const s = openState(place.openingHours, tz, now);
  const km = distanceKm(from.lat, from.lon, place.lat, place.lon);
  return (
    <Sheet onClose={onClose} label={place.name}>
      {place.photo === 'none' && !gallery.length
        ? <div style={{ height: 56 }} />
        : <div className="sheet-media media-stack"><RealPhoto photo={photo} alt={gallery[0]?.caption ?? place.name} size="src" sizes={SIZES.sheet} label={place.name} /></div>}
      {gallery.length > 1 && (
        <div className="sheet-gallery">
          {gallery.slice(1).map((g) => (
            <figure key={g.src} className="sheet-gallery-item">
              <div className="media-stack"><RealPhoto photo={g} alt={g.caption ?? place.name} sizes="(max-width: 800px) 70vw, 300px" /></div>
              {g.caption && <figcaption>{g.caption}</figcaption>}
            </figure>
          ))}
        </div>
      )}
      <div className="sheet-body">
        <p className="eyebrow" style={{ display: 'flex', gap: 10, alignItems: 'center' }}>{CATEGORY_LABEL[place.category]}{place.area ? ` · ${place.area}` : ''} <SourceBadge source={place.source} /></p>
        <h2 className="headline" style={{ fontSize: 'clamp(32px,5vw,48px)' }}>{place.name}</h2>
        <p className="subhead">{place.tagline}</p>
        {place.body && <p className="body-l" style={{ marginTop: 20 }}>{place.body}</p>}
        <div className="facts">
          <Fact label="Right now">{s.known ? <span className={`status ${s.open ? 'open' : 'closed'}`} style={{ fontSize: 15 }}>{s.label}</span> : 'Hours not listed'}</Fact>
          {place.openingHours && <Fact label="Hours">{place.openingHours.replace(/;\s*/g, ' · ')}</Fact>}
          {place.address && <Fact label="Address">{place.address}</Fact>}
          <Fact label={fromLabel ? `From ${fromLabel}` : 'Distance'}>{formatDistance(km)} · {travelLabel(km, mode)}</Fact>
          {place.durationMin && <Fact label="Allow">{place.durationMin >= 60 ? `${Math.round(place.durationMin / 30) / 2} h` : `${place.durationMin} min`}</Fact>}
          {place.priceLevel && <Fact label="Price">{'€'.repeat(place.priceLevel)}</Fact>}
        </div>
        <div className="cta-row" style={{ justifyContent: 'flex-start' }}>
          <a className="btn" href={mapsUrl(place.name, place.lat, place.lon, place.address)} target="_blank" rel="noreferrer">Directions</a>
          <BookNow href={googlePlaceUrl(place.name, place.area)} secondary label={place.category === 'eat' || place.category === 'drink' ? 'Reviews & book on Google' : 'Reviews on Google'} />
          {safeHref(place.website) && <a className="btn secondary" href={safeHref(place.website)} target="_blank" rel="noreferrer">Website</a>}
          {place.links?.filter((l) => safeHref(l.url)).map((l) => <a key={l.url} className="btn secondary" href={safeHref(l.url)} target="_blank" rel="noreferrer">{l.label}</a>)}
        </div>
        {place.ref && safeHref(place.ref.url) && <p className="small" style={{ marginTop: 20 }}><a className="link-more" href={safeHref(place.ref.url)} target="_blank" rel="noreferrer">{place.ref.label}</a></p>}
        <p className="provenance">{provenanceText(place.source)}</p>
      </div>
    </Sheet>
  );
}

export function EventSheet({ ev, tz, onClose }: { ev: CityEvent; tz: string; onClose: () => void }) {
  return (
    <Sheet onClose={onClose} label={ev.title}>
      <div className="sheet-media media-stack"><RealPhoto photo={ev.image ? { src: ev.image, thumb: ev.image, credit: 'Ticketmaster', license: 'promotional image', pageUrl: ev.url ?? '' } : null} alt={ev.title} size="src" label={ev.title} /></div>
      <div className="sheet-body">
        <p className="eyebrow" style={{ display: 'flex', gap: 10, alignItems: 'center' }}>{KIND_LABEL[ev.kind]} <SourceBadge source={ev.source} /></p>
        <h2 className="headline" style={{ fontSize: 'clamp(28px,4.5vw,44px)' }}>{ev.title}</h2>
        <p className="subhead">{formatDayIn(tz, ev.start)} · {formatTimeIn(tz, ev.start)} · {ev.venue}</p>
        <div className="facts">
          <Fact label="When">{formatDayIn(tz, ev.start)}, {formatTimeIn(tz, ev.start)}</Fact>
          <Fact label="Where">{ev.venue}</Fact>
          {ev.priceFrom && <Fact label="From">{ev.priceFrom}</Fact>}
        </div>
        <div className="cta-row" style={{ justifyContent: 'flex-start' }}>
          {safeHref(ev.url) && <a className="btn" href={safeHref(ev.url)} target="_blank" rel="noreferrer">Tickets</a>}
          {ev.venueLat != null && <a className="btn secondary" href={mapsUrl(ev.venue, ev.venueLat, ev.venueLon!)} target="_blank" rel="noreferrer">Directions</a>}
        </div>
        <p className="provenance">{provenanceText(ev.source)}</p>
      </div>
    </Sheet>
  );
}

export function VenueSheet({ venue, from, mode = 'walk', onClose }: { venue: Venue; from: { lat: number; lon: number }; mode?: TravelMode; onClose: () => void }) {
  const km = distanceKm(from.lat, from.lon, venue.lat, venue.lon);
  return (
    <Sheet onClose={onClose} label={venue.name}>
      <VenuePhoto venue={venue} />
      <div className="sheet-body">
        <p className="eyebrow" style={{ display: 'flex', gap: 10, alignItems: 'center' }}>{KIND_LABEL[venue.kind]} · {venue.area} <SourceBadge source={venue.source} /></p>
        <h2 className="headline" style={{ fontSize: 'clamp(28px,4.5vw,44px)' }}>{venue.name}</h2>
        <p className="subhead">{venue.tagline}</p>
        <div className="facts"><Fact label="Distance">{formatDistance(km)} · {travelLabel(km, mode)}</Fact><Fact label="Programme">Published by the venue</Fact></div>
        <div className="cta-row" style={{ justifyContent: 'flex-start' }}>
          <a className="btn" href={safeHref(venue.programmeUrl)} target="_blank" rel="noreferrer">Today’s programme</a>
          <a className="btn secondary" href={mapsUrl(venue.name, venue.lat, venue.lon)} target="_blank" rel="noreferrer">Directions</a>
        </div>
        <p className="provenance">{provenanceText(venue.source)} We link to the official programme instead of copying it, so times are always right.</p>
      </div>
    </Sheet>
  );
}

export function FestivalSheet({ f, tz, from, mode = 'drive', onClose }: { f: Festival; tz: string; from: { lat: number; lon: number }; mode?: TravelMode; onClose: () => void }) {
  const { state } = useFestivalPhotos(f, 6, true);
  const n = nextOccurrence(f, wallClock(tz));
  const km = distanceKm(from.lat, from.lon, f.lat, f.lon);
  const date = n.start.toLocaleDateString(undefined, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
  return (
    <Sheet onClose={onClose} label={f.name}>
      <div className="sheet-media media-stack"><RealPhoto photo={state ? state.photos[0] ?? null : undefined} alt={state?.isTown ? f.town : f.name} size="src" sizes={SIZES.sheet} label={f.name} /></div>
      {state && state.photos.length > 1 && (
        <div className="sheet-strip">{state.photos.slice(1).map((p) => <div key={p.src} className="sheet-strip-item media-stack"><RealPhoto photo={p} alt={f.name} sizes="200px" /></div>)}</div>
      )}
      {state?.isTown && <p className="caption" style={{ padding: '10px 24px 0' }}>No free-licensed photos of this event yet — shown: {f.town}.</p>}
      <div className="sheet-body">
        <p className="eyebrow" style={{ display: 'flex', gap: 10, alignItems: 'center' }}>Festival · {f.town} <SourceBadge source={f.source} /></p>
        <h2 className="headline" style={{ fontSize: 'clamp(32px,5vw,48px)' }}>{f.name}</h2>
        <p className="subhead">{f.tagline}</p>
        {f.body && <p className="body-l" style={{ marginTop: 20 }}>{f.body}</p>}
        <div className="facts">
          <Fact label="When">{f.when}</Fact>
          <Fact label="Next">{relativeDays(n)} · {f.confirm ? 'expected ' : ''}{date}</Fact>
          <Fact label="Distance">{formatDistance(km)} · {travelLabel(km, mode)}</Fact>
        </div>
        <div className="cta-row" style={{ justifyContent: 'flex-start' }}>
          <a className="btn" href={mapsUrl(f.town, f.lat, f.lon)} target="_blank" rel="noreferrer">Directions</a>
          <BookNow href={googleStaysUrl(f.town)} secondary label={`Stays near ${f.town}`} />
          {f.links?.filter((l) => safeHref(l.url)).map((l) => <a key={l.url} className="btn secondary" href={safeHref(l.url)} target="_blank" rel="noreferrer">{l.label}</a>)}
        </div>
        <p className="provenance">{provenanceText(f.source)}{f.confirm ? ' This date moves each year — confirm with the town (comune) before travelling.' : ''}</p>
      </div>
    </Sheet>
  );
}

function VenuePhoto({ venue }: { venue: Venue }) {
  const { photo: found } = usePhoto(venue.images?.length ? undefined : { photo: venue.photo, name: venue.name, area: venue.area }, true);
  const photo = venue.images?.[0] ?? found;
  return <div className="sheet-media media-stack" style={{ aspectRatio: '21/9' }}><RealPhoto photo={photo} alt={venue.name} size="src" sizes={SIZES.sheet} label={venue.name} /></div>;
}
