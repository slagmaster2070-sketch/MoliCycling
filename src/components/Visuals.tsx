import { useEffect, useMemo, useState } from 'react';
import type { CityGuide, Festival, Place, Town, Category } from '../types';
import { REGION_PATHS, project } from '../content/molise-geo';
import { nextOccurrence, relativeDays } from '../lib/festivals';
import { wallClock } from '../lib/time';
import { getPhoto, SHARP_W, type PhotoResult } from '../data/photos';
import { registerCredit } from '../data/credits';
import { Reveal } from './ui';

/* ---------------- Interactive region map ---------------- */

const CAT_COLOR: Record<Category, string> = { see: '#ff7a45', culture: '#8e6cf0', eat: '#f2a516', drink: '#d6457a', party: '#2f8cff' };
const LEGEND: { key: 'all' | 'see' | 'food' | 'festivals'; label: string }[] = [
  { key: 'all', label: 'Everything' }, { key: 'see', label: 'Sights' }, { key: 'food', label: 'Food & wine' }, { key: 'festivals', label: 'Festivals' },
];

export function RegionMap({ city, places, festivals, towns, base, reachKm = 45, onPlace, onFestival, onBase }: {
  city: CityGuide; places: Place[]; festivals: Festival[]; towns: Town[]; base?: Town; reachKm?: number;
  onPlace: (p: Place) => void; onFestival: (f: Festival) => void; onBase: (t: Town) => void;
}) {
  const map = city.map!;
  const [filter, setFilter] = useState<(typeof LEGEND)[number]['key']>('all');
  const [hover, setHover] = useState<{ x: number; y: number; title: string; sub: string } | null>(null);
  const { x: vx, y: vy, w: vw, h: vh } = map.view;
  const u = vw / 76; // label/pin scale relative to the Molise framing

  const showPlace = (p: Place) => filter === 'all' || (filter === 'see' && (p.category === 'see' || p.category === 'culture')) || (filter === 'food' && (p.category === 'eat' || p.category === 'drink'));
  const showFest = filter === 'all' || filter === 'festivals';
  const today = wallClock(city.timezone);

  // Day-trip reach: 45 km drawn as a projected ellipse around the base.
  const ring = useMemo(() => {
    if (!base) return null;
    const [cx, cy] = project(base.lat, base.lon);
    const dLat = reachKm / 111.2, dLon = reachKm / (111.32 * Math.cos((base.lat * Math.PI) / 180));
    const [ex] = project(base.lat, base.lon + dLon);
    const [, ny] = project(base.lat + dLat, base.lon);
    const [, sy] = project(base.lat - dLat, base.lon);
    return { cx, cy, rx: ex - cx, ry: (sy - ny) / 2 };
  }, [base, reachKm]);

  const tip = (lat: number, lon: number, title: string, sub: string) => {
    const [x, y] = project(lat, lon);
    setHover({ x: ((x - vx) / vw) * 100, y: ((y - vy) / vh) * 100, title, sub });
  };

  return (
    <section id="map" className="section">
      <Reveal className="wrap section-head">
        <div><p className="eyebrow">The map</p><h2 className="headline">All of {city.name}, at a glance.</h2>
          <p className="subhead">Tap a pin for details. The ring shows what’s within about {reachKm} km of {base ? base.name : 'your base'}.</p></div>
      </Reveal>
      <div className="wrap">
        <div className="map-toolbar">
          <div className="segmented" role="group" aria-label="Map filter">
            {LEGEND.map((l) => <button key={l.key} aria-pressed={filter === l.key} onClick={() => setFilter(l.key)}>{l.label}</button>)}
          </div>
          <div className="map-legend" aria-hidden>
            <span><i style={{ background: CAT_COLOR.see }} />Sights</span><span><i style={{ background: CAT_COLOR.culture }} />Culture</span>
            <span><i style={{ background: CAT_COLOR.eat }} />Food</span><span><i style={{ background: CAT_COLOR.drink }} />Wine &amp; drink</span>
            <span><i className="diamond" />Festival</span>
          </div>
        </div>
        <div className="map-frame" onMouseLeave={() => setHover(null)}>
          <svg viewBox={`${vx} ${vy} ${vw} ${vh}`} className="map-svg" role="img" aria-label={`Illustrated map of ${city.name}`}>
            <defs>
              <filter id="map-shadow" x="-10%" y="-10%" width="120%" height="120%"><feDropShadow dx="0" dy={0.4 * u} stdDeviation={0.7 * u} floodOpacity=".18" /></filter>
              <pattern id="map-waves" width={3 * u} height={1.6 * u} patternUnits="userSpaceOnUse"><path d={`M0 ${0.8 * u} q${0.75 * u} ${-0.5 * u} ${1.5 * u} 0 t${1.5 * u} 0`} className="map-wave" fill="none" /></pattern>
            </defs>
            <rect x={vx} y={vy} width={vw} height={vh} className="map-sea" />
            <rect x={vx} y={vy} width={vw} height={vh} fill="url(#map-waves)" />
            {map.context.map((k) => <path key={k} d={REGION_PATHS[k]} className="map-context" />)}
            <path d={REGION_PATHS[map.outline]} className="map-region" filter="url(#map-shadow)" />
            {map.labels.map((l) => { const [x, y] = project(l.lat, l.lon); return <text key={l.text} x={x} y={y} className={l.sea ? 'map-label sea' : 'map-label'} fontSize={(l.sea ? 1.25 : 0.95) * u} textAnchor="middle">{l.text}</text>; })}

            {ring && <ellipse cx={ring.cx} cy={ring.cy} rx={ring.rx} ry={ring.ry} className="map-ring" />}

            {places.filter(showPlace).map((p) => {
              const [x, y] = project(p.lat, p.lon);
              return (
                <g key={p.id} className="map-pin" role="button" tabIndex={0} aria-label={`${p.name}: ${p.tagline}`}
                  onClick={() => onPlace(p)} onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') onPlace(p); }}
                  onMouseEnter={() => tip(p.lat, p.lon, p.name, p.tagline)} onFocus={() => tip(p.lat, p.lon, p.name, p.tagline)}>
                  <circle cx={x} cy={y} r={1.6 * u} fill="transparent" />
                  <circle cx={x} cy={y} r={0.62 * u} fill={CAT_COLOR[p.category]} className="map-pin-dot" />
                </g>
              );
            })}

            {showFest && festivals.map((f) => {
              const [x, y] = project(f.lat, f.lon);
              const n = nextOccurrence(f, today);
              const s = 0.85 * u;
              return (
                <g key={f.id} className="map-pin" role="button" tabIndex={0} aria-label={`${f.name}, ${f.town}: ${f.when}`}
                  onClick={() => onFestival(f)} onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') onFestival(f); }}
                  onMouseEnter={() => tip(f.lat, f.lon, f.name, `${f.town} · ${relativeDays(n)}`)} onFocus={() => tip(f.lat, f.lon, f.name, `${f.town} · ${relativeDays(n)}`)}>
                  <circle cx={x + 0.9 * u} cy={y - 0.9 * u} r={1.6 * u} fill="transparent" />
                  <rect x={x + 0.9 * u - s / 2} y={y - 0.9 * u - s / 2} width={s} height={s} transform={`rotate(45 ${x + 0.9 * u} ${y - 0.9 * u})`} className="map-fest" rx={0.12 * u} />
                </g>
              );
            })}
            {towns.map((t) => {
              const [x, y] = project(t.lat, t.lon);
              const active = base?.name === t.name;
              return (
                <g key={t.name} className={`map-town ${active ? 'active' : ''}`} onClick={() => onBase(t)} role="button" tabIndex={0} aria-label={`Use ${t.name} as base`}
                  onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') onBase(t); }}>
                  <circle cx={x} cy={y} r={0.75 * u} className="map-town-dot" />
                  <text x={x} y={y - 1.3 * u} fontSize={1.15 * u} textAnchor="middle" className="map-town-label" strokeWidth={0.32 * u}>{t.name}</text>
                </g>
              );
            })}

          </svg>
          {hover && (
            <div className="map-tip" style={{ left: `${hover.x}%`, top: `${hover.y}%` }} role="status">
              <strong>{hover.title}</strong><span>{hover.sub}</span>
            </div>
          )}
        </div>
        <p className="caption" style={{ marginTop: 10 }}>Illustrative map; pin positions are approximate. Tap a town to make it your base. Outline © svg-maps (CC BY 4.0).</p>
      </div>
    </section>
  );
}

