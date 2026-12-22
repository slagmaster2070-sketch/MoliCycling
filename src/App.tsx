import config from './config.json';
import { useCallback, useEffect, useMemo, useState } from 'react';
import type { CityEvent, CityGuide, Festival, Place, Town, Venue } from './types';
import { CURATED, DEFAULT_GUIDE, liveGuide } from './content/cities';
import { getWeather } from './data/weather';
import { getLivePlaces } from './data/places';
import { wikiNearbySights } from './data/wiki';
import { getEvents } from './data/events';
import { formatDayIn, hoursReady, openState } from './lib/time';
import { distanceKm } from './lib/geo';
import { useLive, useLocation, useNow } from './hooks';
import { CategorySection, Chapters, Festivals, Themes, ThemeSheet, Footer, GlobalNav, Hero, LiveBar, LocalNav, Nearby, NightlifeSection, PlanSection, Settings, Tiles, Tips, Tonight } from './components/Sections';
import { EventSheet, FestivalSheet, PlaceSheet, VenueSheet } from './components/Sheet';
import { Facts, RegionMap, WhenToGo } from './components/Visuals';
import { Cycling, NatureBand, Tradition } from './components/Outdoors';
import { PartnerSection } from './components/Partner';
import { CreditsSheet } from './components/Credits';
import { Spotlight } from './components/Spotlight';
import { Top5 } from './components/Top5';
import { BaseSheet } from './components/Base';
import { Features } from './components/Feature';
import { Reveal } from './components/ui';
import { BookBand } from './components/BookNow';

type Overlay = { t: 'base' } | { t: 'credits' } | { t: 'theme'; theme: NonNullable<CityGuide['themes']>[number] } | { t: 'festival'; f: Festival } | { t: 'place'; p: Place } | { t: 'event'; e: CityEvent } | { t: 'venue'; v: Venue } | { t: 'settings' } | null;

/** A shared link can carry any `tz`; an unknown zone would make Intl throw and blank the page. */
export function safeTimeZone(tz: string | null): string {
  const fallback = Intl.DateTimeFormat().resolvedOptions().timeZone;
  if (!tz || tz.length > 64) return fallback;
  try { new Intl.DateTimeFormat('en', { timeZone: tz }); return tz; } catch { return fallback; }
}

/** Shared-link text is shown on the page: cap length and strip control characters. */
const cleanText = (s: string | null, max: number) => (s ?? '').replace(/[\u0000-\u001f\u007f]/g, '').trim().slice(0, max);

export function cityFromUrl(search: string = location.search): CityGuide {
  const q = new URLSearchParams(search);
  const lat = Number(q.get('lat')), lon = Number(q.get('lon'));
  const name = cleanText(q.get('name'), 80);
  const validCoords = !!q.get('lat') && !!q.get('lon') && Number.isFinite(lat) && Number.isFinite(lon) && Math.abs(lat) <= 90 && Math.abs(lon) <= 180;
  if (name && validCoords) {
    return liveGuide(name, cleanText(q.get('country'), 60), lat, lon, safeTimeZone(q.get('tz')));
  }
  const slug = q.get('city') ?? DEFAULT_GUIDE;
  return (Object.prototype.hasOwnProperty.call(CURATED, slug) ? CURATED[slug] : undefined) ?? CURATED[DEFAULT_GUIDE];
}

const norm = (s: string) => s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]/g, '');

