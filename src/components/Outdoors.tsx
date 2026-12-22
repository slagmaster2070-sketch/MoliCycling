import { useEffect, useState } from 'react';
import type { CityGuide, CyclingRoute, Discipline, Festival, Place, Town } from '../types';
import config from '../config.json';
import { googleSearchUrl, googleStaysUrl } from './BookNow';
import { safeHref } from '../lib/safeUrl';
import { useEventPhotos, usePhoto } from '../hooks';
import { nextOccurrence, relativeDays } from '../lib/festivals';
import { distanceKm } from '../lib/geo';
import { wallClock } from '../lib/time';
import { searchPhotos, type PhotoResult } from '../data/photos';
import { REGION_PATHS, project, MOLISE_VIEW } from '../content/molise-geo';
import { routeKm, googleBikeUrl } from '../lib/cycling';
import { RealPhoto, SIZES } from './RealPhoto';
import { Gallery, PlaceCard } from './Cards';
import { Reveal } from './ui';

/* ---------------- Wild by nature ---------------- */

export function NatureBand({ city, places, tz, now, from, onOpen }: { city: CityGuide; places: Place[]; tz: string; now: Date; from: { lat: number; lon: number }; onOpen: (p: Place) => void }) {
  const n = city.nature;
  const { photo, ref } = usePhoto(n ? { photo: n.photo, name: city.name } : undefined);
  if (!n) return null;
  const re = new RegExp(n.match, 'i');
  const list = places.filter((p) => re.test(`${(p.tags ?? []).join(' ')} ${p.name}`));
  return (
    <section id="nature" className="nature">
      <div ref={ref as never} className="nature-hero media-stack">
        <RealPhoto photo={photo} alt="" size="src" sizes={SIZES.hero} />
        <div className="nature-copy wrap">
          <p className="eyebrow">Nature first</p>
          <h2 className="nature-title">{n.headline}</h2>
          <p className="nature-sub">{n.sub}</p>
        </div>
      </div>
      <div className="wrap nature-stats">
        {n.stats.map((s) => <Reveal key={s.label} className="nature-stat"><p className="fact-big">{s.value}</p><p className="fact-text">{s.label}</p></Reveal>)}
      </div>
      <Gallery label="Nature">{list.map((p) => <PlaceCard key={p.id} place={p} tz={tz} now={now} onOpen={onOpen} from={from} />)}</Gallery>
    </section>
  );
}

/* ---------------- Cycling paradise ---------------- */

function RouteMap({ route, view = MOLISE_VIEW, outline = 'molise', base }: { route: CyclingRoute; view?: { x: number; y: number; w: number; h: number }; outline?: string; base: string }) {
  const pts = route.waypoints.map((p) => project(p.lat, p.lon));
  // Large regions: zoom the thumbnail onto the route so short rides stay legible.
  let { x, y, w, h } = view;
  const xs = pts.map((p) => p[0]), ys = pts.map((p) => p[1]);
  const rw = Math.max(...xs) - Math.min(...xs), rh = Math.max(...ys) - Math.min(...ys);
  if (w > 100 && Math.max(rw / w, rh / h) < 0.5) {
    const zw = Math.max(rw * 1.8, rh * 1.8 * (w / h), w * 0.28), zh = zw * (h / w);
    x = (Math.min(...xs) + Math.max(...xs)) / 2 - zw / 2; y = (Math.min(...ys) + Math.max(...ys)) / 2 - zh / 2; w = zw; h = zh;
  }
  const u = w / 76;
  const [sx, sy] = pts[0];
  const [ex, ey] = pts[pts.length - 1];
  return (
    <svg className="route-map" viewBox={`${x} ${y} ${w} ${h}`} role="img" aria-label={`Route map: ${route.waypoints.map((p) => p.name).join(' – ')}`}>
      <path d={REGION_PATHS[outline]} className="route-region" />
      <polyline points={pts.map((p) => p.join(',')).join(' ')} className="route-line" strokeWidth={0.9 * u} />
      {route.shape === 'one-way' && <circle cx={ex} cy={ey} r={1.1 * u} className="route-end" />}
      <circle cx={sx} cy={sy} r={1.3 * u} className="route-start" />
      <text x={sx} y={sy + 3.4 * u} fontSize={1.9 * u} textAnchor="middle" className="route-label">{base}</text>
    </svg>
  );
}

