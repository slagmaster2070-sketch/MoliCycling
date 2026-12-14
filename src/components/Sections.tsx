import { BookNow, googleStaysUrl } from './BookNow';
import { useEffect, useMemo, useState } from 'react';
import type { CityEvent, CityGuide, EventKind, Festival, Place, Venue, Category, Town } from '../types';
import type { Weather } from '../data/weather';
import type { EventFeed } from '../data/events';
import type { Live } from '../hooks';
import { useFestivalPhotos, usePhoto } from '../hooks';
import { formatClock, formatDayIn, formatTimeIn, openState, wallClock } from '../lib/time';
import { distanceKm, formatDistance, travelLabel, type TravelMode } from '../lib/geo';
import { relativeDays, upcoming } from '../lib/festivals';
import { buildPlan } from '../lib/plan';
import { searchCities, type GeoResult } from '../data/geocode';
import { getKeys, setKeys } from '../lib/settings';
import { Gallery, OpenLabel, PlaceCard, SkeletonCards } from './Cards';
import { RealPhoto, SIZES } from './RealPhoto';
import { BasePicker } from './Base';
import { Logo } from './Logo';
import type { PhotoRef, PhotoResult } from '../data/photos';
import { HeroBackdrop } from './Visuals';
import { Sheet } from './Sheet';
import { Icons, KIND_LABEL, Reveal, SourceBadge, ago } from './ui';

type LatLon = { lat: number; lon: number };

/* ---------------- Navigation ---------------- */

export function GlobalNav({ onSettings, city }: { onSearch?: () => void; onSettings: () => void; city: CityGuide }) {
  const has = (id: string) => (city.features ?? []).some((f) => f.id === id);
  const extra: [string, string][] = [
    ...(city.cycling ? [['#cycling', 'Ride'] as [string, string]] : []),
    ...(city.festivals?.length ? [['#festivals', 'Festivals'] as [string, string]] : []),
    ...(city.nature ? [['#nature', 'Nature'] as [string, string]] : []),
    ...(has('tartufo') ? [['#tartufo', 'Truffle'] as [string, string]] : []),
    ...(has('vini-montagna') ? [['#vini-montagna', 'Wine'] as [string, string]] : []),
    ...(has('vini-puglia') ? [['#vini-puglia', 'Wine'] as [string, string]] : []),
    ...(city.partner ? [[`#${city.partner.id}`, city.partner.name] as [string, string]] : []),
  ];
  return (
    <nav className="gnav" aria-label="Global">
      <div className="gnav-inner">
        <a className="brand" href="/" aria-label="MoliCycling home"><Logo size={26} /></a>
        <div className="gnav-links">
          {extra.map(([h, l]) => <a key={h} href={h}>{l}</a>)}<a href="#see">See</a><a href="#eat">Eat</a>{city.top5 && <a href="#top5">Top 5</a>}<a href="#nightlife">Nightlife</a><a href="#tonight">Tonight</a>{city.map && <a href="#map">Map</a>}<a href="#nearby">Near me</a><a href="#plan">Plan</a><a href="#tips">Tips</a>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
          <BookNow small label="Book" />
          <button onClick={onSettings} aria-label="Live data settings">{Icons.settings}</button>
        </div>
      </div>
    </nav>
  );
}

const LOCAL_LINKS = [['cycling', 'Ride'], ['festivals', 'Festivals'], ['see', 'See'], ['eat', 'Eat'], ['nightlife', 'Nightlife'], ['tonight', 'Tonight'], ['nearby', 'Near me']] as const;

export function LocalNav({ city, baseName, onBase }: { city: CityGuide; onSearch?: () => void; baseName?: string; onBase?: () => void }) {
  const [active, setActive] = useState<string>('');
  useEffect(() => {
    const ids = [...LOCAL_LINKS.map(([id]) => id), 'plan'];
    const io = new IntersectionObserver((entries) => {
      entries.forEach((e) => { if (e.isIntersecting) setActive(e.target.id); });
    }, { rootMargin: '-40% 0px -55% 0px' });
    ids.forEach((id) => { const el = document.getElementById(id); if (el) io.observe(el); });
    return () => io.disconnect();
  }, [city.slug]);
  return (
    <nav className="lnav" aria-label={`${city.name} sections`}>
      <div className="lnav-inner">
        <a className="lnav-title" href="#top">{city.name}</a>
        <div className="lnav-right">
          <div className="lnav-links">{LOCAL_LINKS.filter(([id]) => id !== 'festivals' || !!city.festivals?.length).map(([id, label]) => <a key={id} href={`#${id}`} className={active === id ? 'active' : ''}>{label}</a>)}</div>
          {onBase && baseName && <button className="btn small secondary base-btn" onClick={onBase} aria-label={`Your base: ${baseName}. Change base`}>📍 {baseName}</button>}
          <a className="btn small" href="#plan">Plan my day</a>
        </div>
      </div>
    </nav>
  );
}