/* ---------------- Facts band ---------------- */

export function Facts({ city }: { city: CityGuide }) {
  if (!city.facts?.length) return null;
  return (
    <section className="section dark facts-band" aria-label={`${city.name} in numbers`}>
      <Reveal className="wrap"><p className="eyebrow">{city.name} in numbers</p><h2 className="headline" style={{ maxWidth: 760 }}>Small region. Big character.</h2></Reveal>
      <div className="wrap facts-grid">
        {city.facts.map((f) => (
          <Reveal key={f.label} className="fact"><p className="fact-big">{f.value}</p><p className="fact-text">{f.label}</p></Reveal>
        ))}
      </div>
    </section>
  );
}

/* ---------------- When to go ---------------- */

const MONTHS = ['J', 'F', 'M', 'A', 'M', 'J', 'J', 'A', 'S', 'O', 'N', 'D'];
const MONTHS_LONG = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];

export function WhenToGo({ city, now }: { city: CityGuide; now: Date }) {
  if (!city.seasons?.length) return null;
  const cur = wallClock(city.timezone, now).getMonth();
  const festMonths = new Map<number, string[]>();
  (city.festivals ?? []).forEach((f) => { const m = nextOccurrence(f, wallClock(city.timezone, now)).start.getMonth(); festMonths.set(m, [...(festMonths.get(m) ?? []), f.name]); });
  const rows = [...city.seasons, { label: 'Festivals', months: [...festMonths.keys()].map((m) => m + 1), color: '#ff4fd8' }];
  const nowList = rows.filter((r) => r.months.includes(cur + 1)).map((r) => r.label.toLowerCase());
  return (
    <section id="when" className="section">
      <Reveal className="wrap section-head">
        <div><p className="eyebrow">When to go</p><h2 className="headline">Every season has a reason.</h2>
          <p className="subhead">Right now ({MONTHS_LONG[cur]}): {nowList.length ? nowList.join(', ') : 'quiet season — perfect for empty borghi'}.</p></div>
      </Reveal>
      <div className="wrap">
        <div className="season-grid" role="table" aria-label="Best months by activity">
          <div className="season-row season-head" role="row">
            <span role="columnheader" />
            {MONTHS.map((m, i) => <span key={i} role="columnheader" className={i === cur ? 'cur' : ''} title={MONTHS_LONG[i]}>{m}</span>)}
          </div>
          {rows.map((r) => (
            <div key={r.label} className="season-row" role="row">
              <span role="rowheader" className="season-label">{r.label}</span>
              {MONTHS.map((_, i) => {
                const on = r.months.includes(i + 1);
                const title = r.label === 'Festivals' && festMonths.get(i) ? festMonths.get(i)!.join(', ') : `${r.label}: ${MONTHS_LONG[i]}`;
                return <span key={i} role="cell" className={`season-cell ${i === cur ? 'cur' : ''}`} title={on ? title : undefined}>
                  {on && <i style={{ background: r.color }} aria-label={title} />}
                </span>;
              })}
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

/* ---------------- Hero slideshow ---------------- */

type HeroImg = { src: string; srcset?: string; url: string; credit: string };
const fromHosted = (h: PhotoResult[] = []): HeroImg[] => h.map((p) => ({ src: p.src, srcset: p.srcset, url: p.pageUrl, credit: `${p.credit} · ${p.license}` }));

/** Hosted images (editor-supplied) come first, so the guide opens on them; searched slides follow. */
export function useHeroSlides(refs: string[], hosted?: PhotoResult[]) {
  const [imgs, setImgs] = useState<HeroImg[]>(() => fromHosted(hosted));
  useEffect(() => {
    let alive = true;
    setImgs(fromHosted(hosted));
    hosted?.forEach((p) => registerCredit(p, p.caption ?? ''));
    refs.forEach((r) => getPhoto({ wiki: r, name: r }).then((p) => {
      // Full-bleed hero: only sharp photos (≥1600px wide when the width is known).
      if (!alive || !p || (p.width && p.width < SHARP_W)) return;
      const img = new Image();
      if (p.srcset) { img.sizes = '100vw'; img.srcset = p.srcset; }
      img.onload = () => { registerCredit(p, r); } ; img.addEventListener('load', () => alive && setImgs((s) => (s.some((x) => x.src === p.src) ? s : [...s, { src: p.src, srcset: p.srcset, url: p.pageUrl, credit: `${p.credit} · ${p.license}` }])));
      img.src = p.src;
    }));
    return () => { alive = false; };
  }, [refs.join('|'), hosted?.map((h) => h.src).join('|')]);
  return imgs;
}

export function HeroBackdrop({ slides, hosted }: { slides: string[]; hosted?: PhotoResult[] }) {
  const imgs = useHeroSlides(slides, hosted);
  const [i, setI] = useState(0);
  useEffect(() => {
    if (imgs.length < 2 || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const id = setInterval(() => setI((x) => (x + 1) % imgs.length), 6500);
    return () => clearInterval(id);
  }, [imgs.length]);
  const cur = imgs.length ? i % imgs.length : -1;
  return (
    <>
      <div className="hero-ph" />
      {imgs.map((im, k) => <img key={im.src} className={`hero-slide ${k === cur ? 'on' : ''}`} src={im.src} srcSet={im.srcset} sizes="100vw" alt="" decoding="async" />)}
            {imgs.length > 1 && <div className="hero-dots" aria-hidden>{imgs.map((_, k) => <i key={k} className={k === cur ? 'on' : ''} />)}</div>}
    </>
  );
}