function RouteGallery({ route }: { route: CyclingRoute }) {
  const g = route.gallery!;
  const [state, setState] = useState<{ photos: PhotoResult[]; athletes: boolean } | undefined>();
  useEffect(() => {
    let alive = true;
    (async () => {
      // Only photos whose titles mention cycling count as "riders on the climb".
      const riders = await searchPhotos(g.query, { must: g.must, limit: 4 }).catch(() => []);
      if (riders.length) { alive && setState({ photos: riders, athletes: true }); return; }
      const land = await searchPhotos(g.fallbackQuery, { limit: 4 }).catch(() => []);
      alive && setState({ photos: land, athletes: false });
    })();
    return () => { alive = false; };
  }, [g.query, g.must, g.fallbackQuery]);
  if (state && !state.photos.length) return null;
  return (
    <figure className="route-gallery">
      <div className="route-gallery-strip">
        {(state?.photos ?? [undefined, undefined, undefined]).map((p, i) => (
          <div key={p?.src ?? i} className="route-gallery-item media-stack"><RealPhoto photo={p} alt={state?.athletes ? g.caption : g.fallbackCaption} size="src" sizes="(max-width: 734px) 80vw, 420px" /></div>
        ))}
      </div>
      {state && <figcaption className="caption">{state.athletes ? g.caption : g.fallbackCaption} · Wikimedia Commons</figcaption>}
    </figure>
  );
}

const DIFF_CLASS: Record<CyclingRoute['difficulty'], string> = { Easy: 'easy', Moderate: 'moderate', Hard: 'hard', 'Very hard': 'very-hard' };
const SHAPE: Record<CyclingRoute['shape'], string> = { loop: 'Loop', 'out-and-back': 'Out & back', 'one-way': 'One way' };
const DISCIPLINES: Discipline[] = ['road', 'mtb'];

/** Road / MTB choice: ?ride= in the URL wins, then the visitor's last choice, then config.json. */
export function initialDiscipline(search: string = location.search): Discipline {
  const q = new URLSearchParams(search).get('ride');
  if (q === 'road' || q === 'mtb') return q;
  try { const v = localStorage.getItem('mc:discipline'); if (v === 'road' || v === 'mtb') return v; } catch { /* private mode */ }
  return config.defaultDiscipline === 'mtb' ? 'mtb' : 'road';
}

/** Only a Komoot route widget (https://www.komoot.com/(smart)tour/…/embed) may be framed. */
export function komootEmbedSrc(raw?: string): string | undefined {
  if (!raw) return undefined;
  try {
    const u = new URL(raw);
    if (u.protocol !== 'https:' || u.hostname !== 'www.komoot.com' || u.username || u.password || u.port) return undefined;
    if (!/^\/(smarttour|tour)\/[A-Za-z0-9]+(\/[a-z0-9-]+)?\/embed$/.test(u.pathname)) return undefined;
    return u.toString();
  } catch { return undefined; }
}

function KomootMap({ route }: { route: CyclingRoute }) {
  const src = komootEmbedSrc(route.komootEmbed);
  if (!src) return null;
  return (
    <figure className="route-embed">
      <iframe
        src={src}
        title={`Komoot map and elevation profile: ${route.name}`}
        height={config.komootEmbed.height}
        loading="lazy"
        referrerPolicy="strict-origin-when-cross-origin"
        sandbox="allow-scripts allow-same-origin allow-popups allow-popups-to-escape-sandbox"
        allow="fullscreen"
        allowFullScreen
      />
      <figcaption className="caption">Map, elevation profile and GPX by Komoot. Zoom and drag to explore. GPX download needs a free Komoot account.</figcaption>
    </figure>
  );
}

/** Rides for one discipline; with a base town, the rides starting nearest to it come first. */
export function routesFor(routes: CyclingRoute[], d: Discipline, base?: { lat: number; lon: number }): CyclingRoute[] {
  const list = routes.filter((r) => (r.discipline ?? 'road') === d);
  if (!base) return list;
  const km = (r: CyclingRoute) => (r.waypoints[0] ? distanceKm(base.lat, base.lon, r.waypoints[0].lat, r.waypoints[0].lon) : Infinity);
  return list.map((r) => ({ r, km: km(r) })).sort((a, b) => a.km - b.km).map((x) => x.r);
}