/* ---------------- Hero + live bar ---------------- */

export function Hero({ city }: { city: CityGuide }) {
  return (
    <header className="hero" id="top">
      <HeroBackdrop slides={city.hero.slides ?? [city.hero.wiki ?? city.name]} hosted={city.hero.images} />
      <div className="hero-copy">
        <p className="eyebrow">{city.country}</p>
        {city.hero.accent
          ? <h1 className="hero-title" aria-label={`${city.hero.headline} ${city.hero.accent}`}>
              <span className="hero-lead" style={{ ['--lead-chars' as string]: city.hero.headline.length }}>{city.hero.headline}</span>
              <span className="hero-accent" style={{ ['--chars' as string]: city.hero.accent.length }}>{city.hero.accent}</span>
            </h1>
          : <h1 className="display">{city.hero.headline}</h1>}
        <p className="subhead" style={{ fontSize: 'clamp(21px,2.6vw,32px)' }}>{city.hero.subhead}</p>
        <div className="cta-row">
          {city.cycling ? <>
            <a className="btn" href="#cycling" onClick={() => window.dispatchEvent(new CustomEvent('mc:discipline', { detail: 'road' }))}>Road rides</a>
            <a className="btn" href="#cycling" onClick={() => window.dispatchEvent(new CustomEvent('mc:discipline', { detail: 'mtb' }))}>MTB trails</a>
          </> : <a className="btn" href="#see">Start exploring</a>}
          {city.curated && <BookNow secondary label="Book a stay" />}
        </div>
      </div>
    </header>
  );
}

export function LiveBar({ city, now, weather, openCount, tonightCount }: { city: CityGuide; now: Date; weather: Live<Weather>; openCount: number; tonightCount?: number }) {
  const w = weather.data;
  const next = city.festivals?.length ? upcoming(city.festivals, wallClock(city.timezone, now))[0] : undefined;
  const sunset = w ? w.sunset.slice(11, 16) : null;
  return (
    <div className="livebar" aria-live="polite">
      <div className="livebar-inner">
        <span><span className="live-dot" aria-hidden />Live in {city.name}</span>
        <span><strong>{formatClock(city.timezone, now)}</strong> local time</span>
        {w ? <span>{w.icon} <strong>{w.tempC}°</strong> {w.label} · H {w.todayMax}° L {w.todayMin}°{w.rainChance >= 30 ? ` · ${w.rainChance}% rain` : ''}</span>
          : weather.error ? <span>Weather unavailable</span> : <span className="skeleton" style={{ width: 160, height: 16 }} />}
        {sunset && <span>Sunset <strong>{sunset}</strong></span>}
        <span><strong>{openCount}</strong> {openCount === 1 ? 'place' : 'places'} open now</span>
        {next && <span><a href="#festivals">{next.f.name}</a> · {relativeDays(next.n).toLowerCase()}</span>}
        {tonightCount != null && <span><strong>{tonightCount}</strong> {tonightCount === 1 ? 'event' : 'events'} today</span>}
      </div>
    </div>
  );
}

export function Chapters({ festivals }: { festivals?: boolean }) {
  const items: [string, string, JSX.Element][] = [...(festivals ? [['festivals', 'Festivals', Icons.fire], ['nature', 'Nature', Icons.leaf], ['cycling', 'Cycling', Icons.bike]] as [string, string, JSX.Element][] : []), ['see', 'See', Icons.see], ['eat', 'Eat', Icons.eat], ['nightlife', 'Drink', Icons.drink], ['nightlife', 'Party', Icons.party], ['tonight', 'Tonight', Icons.tonight], ['nearby', 'Near me', Icons.near], ['plan', 'Plan', Icons.plan]];
  return (
    <nav className="chapters" aria-label="Chapters">
      {items.map(([id, label, icon]) => <a key={label} className="chapter" href={`#${id}`}><span className="chapter-icon">{icon}</span>{label}</a>)}
    </nav>
  );
}

/* ---------------- Promo tiles ---------------- */

function Tile({ dark, eyebrow, title, sub, href, cta, photo: pref, hosted }: { dark?: boolean; eyebrow: string; title: string; sub: string; href: string; cta: string; photo?: PhotoRef; hosted?: PhotoResult }) {
  const { photo: found, ref } = usePhoto(hosted ? undefined : pref);
  const photo = hosted ?? found;
  return (
    <a ref={ref as never} className={`tile ${dark ? 'dark' : ''}`} href={href} style={{ textDecoration: 'none' }}>
      <div className="tile-copy">
        <p className="eyebrow">{eyebrow}</p>
        <h2 className="headline" style={{ fontSize: 'clamp(32px,4vw,48px)' }}>{title}</h2>
        <p className="subhead" style={{ fontSize: 21 }}>{sub}</p>
        <div className="cta-row"><span className="btn small">{cta}</span></div>
      </div>
      <div className="tile-media media-stack"><RealPhoto photo={pref || hosted ? photo : null} alt="" size="src" sizes={SIZES.tile} /></div>
    </a>
  );
}

