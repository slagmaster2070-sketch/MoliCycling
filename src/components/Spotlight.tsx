import type { CityGuide, Place } from '../types';
import { usePhoto } from '../hooks';
import { mapsUrl } from '../lib/geo';
import { RealPhoto, SIZES } from './RealPhoto';
import { Reveal } from './ui';

/** Editorial feature on a single place, e.g. a restaurant worth the detour. */
export function Spotlight({ city, onOpen }: { city: CityGuide; onOpen: (p: Place) => void }) {
  const s = city.spotlight;
  const place = s ? city.places.find((p) => p.id === s.placeId) : undefined;
  const { photo, ref } = usePhoto(s ? { photo: s.backdrop, name: s.backdropCaption } : undefined);
  if (!s || !place) return null;
  return (
    <section id="spotlight" className="spotlight">
      <div ref={ref as never} className="spotlight-hero media-stack">
        <RealPhoto photo={photo} alt={s.backdropCaption} size="src" sizes={SIZES.hero} />
        <div className="spotlight-copy wrap">
          <Reveal>
            <p className="eyebrow">{s.eyebrow}</p>
            <h2 className="spotlight-title">{s.headline}</h2>
            <p className="nature-sub">{s.sub}</p>
          </Reveal>
        </div>
      </div>
      <div className="wrap spotlight-grid">
        <div>
          <p className="body-l" style={{ margin: 0, color: '#d1d1d6' }}>{place.body}</p>
          <p className="small" style={{ margin: '16px 0 0', color: '#a1a1a6' }}>{place.address}</p>
          <div className="cta-row" style={{ justifyContent: 'flex-start' }}>
            {place.links?.map((l) => <a key={l.url} className={l.url.startsWith('tel:') ? 'btn' : 'btn secondary'} href={l.url} target={l.url.startsWith('tel:') ? undefined : '_blank'} rel="noreferrer">{l.label}</a>)}
            <a className="btn secondary" href={mapsUrl(place.name, place.lat, place.lon, place.address)} target="_blank" rel="noreferrer">Directions</a>
            <button className="btn secondary" onClick={() => onOpen(place)}>Details</button>
          </div>
        </div>
        <ul className="spotlight-highlights">{s.highlights.map((h) => <li key={h}>{h}</li>)}</ul>
      </div>
      <div className="wrap"><p className="caption" style={{ marginTop: 18 }}>Photo: {s.backdropCaption}. Details from public listings; opening days vary, so call ahead.</p></div>
    </section>
  );
}