export function Cycling({ city, base, places, onPlace }: { city: CityGuide; base?: Town; places: Place[]; onPlace: (p: Place) => void }) {
  const c = city.cycling;
  const [disc, setDisc] = useState<Discipline>(initialDiscipline);
  const list = c ? routesFor(c.routes, disc, base) : [];
  const [open, setOpen] = useState<string>(list[0]?.id ?? '');
  const pick = (d: Discipline) => {
    setDisc(d);
    setOpen(c ? routesFor(c.routes, d, base)[0]?.id ?? '' : '');
    try { localStorage.setItem('mc:discipline', d); } catch { /* ignore */ }
    const url = new URL(location.href); url.searchParams.set('ride', d); history.replaceState(null, '', url);
  };
  useEffect(() => {
    const f = (e: Event) => { const d = (e as CustomEvent).detail; if (d === 'road' || d === 'mtb') pick(d); };
    window.addEventListener('mc:discipline', f);
    return () => window.removeEventListener('mc:discipline', f);
  });
  // A new base re-sorts the list, so show the map of its nearest ride.
  useEffect(() => { setOpen(list[0]?.id ?? ''); }, [base?.name]);
  if (!c) return null;
  const byId = new Map(places.map((p) => [p.id, p]));
  const copy = c.disciplines?.[disc];
  const tips = [...(c.disciplineTips?.[disc] ?? []), ...c.tips];
  return (
    <section id="cycling" className="section cycling">
      <Reveal className="wrap section-head">
        <div><p className="eyebrow">Ride {c.base}</p><h2 className="headline">{c.headline}</h2><p className="subhead">{c.sub}</p></div>
      </Reveal>
      <div className="wrap">
        <div className="segmented discipline-switch" role="group" aria-label="Choose your bike">
          {DISCIPLINES.map((d) => (
            <button key={d} aria-pressed={disc === d} onClick={() => pick(d)}>
              <span aria-hidden>{d === 'road' ? '🚴' : '🚵'}</span> {c.disciplines?.[d]?.label ?? (d === 'road' ? 'Road' : 'MTB')}
              <span className="count"> · {routesFor(c.routes, d).length}</span>
            </button>
          ))}
        </div>
        {copy && <div className="discipline-copy"><h3 className="title">{copy.headline}</h3><p className="subhead">{copy.sub}</p></div>}
        <div className="routes" key={disc}>
          {list.map((r) => {
            const isOpen = open === r.id;
            const start = r.start ?? r.waypoints[0]?.name ?? c.base;
            return (
              <article key={r.id} className={`route ${isOpen ? 'open' : ''}`}>
                <button className="route-head" onClick={() => setOpen(isOpen ? '' : r.id)} aria-expanded={isOpen}>
                  <RouteMap route={r} view={city.map?.view} outline={city.map?.outline} base={start} />
                  <div className="route-meta">
                    <div className="route-pills"><span className={`pill ${DIFF_CLASS[r.difficulty]}`}>{r.difficulty}</span><span className="pill">{SHAPE[r.shape]}</span>{r.surface && <span className="pill">{r.surface}</span>}<span className="pill">{r.season}</span></div>
                    <h3>{r.name}</h3>
                    <p className="route-tag">{r.tagline}</p>
                    <div className="route-numbers">
                      <span><strong>{r.km != null ? r.km.toLocaleString() : `≈${routeKm(r)}`}</strong> km</span>
                      {r.climbM != null ? <span><strong>{r.climbM.toLocaleString()}</strong> m climbing</span> : r.highM != null && <span><strong>≈{r.highM.toLocaleString()}</strong> m high point</span>}
                      {r.duration && <span><strong>{r.duration}</strong> h moving</span>}
                      <span>from {start}</span>
                    </div>
                  </div>
                  <span className="route-chev" aria-hidden>{isOpen ? 'Hide map' : 'See map'}</span>
                </button>
                {isOpen && (
                  <div className="route-body">
                    <KomootMap route={r} />
                    {r.gallery && <RouteGallery route={r} />}
                    <p>{r.body}</p>
                    <p className="route-via">{[...new Set(r.waypoints.map((w) => w.name))].join(' → ')}{r.shape === 'out-and-back' ? ' → back' : r.shape === 'loop' ? ' ↺' : ''}</p>
                    <div className="route-stops">
                      {r.stops.map((id) => byId.get(id)).filter(Boolean).map((p) => (
                        <button key={p!.id} className="chip" onClick={() => onPlace(p!)}>{p!.name}</button>
                      ))}
                    </div>
                    <div className="cta-row" style={{ justifyContent: 'flex-start' }}>
                      {safeHref(r.komoot) && <a className="btn" href={safeHref(r.komoot)} target="_blank" rel="noreferrer">Open on Komoot (GPX)</a>}
                      {safeHref(r.strava) && <a className="btn secondary" href={safeHref(r.strava)} target="_blank" rel="noreferrer">Strava segment</a>}
                      {disc === 'road' && <a className="btn secondary" href={googleBikeUrl(r)} target="_blank" rel="noreferrer">Google Maps (cycling)</a>}
                      <a className="btn secondary" href={googleStaysUrl(start)} target="_blank" rel="noopener">Stays in {start}</a>
                      <a className="btn secondary" href={googleSearchUrl(`${disc === 'mtb' ? 'noleggio mountain bike' : 'noleggio bici'} ${start}`)} target="_blank" rel="noopener">Bike rental nearby</a>
                    </div>
                    <p className="caption">{r.km != null ? `Distance, climbing and time as published on the route’s Komoot page${r.sourceNote ? ` (${r.sourceNote})` : ''}. Conditions change; check the live route before you ride.` : 'Distance and high point are estimates; open the route for exact figures.'}</p>
                  </div>
                )}
              </article>
            );
          })}
        </div>
        <div className="tips" style={{ marginTop: 48 }}>
          {tips.map((t) => <Reveal key={t.title} className="tip"><h3>{t.title}</h3><p>{t.body}</p></Reveal>)}
        </div>
      </div>
    </section>
  );
}