export function Tiles({ city, places }: { city: CityGuide; places: Place[] }) {
  const pick = (c: Category): PhotoRef | undefined => { const p = places.find((x) => x.category === c && (x.wiki || x.photo)); return p && { photo: p.photo, wiki: p.wiki, name: p.name, area: p.area }; };
  const fest = city.festivals?.[0];
  const region = city.kind === 'region';
  return (
    <section className="tiles" aria-label="Highlights">
      <Tile dark eyebrow="Must-see" title="The icons." sub={`The sights that define ${city.name}.`} href="#see" cta="Explore" photo={pick('see')} />
      <Tile eyebrow="Eat" title="Eat like a local." sub={region ? (city.copy?.eatTile ?? 'Truffles, caciocavallo, brodetto and native wine.') : 'Institutions, markets and the best bite in town.'} href="#eat" cta={region ? 'Taste it' : 'Find a table'} photo={pick('eat')} />
      {region && city.map
        ? <Tile eyebrow="Explore" title="The map." sub="Every sight, festival and base town in one view." href="#map" cta="Open the map" photo={{ name: city.name, photo: city.mapPhoto ?? `${city.name} panorama` }} />
        : <Tile eyebrow="Tonight" title="What’s on." sub="Cinema, theatre and live music, updated live." href="#tonight" cta="See tonight" photo={{ name: `${city.name} theatre` }} />}
      {region
        ? <Tile dark eyebrow="Traditions" title={city.copy?.festivalsTileTitle ?? 'Fire & festivals.'} sub={city.copy?.festivalsTileSub ?? 'Torches, ox-carts and flying saints.'} href="#festivals" cta="See the calendar" hosted={fest?.images?.[0]} photo={fest && { photo: fest.photo, wiki: fest.wiki, name: fest.name, area: fest.town }} />
        : <Tile dark eyebrow="After dark" title="Night moves." sub="Rooftops at sunset. Clubs till sunrise." href="#nightlife" cta="Go out" photo={pick('party')} />}
    </section>
  );
}

/* ---------------- Category galleries ---------------- */

export function CategorySection({ id, eyebrow, title, sub, places, tz, now, from, onOpen, alt, loading }: {
  id: string; eyebrow: string; title: string; sub: string; places: Place[]; tz: string; now: Date; from: LatLon; onOpen: (p: Place) => void; alt?: boolean; loading?: boolean;
}) {
  return (
    <section id={id} className={`section ${alt ? 'alt' : ''}`}>
      <Reveal className="wrap section-head">
        <div><p className="eyebrow">{eyebrow}</p><h2 className="headline">{title}</h2><p className="subhead">{sub}</p></div>
      </Reveal>
      <Gallery label={title}>
        {places.length ? places.map((p) => <PlaceCard key={p.id} place={p} tz={tz} now={now} onOpen={onOpen} from={from} />)
          : loading ? <SkeletonCards /> : <div className="notice" style={{ minWidth: 300 }}>Nothing to show here yet.</div>}
      </Gallery>
    </section>
  );
}

export function NightlifeSection({ places, tz, now, from, onOpen, title = 'Drink. Dance. Repeat.', sub = 'From sunset rooftops to sunrise dance floors.' }: { places: Place[]; tz: string; now: Date; from: LatLon; onOpen: (p: Place) => void; title?: string; sub?: string }) {
  const [tab, setTab] = useState<'drink' | 'party'>('drink');
  const list = places.filter((p) => p.category === tab);
  return (
    <section id="nightlife" className="section dark">
      <Reveal className="wrap section-head">
        <div><p className="eyebrow">After dark</p><h2 className="headline">{title}</h2><p className="subhead">{sub}</p></div>
        <div className="segmented" role="group" aria-label="Nightlife type">
          <button aria-pressed={tab === 'drink'} onClick={() => setTab('drink')}>Bars</button>
          <button aria-pressed={tab === 'party'} onClick={() => setTab('party')}>Clubs &amp; late</button>
        </div>
      </Reveal>
      <Gallery label="Nightlife">{list.length ? list.map((p) => <PlaceCard key={p.id} place={p} tz={tz} now={now} onOpen={onOpen} from={from} />) : <SkeletonCards />}</Gallery>
    </section>
  );
}

/* ---------------- Tonight (live events) ---------------- */