/** MoliCycling is a single guide: Molise, by bike. */
export default function App() {
  const [city, setCity] = useState<CityGuide>(cityFromUrl);
  const [overlay, setOverlay] = useState<Overlay>(null);
  const [keysVer, setKeysVer] = useState(0);
  const [, setHoursLoaded] = useState(false);
  useEffect(() => { hoursReady.then(() => setHoursLoaded(true), () => {}); }, []);
  const now = useNow(30_000);
  const loc = useLocation();
  const close = useCallback(() => setOverlay(null), []);
  const region = city.kind === 'region';
  const mode = region ? 'drive' as const : 'walk' as const;
  // Regions: the visitor picks a base town; everything near-me and the day plan centre on it.
  const [baseName, setBaseName] = useState<string | undefined>();
  const base: Town | undefined = city.towns?.find((t) => t.name === (baseName ?? config.defaultBase)) ?? city.towns?.[0];
  useEffect(() => { setBaseName(undefined); }, [city.slug]);

  useEffect(() => { const f = () => setKeysVer((v) => v + 1); window.addEventListener('cw:keys', f); return () => window.removeEventListener('cw:keys', f); }, []);
  useEffect(() => { const f = () => setCity(cityFromUrl()); window.addEventListener('popstate', f); return () => window.removeEventListener('popstate', f); }, []);
  useEffect(() => { if (location.hash === '#credits') setOverlay({ t: 'credits' }); }, []);
  useEffect(() => { document.title = `${config.siteName} — ${city.name} by bike, road and MTB`; }, [city.name]);

  // GPS is only used when the visitor is actually in (or near) this city.
  const gps = loc.pos && distanceKm(loc.pos.lat, loc.pos.lon, city.lat, city.lon) < (region ? 90 : 25) ? loc.pos : null;
  const centre = base ?? { lat: city.lat, lon: city.lon };
  const origin = gps ?? centre;
  const gpsErr = loc.pos && !gps ? `You seem to be outside ${city.name}, so distances are from the city centre.` : loc.err;

  const weather = useLive((f) => getWeather(city.lat, city.lon, f), [city.lat, city.lon], 10 * 60_000);
  const osm = useLive(() => getLivePlaces(origin.lat, origin.lon, region ? 6000 : 2000), [origin.lat.toFixed(3), origin.lon.toFixed(3), region]);
  const sights = useLive(() => (city.curated ? Promise.resolve([] as Place[]) : wikiNearbySights(city.lat, city.lon)), [city.slug]);
  const events = useLive((f) => getEvents(city.lat, city.lon, 3, f, city.eventsRadiusKm), [city.lat, city.lon, keysVer, city.eventsRadiusKm], 5 * 60_000);

  const all = useMemo(() => {
    const curatedNames = new Set(city.places.map((p) => norm(p.name)));
    const live = (osm.data ?? []).filter((p) => !curatedNames.has(norm(p.name)));
    return [...city.places, ...(sights.data ?? []), ...live];
  }, [city.places, osm.data, sights.data]);

  // Galleries: editor's picks first; live-only cities use the best-maintained OSM entries.
  const by = (cats: Place['category'][], n = 12) => {
    const ed = city.places.filter((p) => cats.includes(p.category));
    if (ed.length >= 4) return ed;
    return [...ed, ...(sights.data ?? []).filter((p) => cats.includes(p.category)), ...(osm.data ?? []).filter((p) => cats.includes(p.category) && Number(p.tags?.[0]) >= 4)].slice(0, n);
  };

  const venues: Venue[] = useMemo(() => [...city.venues, ...(osm.data ?? []).filter((p) => !city.venues.some((v) => norm(v.name) === norm(p.name))).filter((p) => p.website && /^(Cinema|Theatre|Arts centre)/.test(p.tagline)).slice(0, 8).map((p) => ({
      id: p.id, name: p.name, kind: (p.tagline.startsWith('Cinema') ? 'cinema' : 'theatre') as Venue['kind'], area: p.area ?? '', lat: p.lat, lon: p.lon,
      programmeUrl: p.website!, tagline: p.tagline, source: p.source,
    }))], [city.venues, osm.data]);

  const openCount = all.filter((p) => openState(p.openingHours, city.timezone, now).open).length;
  const todayLabel = formatDayIn(city.timezone, now.toISOString());
  const tonightCount = events.data?.configured ? events.data.events.filter((e) => formatDayIn(city.timezone, e.start) === todayLabel).length : undefined;

  const openPlace = (p: Place) => setOverlay({ t: 'place', p });

  return (
    <>
      <GlobalNav city={city} onSearch={() => {}} onSettings={() => setOverlay({ t: 'settings' })} />
      <LocalNav city={city} onSearch={() => {}} baseName={city.towns ? (gps ? 'Near me' : base?.name) : undefined} onBase={city.towns ? () => setOverlay({ t: 'base' }) : undefined} />
      <main>
        <Hero city={city} />
        <LiveBar city={city} now={now} weather={weather} openCount={openCount} tonightCount={tonightCount} />
        <Cycling city={city} base={base} places={city.places} onPlace={openPlace} />
        <Chapters festivals={!!city.festivals?.length} />
        <Festivals city={city} now={now} onOpen={(f) => setOverlay({ t: 'festival', f })} />
        <Tradition city={city} places={city.places} onPlace={openPlace} onFestival={(f) => setOverlay({ t: 'festival', f })} />
        <Reveal className="wrap center" as="section">
          <p className="body-l" style={{ maxWidth: 720, margin: '40px auto 72px', fontSize: 'clamp(21px,2.4vw,28px)', lineHeight: 1.25, fontWeight: 600 }}>{city.intro}</p>
        </Reveal>
        <NatureBand city={city} places={city.places} tz={city.timezone} now={now} from={origin} onOpen={openPlace} />
        <PartnerSection city={city} now={now} />
        <Tiles city={city} places={city.places.length ? city.places : all} />
        <Facts city={city} />
        <Themes city={city} places={city.places} onOpen={(theme) => setOverlay({ t: 'theme', theme })} />
        <CategorySection id="see" eyebrow="See" title="Get to know the icons." sub={city.curated ? (city.copy?.seeSub ?? 'The essentials, chosen and reviewed by our editors.') : 'Landmarks near the centre.'}
          places={by(['see', 'culture'])} tz={city.timezone} now={now} from={origin} onOpen={openPlace} loading={sights.loading || osm.loading} />
        <CategorySection id="eat" alt eyebrow="Eat" title={city.copy?.eatTitle ?? 'Where to eat.'} sub={city.copy?.eatSub ?? 'From century-old pastry shops to seafood institutions.'} places={by(['eat'])}
          tz={city.timezone} now={now} from={origin} onOpen={openPlace} loading={osm.loading} />
        <Top5 city={city} onOpen={openPlace} />
        <Spotlight city={city} onOpen={openPlace} />
        <Features city={city} />
        <NightlifeSection title={city.copy?.nightTitle} sub={city.copy?.nightSub} places={[...by(['drink']), ...by(['party'])]} tz={city.timezone} now={now} from={origin} onOpen={openPlace} />
        <Tonight city={city} feed={events} venues={venues} from={origin} mode={mode} onEvent={(e) => setOverlay({ t: 'event', e })} onVenue={(v) => setOverlay({ t: 'venue', v })} onSettings={() => setOverlay({ t: 'settings' })} />
        {city.map && city.towns && <RegionMap city={city} places={city.places} festivals={city.festivals ?? []} towns={city.towns} base={base}
          onPlace={openPlace} onFestival={(f) => setOverlay({ t: 'festival', f })} onBase={(t) => setBaseName(t.name)} />}
        <WhenToGo city={city} now={now} />
        <Nearby places={all} live={osm} tz={city.timezone} now={now} origin={origin} usingGps={!!gps} locErr={gpsErr} onLocate={loc.request} onOpen={openPlace}
          baseName={base?.name} towns={city.towns} onBase={(t) => setBaseName(t.name)} />
        <PlanSection city={city} places={all.filter((p) => p.source.kind !== 'osm' || Number(p.tags?.[0]) >= 4)} weather={weather.data} onOpen={openPlace}
          base={base} onBase={(t) => setBaseName(t.name)} />
        {city.curated && <BookBand name={city.name} />}
        <Tips city={city} />
      </main>
      <Footer city={city} onCredits={() => setOverlay({ t: 'credits' })} />

      {overlay?.t === 'place' && <PlaceSheet place={overlay.p} tz={city.timezone} now={now} from={origin} mode={mode} fromLabel={region ? (gps ? 'you' : base?.name) : undefined} onClose={close} />}
      {overlay?.t === 'base' && city.towns && <BaseSheet towns={city.towns} current={base?.name} onPick={(t) => setBaseName(t.name)} onClose={close} />}
      {overlay?.t === 'credits' && <CreditsSheet city={city} onClose={close} />}
      {overlay?.t === 'theme' && <ThemeSheet theme={overlay.theme} places={city.places} tz={city.timezone} now={now} from={origin} onPlace={openPlace} onClose={close} />}
      {overlay?.t === 'festival' && <FestivalSheet f={overlay.f} tz={city.timezone} from={origin} mode={mode} onClose={close} />}
      {overlay?.t === 'event' && <EventSheet ev={overlay.e} tz={city.timezone} onClose={close} />}
      {overlay?.t === 'venue' && <VenueSheet venue={overlay.v} from={origin} mode={mode} onClose={close} />}
      {overlay?.t === 'settings' && <Settings onClose={close} />}
    </>
  );
}
