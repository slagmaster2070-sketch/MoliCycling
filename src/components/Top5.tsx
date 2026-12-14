import { useState } from 'react';
import type { CityGuide, Place } from '../types';
import { Reveal } from './ui';
import { BookNow, googlePlaceUrl, googleStaysUrl } from './BookNow';


/** "Top 5" per category: guide-cited places ranked by number of citations; the user's own picks are labelled. */
export function Top5({ city, onOpen }: { city: CityGuide; onOpen: (p: Place) => void }) {
  const t = city.top5;
  const [cat, setCat] = useState(t?.categories[0]?.id ?? '');
  const [showMethod, setShowMethod] = useState(false);
  if (!t) return null;
  const c = t.categories.find((x) => x.id === cat) ?? t.categories[0];
  const byId = new Map(city.places.map((p) => [p.id, p]));
  return (
    <section id="top5" className="section top5">
      <Reveal className="wrap section-head">
        <div><p className="eyebrow">Ranked</p><h2 className="headline">{t.headline}</h2><p className="subhead">{t.sub}</p></div>
      </Reveal>
      <div className="wrap">
        <div className="segmented top5-tabs" role="group" aria-label="Category">
          {t.categories.map((x) => (
            <button key={x.id} aria-pressed={x.id === c.id} onClick={() => setCat(x.id)}><span aria-hidden>{x.icon}</span> {x.label}</button>
          ))}
        </div>
        <ol className="top5-list" key={c.id}>
          {c.entries.map((e, i) => {
            const place = e.placeId ? byId.get(e.placeId) : undefined;
            return (
              <li key={e.name} className="top5-item">
                <span className="top5-rank" aria-hidden>{i + 1}</span>
                <div className="top5-body">
                  <h3>{e.name} <span className="top5-town">{e.town}</span></h3>
                  <p className="top5-why">{e.why}</p>
                  <div className="top5-cites">
                    {e.pick && <span className="pill top5-pick">MoliCycling pick</span>}
                    {e.cites.map((s) => <span key={s} className="pill">{s}</span>)}
                  </div>
                </div>
                <div className="top5-actions">
                  {place && <button className="btn small" onClick={() => onOpen(place)}>Details</button>}
                  <a className="btn small secondary" href={e.url ?? googlePlaceUrl(e.name, e.town)} target="_blank" rel="noreferrer" aria-label={`${e.name}: reviews and booking on Google`}>Reviews &amp; book</a>
                </div>
              </li>
            );
          })}
        </ol>
        <div className="cta-row" style={{ justifyContent: 'flex-start', marginTop: 24 }}><BookNow href={googleStaysUrl()} label="Find a stay on Google" /></div>
        <button className="linklike top5-method-toggle" onClick={() => setShowMethod((v) => !v)} aria-expanded={showMethod}>How we rank</button>
        {showMethod && <p className="caption top5-method">{t.method}</p>}
      </div>
    </section>
  );
}