const FILTERS: [EventKind | 'all', string][] = [['all', 'All'], ['cinema', 'Cinema'], ['theatre', 'Theatre'], ['music', 'Music'], ['comedy', 'Comedy'], ['other', 'More']];

export function Tonight({ city, feed, venues, from, mode = 'walk', onEvent, onVenue, onSettings }: {
  city: CityGuide; feed: Live<EventFeed>; venues: Venue[]; from: LatLon; mode?: TravelMode; onEvent: (e: CityEvent) => void; onVenue: (v: Venue) => void; onSettings: () => void;
}) {
  const [f, setF] = useState<EventKind | 'all'>('all');
  const match = (k: EventKind) => f === 'all' || k === f || (f === 'other' && !['cinema', 'theatre', 'music', 'comedy'].includes(k));
  const events = (feed.data?.events ?? []).filter((e) => match(e.kind));
  const groups = useMemo(() => {
    const m = new Map<string, CityEvent[]>();
    events.slice(0, 40).forEach((e) => { const d = formatDayIn(city.timezone, e.start); m.set(d, [...(m.get(d) ?? []), e]); });
    return [...m.entries()];
  }, [events, city.timezone]);
  const vlist = venues.filter((v) => match(v.kind));

  return (
    <section id="tonight" className="section dark">
      <Reveal className="wrap section-head">
        <div>
          <p className="eyebrow"><span className="live-dot" aria-hidden />Live</p>
          <h2 className="headline">{city.kind === 'region' ? `Tonight across ${city.name}.` : `Tonight in ${city.name}.`}</h2>
          <p className="subhead">{city.copy?.tonightSub ?? 'Cinema, theatre, concerts and more — refreshed every five minutes.'}</p>
        </div>
        <div className="segmented" role="group" aria-label="Event type">
          {FILTERS.map(([k, l]) => <button key={k} aria-pressed={f === k} onClick={() => setF(k)}>{l}</button>)}
        </div>
      </Reveal>
      <div className="wrap">
        {feed.data?.configured && (
          <p className="caption" style={{ color: '#86868b', margin: '0 0 12px' }}>
            {feed.data.provider} · updated {ago(feed.data.fetchedAt)} · <button onClick={feed.refresh} style={{ background: 'none', border: 0, color: 'var(--link-on-dark)', cursor: 'pointer', padding: 0, fontSize: 12 }}>{feed.loading ? 'Refreshing…' : 'Refresh'}</button>
          </p>
        )}
        {feed.loading && !feed.data && <div className="skeleton" style={{ height: 240 }} />}
        {feed.error && !feed.data && <div className="notice">Couldn’t reach the live events feed ({feed.error}). <button className="btn small" onClick={feed.refresh}>Try again</button></div>}
        {feed.data && !feed.data.configured && (
          <div className="notice">
            <span><strong style={{ color: '#f5f5f7' }}>Connect a live listings feed.</strong> Add a free Ticketmaster Discovery key to see tonight’s concerts, shows and screenings here. Until then, jump straight to each venue’s official programme below.</span>
            <button className="btn small" onClick={onSettings}>Connect</button>
          </div>
        )}
        {feed.data?.configured && groups.length === 0 && <div className="notice">No {f === 'all' ? '' : KIND_LABEL[f as EventKind].toLowerCase() + ' '}listings in the next three days from {feed.data.provider}. Check the venue programmes below.</div>}
        {groups.map(([day, list]) => (
          <div key={day} style={{ marginBottom: 32 }}>
            <h3 className="title" style={{ fontSize: 24, margin: '0 0 14px' }}>{day}</h3>
            <div className="list">
              {list.map((e) => (
                <button key={e.id} className="row" onClick={() => onEvent(e)}>
                  <span className="row-time">{formatTimeIn(city.timezone, e.start)}</span>
                  <span><p className="row-title">{e.title}</p><p className="row-meta">{KIND_LABEL[e.kind]} · {e.venue}</p></span>
                  <span className="row-aside">{e.priceFrom ? `from ${e.priceFrom}` : ''}{e.venueLat != null ? <><br />{formatDistance(distanceKm(from.lat, from.lon, e.venueLat, e.venueLon!))}</> : null}</span>
                </button>
              ))}
            </div>
          </div>
        ))}

        {vlist.length > 0 && <>
          <h3 className="title" style={{ fontSize: 24, margin: '48px 0 6px' }}>Today’s programme, straight from the source.</h3>
          <p className="small" style={{ color: '#a1a1a6', margin: '0 0 20px' }}>The city’s key screens and stages. One tap opens their official listings.</p>
          <div className="list">
            {vlist.map((v) => (
              <button key={v.id} className="row" onClick={() => onVenue(v)}>
                <span className="row-time" style={{ fontSize: 13, color: '#a1a1a6', fontWeight: 600 }}>{KIND_LABEL[v.kind]}</span>
                <span><p className="row-title">{v.name}</p><p className="row-meta">{v.tagline}</p></span>
                <span className="row-aside">{v.area}<br />{travelLabel(distanceKm(from.lat, from.lon, v.lat, v.lon), mode)}</span>
              </button>
            ))}
          </div>
        </>}
      </div>
    </section>
  );
}