/* ---------------- Living tradition (La Zampogna) ---------------- */


export function Tradition({ city, places, onPlace, onFestival }: { city: CityGuide; places: Place[]; onPlace: (p: Place) => void; onFestival: (f: Festival) => void }) {
  const t = city.tradition;
  const { state, ref } = useEventPhotos(t?.photos, undefined, 5);
  if (!t) return null;
  const byId = new Map(places.map((p) => [p.id, p]));
  const fests = t.festivalIds.map((id) => city.festivals?.find((f) => f.id === id)).filter(Boolean) as Festival[];
  const today = wallClock(city.timezone);
  return (
    <section id={t.id} className="section tradition">
      <Reveal className="wrap section-head">
        <div><p className="eyebrow">{t.eyebrow}</p><h2 className="headline">{t.headline}</h2><p className="subhead">{t.sub}</p></div>
      </Reveal>
      <div ref={ref as never} className="tradition-strip">
        {(state ? state.photos : [undefined, undefined, undefined]).map((p, i) => (
          <div key={p?.src ?? i} className="tradition-photo media-stack"><RealPhoto photo={p} alt="Zampogna players" size="src" sizes="(max-width: 734px) 80vw, 480px" /></div>
        ))}
        {state && !state.photos.length && <p className="caption wrap">No free-licensed zampogna photos found right now.</p>}
      </div>
      <div className="wrap tradition-grid">
        <p className="body-l tradition-body">{t.body}</p>
        <div className="tradition-cards">
          {fests.map((f) => {
            const n = nextOccurrence(f, today);
            return (
              <button key={f.id} className="tradition-card" onClick={() => onFestival(f)}>
                <span className="tradition-date">{n.start.toLocaleDateString(undefined, { day: 'numeric', month: 'short' })}</span>
                <span><strong>{f.name}</strong><em>{f.town} · {relativeDays(n)}{f.confirm ? ' · date varies' : ''}</em></span>
              </button>
            );
          })}
          {t.placeIds.map((id) => byId.get(id)).filter(Boolean).map((p) => (
            <button key={p!.id} className="tradition-card" onClick={() => onPlace(p!)}>
              <span className="tradition-date">Visit</span>
              <span><strong>{p!.name}</strong><em>{p!.tagline}</em></span>
            </button>
          ))}
        </div>
      </div>
    </section>
  );
}