/* ---------------- Near me (live OSM) ---------------- */

export function Nearby({ places, live, tz, now, origin, usingGps, locErr, onLocate, onOpen, baseName, towns, onBase }: {
  places: Place[]; live: Live<Place[]>; tz: string; now: Date; origin: LatLon; usingGps: boolean; locErr: string | null; onLocate: () => void; onOpen: (p: Place) => void;
  baseName?: string; towns?: Town[]; onBase?: (t: Town) => void;
}) {
  const [cat, setCat] = useState<Category>('eat');
  const [openOnly, setOpenOnly] = useState(true);
  const scored = places
    .filter((p) => p.category === cat)
    .map((p) => ({ p, km: distanceKm(origin.lat, origin.lon, p.lat, p.lon), s: openState(p.openingHours, tz, now) }))
    .sort((a, b) => a.km - b.km);
  const openList = scored.filter((x) => x.s.known && x.s.open);
  // Nothing open (e.g. 5am)? Show the closest places with published hours and when they open.
  const fallback = openOnly && openList.length === 0;
  const list = (openOnly ? (fallback ? scored.filter((x) => x.s.known) : openList) : scored).slice(0, 12);
  return (
    <section id="nearby" className="section alt">
      <Reveal className="wrap section-head">
        <div><p className="eyebrow">Near me</p><h2 className="headline">Open right now.</h2>
          <p className="subhead">{usingGps ? 'Closest to you' : baseName ? `Closest to ${baseName} centre` : 'Closest to the city centre'}, with live opening hours.</p></div>
        <button className="btn secondary small" onClick={onLocate}>{Icons.near}&nbsp;{usingGps ? 'Update location' : 'Use my location'}</button>
      </Reveal>
      <div className="wrap">
        <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap', marginBottom: 20, alignItems: 'center' }}>
          <div className="segmented" role="group" aria-label="Category">
            {([['eat', 'Eat'], ['drink', 'Drink'], ['party', 'Nightlife'], ['culture', 'Culture'], ['see', 'See']] as [Category, string][]).map(([k, l]) =>
              <button key={k} aria-pressed={cat === k} onClick={() => setCat(k)}>{l}</button>)}
          </div>
          <div className="segmented" role="group" aria-label="Open filter">
            <button aria-pressed={openOnly} onClick={() => setOpenOnly(true)}>Open now</button>
            <button aria-pressed={!openOnly} onClick={() => setOpenOnly(false)}>All</button>
          </div>
        </div>
        {towns && onBase && <TownPicker towns={towns} current={usingGps ? undefined : baseName} onPick={onBase} />}
        {locErr && <p className="caption" style={{ marginBottom: 12 }}>{locErr}</p>}
        {live.loading && !live.data && <div className="skeleton" style={{ height: 320 }} />}
        {live.error && !live.data && <div className="notice" style={{ marginBottom: 16 }}>Live venue data is unavailable right now ({live.error}). Showing editor’s picks only. <button className="btn small" onClick={live.refresh}>Retry</button></div>}
        {fallback && list.length > 0 && <p className="small" style={{ color: 'var(--text-2)', margin: '0 0 12px' }}>Nothing here is open right now. Here’s what’s closest, and when it opens.</p>}
        {list.length > 0 ? (
          <div className="list">
            {list.map(({ p, km }) => (
              <button key={p.id} className="row" onClick={() => onOpen(p)}>
                <span className="row-time" style={{ fontSize: 15 }}>{formatDistance(km)}</span>
                <span><p className="row-title">{p.name}</p><p className="row-meta">{p.tagline}{p.area ? ` · ${p.area}` : ''}</p></span>
                <span className="row-aside"><OpenLabel hours={p.openingHours} tz={tz} now={now} /><br /><SourceBadge source={p.source} /></span>
              </button>
            ))}
          </div>
        ) : !live.loading && <div className="notice">Nothing {openOnly ? 'confirmed open' : 'listed'} nearby in this category{openOnly ? ' — try “All” to include places without published hours' : ''}.</div>}
        <p className="caption" style={{ marginTop: 14 }}>“Open now” uses published hours in {tz.replace('_', ' ')} time. Places without published hours appear under “All”.</p>
      </div>
    </section>
  );
}

/* ---------------- Plan my day ---------------- */

export function PlanSection({ city, places, weather, onOpen, base, onBase }: { city: CityGuide; places: Place[]; weather?: Weather; onOpen: (p: Place) => void; base?: Town; onBase?: (t: Town) => void }) {
  const [seed, setSeed] = useState(7);
  const region = city.kind === 'region';
  const start = base ?? { lat: city.lat, lon: city.lon };
  const plan = useMemo(() => buildPlan(places, { wet: !!weather?.wet, today: wallClock(city.timezone), seed, start, mode: region ? 'drive' : 'walk', maxKmFromStart: region ? 45 : undefined }), [places, weather?.wet, seed, start.lat, start.lon, region, city.timezone]);
  return (
    <section id="plan" className="section">
      <Reveal className="wrap section-head">
        <div><p className="eyebrow">Plan my day</p><h2 className="headline">{region && base ? `A perfect day from ${base.name}.` : 'A perfect day, planned for you.'}</h2>
          <p className="subhead">{weather?.wet ? 'Rain is likely, so we’ve leaned indoors.' : (region ? 'Short drives, opening hours and the light — all within about 45 minutes of your base.' : 'Built around opening hours, walking distance and the light.')}</p></div>
        <button className="btn secondary small" onClick={() => setSeed((s) => s + 1)}>Shuffle</button>
      </Reveal>
      <div className="wrap">
        {region && city.towns && base && onBase && <TownPicker towns={city.towns} current={base.name} onPick={onBase} />}
        <div className="plan">
          {plan.map((col) => (
            <div key={col.key} className="plan-col">
              <p className="plan-slot">{col.label}</p>
              {col.stops.length === 0 && <p className="small" style={{ color: 'var(--text-2)' }}>Free time — wander.</p>}
              {col.stops.map((s) => (
                <div key={s.place.id}>
                  {s.leg && <p className="plan-walk">↓ {s.leg.label}</p>}
                  <button className="plan-item" onClick={() => onOpen(s.place)}>
                    <p className="caption" style={{ margin: 0 }}>{s.at}</p>
                    <h4>{s.place.name}</h4>
                    <p>{s.place.tagline}</p>
                  </button>
                </div>
              ))}
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

/* ---------------- Region: base town picker ---------------- */

export function TownPicker(props: { towns: Town[]; current?: string; onPick: (t: Town) => void }) {
  return <BasePicker {...props} />;
}

/* ---------------- Festivals & traditions ---------------- */

export function Festivals({ city, now, onOpen }: { city: CityGuide; now: Date; onOpen: (f: Festival) => void }) {
  if (!city.festivals?.length) return null;
  const list = upcoming(city.festivals, wallClock(city.timezone, now));
  return (
    <section id="festivals" className="section alt">
      <Reveal className="wrap section-head">
        <div><p className="eyebrow">Festivals &amp; traditions</p><h2 className="headline">{city.copy?.festivalsTitle ?? 'The days that matter.'}</h2>
          <p className="subhead">The days {city.name} comes alive — next one first.</p></div>
      </Reveal>
      <Gallery label="Festivals">
        {list.map(({ f, n }) => (
          <button key={f.id} className="card" onClick={() => onOpen(f)} aria-label={`${f.name}, ${f.town}. ${f.when}`}>
            <FestivalMedia f={f}>
              <span className="fest-scrim" />
              <span className="fest-month">{n.start.toLocaleDateString(undefined, { month: 'short' })}</span>
              <span className="fest-day">{n.start.getDate()}</span>
              <span className="fest-rel">{relativeDays(n)}{f.confirm ? ' · date varies' : ''}</span>
            </FestivalMedia>
            <div className="card-body">
              <div className="card-eyebrow"><span>{f.town}</span><SourceBadge source={f.source} /></div>
              <h3 className="card-title">{f.name}</h3>
              <p className="card-text">{f.tagline}</p>
              <div className="card-foot"><span>{f.when}</span></div>
            </div>
          </button>
        ))}
      </Gallery>
    </section>
  );
}

function FestivalMedia({ f, children }: { f: Festival; children: React.ReactNode }) {
  const { state, ref } = useFestivalPhotos(f);
  const photo = state ? state.photos[0] ?? null : undefined;
  return (
    <div ref={ref as never} className="card-media fest-date media-stack">
      <RealPhoto photo={photo} alt={state?.isTown ? f.town : f.name} sizes={SIZES.card} />
      {state?.isTown && <span className="fest-townbadge">Photo: {f.town}</span>}
      {children}
    </div>
  );
}

/* ---------------- Discover by theme ---------------- */

type Theme = NonNullable<CityGuide['themes']>[number];
export function themePlaces(theme: Theme, places: Place[]): Place[] {
  const re = new RegExp(theme.match, 'i');
  return places.filter((p) => re.test(`${(p.tags ?? []).join(' ')} ${p.area ?? ''} ${p.name}`));
}

function ThemeCard({ theme, count, onOpen }: { theme: Theme; count: number; onOpen: () => void }) {
  const { photo, ref } = usePhoto({ photo: theme.photo, name: theme.label });
  return (
    <button ref={ref as never} className="theme-card" onClick={onOpen} aria-label={`${theme.label}: ${count} places`}>
      <div className="media-stack theme-media"><RealPhoto photo={photo} alt="" sizes={SIZES.theme} /></div>
      <div className="theme-copy"><h3>{theme.label}</h3><p>{theme.blurb}</p><span className="theme-count">{count} places ›</span></div>
    </button>
  );
}

export function Themes({ city, places, onOpen }: { city: CityGuide; places: Place[]; onOpen: (t: Theme) => void }) {
  if (!city.themes?.length) return null;
  return (
    <section id="themes" className="section">
      <Reveal className="wrap section-head">
        <div><p className="eyebrow">Discover your way</p><h2 className="headline">Sea, mountains, or both before lunch.</h2>
          <p className="subhead">Pick a mood. Everything in {city.name} is closer than you think.</p></div>
      </Reveal>
      <div className="wrap theme-grid">
        {city.themes.map((t) => <ThemeCard key={t.id} theme={t} count={themePlaces(t, places).length} onOpen={() => onOpen(t)} />)}
      </div>
    </section>
  );
}

export function ThemeSheet({ theme, places, tz, now, from, onPlace, onClose }: { theme: Theme; places: Place[]; tz: string; now: Date; from: LatLon; onPlace: (p: Place) => void; onClose: () => void }) {
  const list = themePlaces(theme, places).sort((a, b) => distanceKm(from.lat, from.lon, a.lat, a.lon) - distanceKm(from.lat, from.lon, b.lat, b.lon));
  return (
    <Sheet onClose={onClose} label={theme.label}>
      <div className="sheet-body">
        <p className="eyebrow">Discover your way</p>
        <h2 className="headline" style={{ fontSize: 'clamp(32px,5vw,48px)' }}>{theme.label}</h2>
        <p className="subhead">{theme.blurb}</p>
        <div className="list" style={{ marginTop: 28 }}>
          {list.map((p) => (
            <button key={p.id} className="row" onClick={() => onPlace(p)}>
              <span className="row-time" style={{ fontSize: 15 }}>{formatDistance(distanceKm(from.lat, from.lon, p.lat, p.lon))}</span>
              <span><p className="row-title">{p.name}</p><p className="row-meta">{p.tagline}</p></span>
              <span className="row-aside"><OpenLabel hours={p.openingHours} tz={tz} now={now} /></span>
            </button>
          ))}
        </div>
        {theme.ref && <p className="small" style={{ marginTop: 20 }}><a className="link-more" href={theme.ref.startsWith('http') ? theme.ref : `https://www.visitmolise.eu/en/${theme.ref}`} target="_blank" rel="noreferrer">More on the official Visit Molise portal</a></p>}
      </div>
    </Sheet>
  );
}

/* ---------------- Tips + footer ---------------- */

export function Tips({ city }: { city: CityGuide }) {
  if (!city.tips.length) return null;
  return (
    <section id="tips" className="section alt">
      <Reveal className="wrap"><p className="eyebrow">Know before you go</p><h2 className="headline" style={{ marginBottom: 48 }}>The local playbook.</h2></Reveal>
      <div className="wrap tips">{city.tips.map((t) => <Reveal key={t.title} className="tip"><h3>{t.title}</h3><p>{t.body}</p></Reveal>)}</div>
      {city.officialInfo && (
        <Reveal className="wrap">
          <div className="official">
            <div>
              <p className="eyebrow">Official tourist information</p>
              <h3 className="title" style={{ fontSize: 24 }}>{city.officialInfo.name}</h3>
              <p className="small" style={{ color: 'var(--text-2)', margin: '8px 0 0' }}>{city.officialInfo.note}</p>
              <p className="small" style={{ margin: '12px 0 0' }}>{city.officialInfo.address} · {city.officialInfo.phones.map((p, i) => <span key={p}>{i ? ' · ' : ''}<a href={`tel:${p.replace(/\s/g, '')}`}>{p}</a></span>)}</p>
            </div>
            <a className="btn" href={city.officialInfo.url} target="_blank" rel="noreferrer">Visit the official portal</a>
          </div>
        </Reveal>
      )}
    </section>
  );
}

export function Footer({ city, onCredits }: { city: CityGuide; onCredits?: () => void }) {
  return (
    <footer className="footer">
      <div className="wrap">
        <p className="footer-note">
          {city.curated ? 'Editor’s picks are curated and reviewed by people; review dates appear on every place. ' : 'This city is powered entirely by live open data and hasn’t been reviewed by an editor yet. '}
          Opening hours and listings can change, so check with the venue before a special trip. Times are shown in local time ({city.timezone.replace('_', ' ')}).
        </p>
        <div className="footer-cols">
          <div><h4>Explore</h4><ul><li><a href="#see">See</a></li><li><a href="#eat">Eat</a></li><li><a href="#nightlife">Drink &amp; party</a></li><li><a href="#tonight">Tonight</a></li></ul></div>
          <div><h4>Plan</h4><ul><li><a href="#nearby">Open near me</a></li><li><a href="#plan">Plan my day</a></li><li><a href="#tips">Local tips</a></li><li><a href={googleStaysUrl()} target="_blank" rel="noopener">Book a stay on Google</a></li></ul></div>
          <div><h4>Live data</h4><ul>
            <li>Places © <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">OpenStreetMap contributors</a> (ODbL)</li>
            <li>Weather by <a href="https://open-meteo.com" target="_blank" rel="noreferrer">Open-Meteo</a> (CC BY 4.0)</li>
            <li>Photos: Wikimedia Commons contributors and partners — <button className="linklike" onClick={onCredits}>Photo credits</button></li>
            <li>Events by Ticketmaster Discovery API (when connected)</li>
            <li>Routes: distances and climbing from public <a href="https://www.komoot.com/guide/1819/road-cycling-routes-in-molise" target="_blank" rel="noreferrer">Komoot</a> route pages; ratings and reviews on Google Maps</li>
            <li>Region outlines: <a href="https://github.com/VictorCazanave/svg-maps" target="_blank" rel="noreferrer">svg-maps</a> (CC BY 4.0)</li>
            {city.officialInfo && <li>Background research: <a href={city.officialInfo.url} target="_blank" rel="noreferrer">{new URL(city.officialInfo.url).hostname.replace(/^www\./, '')}</a> ({city.officialInfo.name.split(' — ')[0]}). MoliCycling is an independent guide.</li>}
          </ul></div>
        </div>
        <p>MoliCycling · Ride Molise by road and by trail. Emergency: 112 in the EU.</p>
      </div>
    </footer>
  );
}

/* ---------------- Sheets: city search + settings ---------------- */

export function CitySearch({ onPick, onClose, featured }: { onPick: (g: GeoResult | string) => void; onClose: () => void; featured: { slug: string; name: string }[] }) {
  const [q, setQ] = useState('');
  const [res, setRes] = useState<GeoResult[]>([]);
  const [err, setErr] = useState<string | null>(null);
  useEffect(() => {
    const t = setTimeout(() => { searchCities(q).then((r) => { setRes(r); setErr(null); }, (e) => setErr(e.message)); }, 250);
    return () => clearTimeout(t);
  }, [q]);
  return (
    <Sheet onClose={onClose} label="Choose a city">
      <div className="sheet-body">
        <p className="eyebrow">Where are you headed?</p>
        <input className="search-field" autoFocus placeholder="Search any city or town" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Search cities" />
        <ul className="search-results">
          {q.length < 2 && featured.map((f) => <li key={f.slug}><button onClick={() => onPick(f.slug)}>{f.name} <span className="badge editorial" style={{ marginLeft: 8 }}>Curated guide</span></button></li>)}
          {res.map((r) => <li key={r.id}><button onClick={() => onPick(r)}>{r.name}<span style={{ color: 'var(--text-2)' }}> · {[r.admin1, r.country].filter(Boolean).join(', ')}</span></button></li>)}
          {err && <li className="small" style={{ color: 'var(--text-2)', padding: '12px 0' }}>City search is offline right now ({err}).</li>}
        </ul>
        <p className="caption" style={{ marginTop: 16 }}>Curated guides combine editor’s picks with live data. Every other city is built on the fly from open data.</p>
      </div>
    </Sheet>
  );
}

export function Settings({ onClose }: { onClose: () => void }) {
  const [tm, setTm] = useState(getKeys().ticketmaster ?? '');
  return (
    <Sheet onClose={onClose} label="Live data settings">
      <div className="sheet-body">
        <p className="eyebrow">Live data</p>
        <h2 className="title">Connect live feeds.</h2>
        <p className="small" style={{ color: 'var(--text-2)' }}>Weather, places and opening hours work out of the box using open data. Event listings need a provider key. Keys are stored only in this browser.</p>
        <label className="field"><span className="small"><strong>Ticketmaster Discovery API key</strong> — free at developer.ticketmaster.com</span>
          <input value={tm} onChange={(e) => setTm(e.target.value)} placeholder="Consumer key" autoComplete="off" spellCheck={false} /></label>
        <div className="cta-row" style={{ justifyContent: 'flex-start' }}>
          <button className="btn" onClick={() => { setKeys({ ticketmaster: tm.trim() || undefined }); onClose(); }}>Save</button>
          <button className="btn secondary" onClick={onClose}>Cancel</button>
        </div>
      </div>
    </Sheet>
  );
}
