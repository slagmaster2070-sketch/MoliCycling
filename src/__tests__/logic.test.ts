import { beforeAll, describe, expect, it } from 'vitest';
import { openState, wallClock, isOpenAtWall, hoursReady } from '../lib/time';

beforeAll(() => hoursReady);
import { categorise, richness, toPlaces, buildQuery } from '../data/places';
import { mapTicketmaster, tmKind } from '../data/events';
import { buildPlan } from '../lib/plan';
import { resizeCommons } from '../data/wiki';
import { describe as wx } from '../data/weather';

describe('time', () => {
  it('converts to city wall clock independent of device tz', () => {
    const at = new Date('2026-07-01T12:00:00Z');
    expect(wallClock('Europe/Lisbon', at).getHours()).toBe(13); // WEST = UTC+1
    expect(wallClock('Asia/Tokyo', at).getHours()).toBe(21);
  });
  it('evaluates opening hours in the city timezone', () => {
    // Tuesday 2026-11-17 10:00 Lisbon (UTC+0 in winter)
    const tue10 = new Date('2026-11-17T10:00:00Z');
    expect(openState('Tu-Su 09:30-17:30; Mo off', 'Europe/Lisbon', tue10).open).toBe(true);
    const mon10 = new Date('2026-11-16T10:00:00Z');
    const s = openState('Tu-Su 09:30-17:30; Mo off', 'Europe/Lisbon', mon10);
    expect(s.open).toBe(false);
    expect(s.label).toMatch(/opens Tue/);
  });
  it('labels closing soon', () => {
    expect(openState('Mo-Su 09:00-18:00', 'Europe/Lisbon', new Date('2026-11-17T17:30:00Z')).label).toBe('Closes soon · 18:00');
  });
  it('handles bad / missing hours gracefully', () => {
    expect(openState(undefined, 'Europe/Lisbon').known).toBe(false);
    expect(openState('this is not hours', 'Europe/Lisbon').known).toBe(false);
    expect(isOpenAtWall('garbage', new Date())).toBeUndefined();
  });
  it('all curated hours parse', () => {
    for (const p of molise.places.filter((p) => p.openingHours)) expect(openState(p.openingHours, 'Europe/Rome').known, p.name).toBe(true);
  });
});

describe('osm places', () => {
  it('categorises amenities', () => {
    expect(categorise({ amenity: 'restaurant' })).toBe('eat');
    expect(categorise({ amenity: 'nightclub' })).toBe('party');
    expect(categorise({ tourism: 'viewpoint' })).toBe('see');
    expect(categorise({ amenity: 'cinema' })).toBe('culture');
    expect(categorise({ shop: 'bakery' })).toBeNull();
  });
  it('ranks richer records first and dedupes', () => {
    const els: { type: string; id: number; lat?: number; lon?: number; center?: { lat: number; lon: number }; tags: Record<string, string> }[] = [
      { type: 'node', id: 1, lat: 1, lon: 1, tags: { amenity: 'bar', name: 'Thin' } },
      { type: 'way', id: 2, center: { lat: 1, lon: 1 }, tags: { amenity: 'bar', name: 'Rich', opening_hours: 'Mo-Su 18:00-02:00', website: 'x', wikidata: 'Q1' } },
      { type: 'node', id: 3, lat: 1, lon: 1, tags: { amenity: 'bar', name: 'rich' } },
      { type: 'node', id: 4, lat: 1, lon: 1, tags: { amenity: 'bar' } },
    ];
    const out = toPlaces(els, 0);
    expect(out.map((p) => p.name)).toEqual(['Rich', 'Thin']);
    expect(richness(els[1].tags)).toBeGreaterThan(richness(els[0].tags));
  });
  it('builds a bounded query', () => { expect(buildQuery(38.7, -9.1, 1500)).toContain('around:1500,38.7,-9.1'); });
});

describe('events', () => {
  it('maps ticketmaster classifications', () => {
    expect(tmKind('Music')).toBe('music');
    expect(tmKind('Arts & Theatre', 'Comedy')).toBe('comedy');
    expect(tmKind('Film')).toBe('cinema');
    expect(tmKind(undefined)).toBe('other');
  });
  it('maps an event payload', () => {
    const [e] = mapTicketmaster([{ id: 'a', name: 'Show', url: 'https://www.ticketmaster.it/event/a', dates: { start: { localDate: '2026-11-14', localTime: '21:00:00' } },
      classifications: [{ segment: { name: 'Music' } }], images: [{ url: 'https://s1.ticketm.net/small.jpg', width: 100, ratio: '16_9' }, { url: 'https://s1.ticketm.net/big.jpg', width: 1000, ratio: '16_9' }],
      priceRanges: [{ min: 25, currency: 'EUR' }], _embedded: { venues: [{ name: 'Coliseu', location: { latitude: '38.7', longitude: '-9.1' } }] } }], 0);
    expect(e).toMatchObject({ title: 'Show', kind: 'music', venue: 'Coliseu', image: 'https://s1.ticketm.net/big.jpg', venueLat: 38.7, start: '2026-11-14T21:00:00' });
    expect(e.priceFrom).toMatch(/25/);
  });
});

describe('plan', () => {
  const isernia = { lat: 41.5960, lon: 14.2330 };
  const base = { today: new Date(2026, 10, 17, 8), seed: 1, start: isernia, mode: 'drive' as const, maxKmFromStart: 60 };
  it('fills every slot without repeats', () => {
    const plan = buildPlan(molise.places, { ...base, wet: false });
    const ids = plan.flatMap((c) => c.stops.map((s) => s.place.id));
    expect(plan.some((c) => c.stops.length > 0)).toBe(true);
    expect(new Set(ids).size).toBe(ids.length);
  });
  it('prefers indoor sights when wet', () => {
    const plan = buildPlan(molise.places, { ...base, wet: true });
    const daySights = plan.slice(0, 2).flatMap((c) => c.stops).map((s) => s.place).filter((p) => p.category === 'see' || p.category === 'culture');
    expect(daySights.filter((p) => p.indoor).length).toBeGreaterThanOrEqual(Math.ceil(daySights.length / 2));
  });
});

describe('misc', () => {
  it('resizes commons thumbs', () => { expect(resizeCommons('https://u/a/320px-X.jpg', 800)).toBe('https://u/a/800px-X.jpg'); });
  it('describes weather codes', () => { expect(wx(61).label).toBe('Rain'); expect(wx(0, false).icon).toBe('🌙'); });
});

import { easter, nextOccurrence } from '../lib/festivals';
import { molise } from '../content/molise';
import { travelLabel } from '../lib/geo';

describe('festivals', () => {
  it('computes Gregorian Easter', () => {
    expect(easter(2026)).toEqual({ month: 4, day: 5 });
    expect(easter(2027)).toEqual({ month: 3, day: 28 });
    expect(easter(2025)).toEqual({ month: 4, day: 20 });
  });
  it('finds the next fixed-date festival, rolling into next year', () => {
    const nd = molise.festivals!.find((f) => f.id === 'ndocciata')!;
    expect(nextOccurrence(nd, new Date(2026, 10, 14)).start).toEqual(new Date(2026, 11, 24));
    expect(nextOccurrence(nd, new Date(2026, 11, 25)).start).toEqual(new Date(2027, 11, 24));
  });
  it('handles Easter-relative dates and multi-day runs', () => {
    const misteri = molise.festivals!.find((f) => f.id === 'misteri')!;
    expect(nextOccurrence(misteri, new Date(2026, 10, 14)).start).toEqual(new Date(2027, 4, 30)); // Corpus Domini Sunday 2027
    const pardo = molise.festivals!.find((f) => f.id === 'san-pardo')!;
    expect(nextOccurrence(pardo, new Date(2027, 4, 26)).ongoing).toBe(true);
  });
});

describe('region mode', () => {
  it('labels drives sensibly', () => {
    expect(travelLabel(0.5, 'drive')).toMatch(/walk/);
    expect(travelLabel(30, 'drive')).toBe('~49 min drive');
    expect(travelLabel(80, 'drive')).toMatch(/^~2 h/);
  });
  it('builds a day trip that stays near the base town', () => {
    const termoli = molise.towns!.find((t) => t.name === 'Termoli')!;
    const plan = buildPlan(molise.places, { wet: false, today: new Date(2026, 10, 17, 8), seed: 3, start: termoli, mode: 'drive', maxKmFromStart: 45 });
    const stops = plan.flatMap((c) => c.stops);
    expect(stops.length).toBeGreaterThan(3);
    for (const s of stops) expect(Math.hypot(s.place.lat - termoli.lat, s.place.lon - termoli.lon)).toBeLessThan(0.6);
    expect(stops.map((s) => s.place.id)).not.toContain('tremiti'); // full-day trip shouldn't eat a mixed day
  });
  it('every Molise entry is flagged as a draft or as a team recommendation', () => {
    for (const p of molise.places) expect(p.source.kind === 'editorial' && p.source.note).toMatch(/Draft|Recommended by the MoliCycling team/);
  });
});

describe('seasonality', () => {
  it('skips summer-only nightlife in November but uses it in July', () => {
    const termoli = molise.towns!.find((t) => t.name === 'Termoli')!;
    const ids = (d: Date) => buildPlan(molise.places, { wet: false, today: d, seed: 3, start: termoli, mode: 'drive', maxKmFromStart: 45 }).flatMap((c) => c.stops.map((s) => s.place.id));
    expect(ids(new Date(2026, 10, 17, 8))).not.toContain('termoli-summer');
    expect(ids(new Date(2027, 6, 15, 8))).toContain('termoli-summer');
  });
});

describe('Alto Volturno', () => {
  it('Cerro al Volturno and Acquaviva are reachable in an Isernia day plan', () => {
    const isernia = molise.towns!.find((t) => t.name === 'Isernia')!;
    const seen = new Set<string>();
    for (let seed = 1; seed <= 30; seed++) {
      buildPlan(molise.places, { wet: false, today: new Date(2026, 10, 17, 8), seed, start: isernia, mode: 'drive', maxKmFromStart: 45 })
        .forEach((c) => c.stops.forEach((s) => seen.add(s.place.id)));
    }
    expect(seen.has('cerro-castle')).toBe(true);
    expect(seen.has('acquaviva')).toBe(true);
  });
});

import { project, MOLISE_VIEW } from '../content/molise-geo';
import { isGoodPhoto, fileFromUrl, toResult, stripHtml } from '../data/photos';
import { parseWikiRef } from '../data/wiki';

describe('visuals', () => {
  it('projects every Molise place, town and festival inside the map frame', () => {
    const pts = [...molise.places, ...molise.towns!, ...molise.festivals!];
    for (const p of pts) {
      const [x, y] = project(p.lat, p.lon);
      expect(x, (p as { name: string }).name).toBeGreaterThan(MOLISE_VIEW.x);
      expect(x).toBeLessThan(MOLISE_VIEW.x + MOLISE_VIEW.w);
      expect(y).toBeGreaterThan(MOLISE_VIEW.y);
      expect(y).toBeLessThan(MOLISE_VIEW.y + MOLISE_VIEW.h);
    }
  });
  it('projection matches known geography (Termoli NE of Isernia)', () => {
    const [tx, ty] = project(42.001, 14.996), [ix, iy] = project(41.596, 14.233);
    expect(tx).toBeGreaterThan(ix); expect(ty).toBeLessThan(iy);
  });
  it('accepts real photos and rejects maps, logos and portrait crops', () => {
    const page = (title: string, mime: string, width: number, height: number) => ({ title, imageinfo: [{ url: 'u', width, height, mime, descriptionurl: 'd' }] });
    expect(isGoodPhoto(page('File:Termoli castello.jpg', 'image/jpeg', 2000, 1300))).toBe(true);
    expect(isGoodPhoto(page('File:Molise mappa.jpg', 'image/jpeg', 2000, 1300))).toBe(false);
    expect(isGoodPhoto(page('File:Stemma Agnone.png', 'image/png', 2000, 1300))).toBe(false);
    expect(isGoodPhoto(page('File:Tower.jpg', 'image/jpeg', 1000, 1600))).toBe(false);
    expect(isGoodPhoto(page('File:Tiny.jpg', 'image/jpeg', 400, 300))).toBe(false);
  });
  it('extracts Commons file names and credits', () => {
    expect(fileFromUrl('https://upload.wikimedia.org/wikipedia/commons/thumb/a/ab/Saepinum_%282%29.jpg/1600px-Saepinum_%282%29.jpg')).toBe('File:Saepinum_(2).jpg');
    expect(stripHtml('<a href="x">Mario Rossi</a>')).toBe('Mario Rossi');
    const r = toResult({ title: 'File:X.jpg', imageinfo: [{ url: 'o', thumburl: 'https://x/1280px-X.jpg', width: 2000, height: 1300, mime: 'image/jpeg', descriptionurl: 'https://commons/File:X.jpg',
      extmetadata: { Artist: { value: '<span>Ann</span>' }, LicenseShortName: { value: 'CC BY-SA 4.0' } } }] });
    expect(r).toMatchObject({ credit: 'Ann', license: 'CC BY-SA 4.0', thumb: 'https://x/960px-X.jpg' });
  });
  it('every Molise entry can resolve a real photo (wiki article or photo search)', () => {
    for (const p of molise.places) expect(p.wiki || p.photo || p.images?.length, p.id).toBeTruthy();
    for (const f of molise.festivals!) expect(f.wiki || f.photo || f.photos?.queries.length, f.id).toBeTruthy();
  });
  it('parses wiki language prefixes', () => {
    expect(parseWikiRef("it:Castello d'Evoli")).toEqual(['it', "Castello d'Evoli"]);
    expect(parseWikiRef('Termoli')).toEqual(['en', 'Termoli']);
  });
  it('all Molise ids are unique', () => {
    const ids = [...molise.places.map((p) => p.id), ...molise.festivals!.map((f) => f.id)];
    expect(new Set(ids).size).toBe(ids.length);
  });
});

describe('wikimedia thumbnails', () => {
  it('only requests standard thumbnail widths', async () => {
    const { THUMB_STEPS } = await import('../data/photos');
    const r = toResult({ title: 'File:X.jpg', imageinfo: [{ url: 'https://upload.wikimedia.org/o/X.jpg', thumburl: 'https://upload.wikimedia.org/t/1280px-X.jpg', width: 3000, height: 2000, mime: 'image/jpeg', descriptionurl: 'd' }] });
    for (const u of [r.src, r.thumb]) {
      const w = Number(/\/(\d+)px-/.exec(u)![1]);
      expect(THUMB_STEPS).toContain(w);
    }
    expect(r.original).toBe('https://upload.wikimedia.org/o/X.jpg');
  });
});

import { themePlaces } from '../components/Sections';
describe('themes & official portal material', () => {
  it('every theme has at least three places', () => {
    for (const t of molise.themes!) expect(themePlaces(t, molise.places).length, t.id).toBeGreaterThanOrEqual(3);
  });
  it('official references point at the regional portal', () => {
    for (const p of molise.places.filter((x) => x.ref)) expect(p.ref!.url).toMatch(/^https:\/\/www\.visitmolise\.eu\/en\//);
  });
  it('hero reads "Molise Cycling Paradise"', () => {
    expect(`${molise.hero.headline} ${molise.hero.accent}`).toBe('Molise Cycling Paradise');
  });
});

describe('Isernia restaurants', () => {
  it('lists Osteria Paradiso and Ausa in Isernia with their links and no auto-photo', () => {
    for (const id of ['osteria-paradiso', 'ausa']) {
      const p = molise.places.find((x) => x.id === id)!;
      expect(p.category).toBe('eat');
      expect(p.area).toBe('Isernia');
      expect(p.photo).toBe('none');
      expect(p.links!.length).toBeGreaterThan(0);
      const isernia = molise.towns!.find((t) => t.name === 'Isernia')!;
      expect(Math.hypot(p.lat - isernia.lat, p.lon - isernia.lon)).toBeLessThan(0.02);
    }
  });
});

import { pickBest, renditions, SHARP_W } from '../data/photos';
describe('image quality', () => {
  const pg = (title: string, width: number, height: number, index: number, mime = 'image/jpeg') =>
    ({ title, index, imageinfo: [{ url: `https://u/o/${title}`, thumburl: `https://u/t/1920px-${title}`, width, height, mime, descriptionurl: 'd' }] });
  it('prefers a sharp landscape photo over a small top-ranked one', () => {
    const best = pickBest([pg('small.jpg', 1100, 800, 1), pg('sharp.jpg', 4000, 2667, 2), pg('portrait.jpg', 3000, 4000, 0)]);
    expect(best!.title).toBe('sharp.jpg');
  });
  it('rejects maps even when huge, and falls back to ≥1000px when nothing sharp exists', () => {
    expect(pickBest([pg('Molise map.jpg', 5000, 3000, 1)])).toBeNull();
    expect(pickBest([pg('Termoli bitmap scan.jpg', 3000, 2000, 1)])!.title).toBe('Termoli bitmap scan.jpg');
    expect(pickBest([pg('ok.jpg', 1200, 800, 1), pg('tiny.jpg', 700, 500, 0)])!.title).toBe('ok.jpg');
    expect(SHARP_W).toBeGreaterThanOrEqual(1600);
  });
  it('builds srcset from standard widths only, never upscaling past the original', () => {
    const r = renditions('https://u/t/1920px-X.jpg', 'https://u/o/X.jpg', 1500);
    expect(r.srcset).toBe('https://u/t/960px-X.jpg 960w, https://u/t/1280px-X.jpg 1280w, https://u/o/X.jpg 1500w');
    expect(r.src).toBe('https://u/t/1280px-X.jpg');
    const big = renditions('https://u/t/1920px-Y.jpg', 'https://u/o/Y.jpg', 6000);
    expect(big.srcset).not.toContain('https://u/o/Y.jpg'); // multi-MB originals stay out
    expect(big.src).toBe('https://u/t/1920px-Y.jpg');
  });
});

describe('layout order', () => {
  it('festivals calendar renders right after the chapter nav, before sights', async () => {
    const src = (await import('../App.tsx?raw')).default as string;
    expect(src.indexOf('<Festivals ')).toBeGreaterThan(src.indexOf('<Chapters '));
    expect(src.indexOf('<Festivals ')).toBeLessThan(src.indexOf('<Tiles '));
    expect(src.indexOf('<Festivals ')).toBeLessThan(src.indexOf('id="see"'));
  });
});

import { googleBikeUrl } from '../lib/cycling';
import config from '../config.json';
import { initialDiscipline, routesFor } from '../components/Outdoors';
describe('Ride Molise: road & MTB trails', () => {
  const c = molise.cycling!;
  const ids = new Set(molise.places.map((p) => p.id));
  it('offers at least 8 road rides and 8 MTB trails', () => {
    expect(routesFor(c.routes, 'road').length).toBeGreaterThanOrEqual(8);
    expect(routesFor(c.routes, 'mtb').length).toBeGreaterThanOrEqual(8);
    const isernia = molise.towns!.find((x) => x.name === config.defaultBase)!;
    for (const d of ['road', 'mtb'] as const) expect(routesFor(c.routes, d, isernia)[0].start).toBe('Isernia');
  });
  it('every trail has published figures, a Komoot link, unique id and stops that exist in the guide', () => {
    const seen = new Set<string>();
    for (const r of c.routes) {
      expect(seen.has(r.id), r.id).toBe(false); seen.add(r.id);
      expect(r.discipline === 'road' || r.discipline === 'mtb', r.id).toBe(true);
      expect(r.km, r.id).toBeGreaterThan(5); expect(r.climbM, r.id).toBeGreaterThan(0);
      expect(r.duration, r.id).toMatch(/^\d+:\d\d$/);
      expect(r.komoot, r.id).toMatch(/^https:\/\/www\.komoot\.com\/smarttour\//);
      if (r.strava) expect(r.strava, r.id).toMatch(/^https:\/\/www\.strava\.com\//);
      expect(r.waypoints.length, r.id).toBeGreaterThanOrEqual(2);
      for (const s of r.stops) expect(ids.has(s), `${r.id} → ${s}`).toBe(true);
      if (r.shape === 'loop') expect(r.waypoints[r.waypoints.length - 1].name, r.id).toBe(r.waypoints[0].name);
    }
  });
  it('every trail starts inside Molise', () => {
    for (const r of c.routes) { const w = r.waypoints[0]; expect(w.lat > 41.35 && w.lat < 42.1 && w.lon > 13.9 && w.lon < 15.2, r.id).toBe(true); }
  });
  it('discipline comes from ?ride=, defaulting to road', () => {
    expect(initialDiscipline('?ride=mtb')).toBe('mtb');
    expect(initialDiscipline('?ride=road')).toBe('road');
    localStorage.removeItem('mc:discipline');
    expect(initialDiscipline('?ride=bmx')).toBe('road');
  });
  it('road routes still open Google Maps in cycling mode', () => {
    const u = new URL(googleBikeUrl(c.routes.find((r) => r.id === 'road-campitello')!));
    expect(u.searchParams.get('travelmode')).toBe('bicycling');
    expect(u.searchParams.get('waypoints')).toContain('Campitello Matese');
  });
  it('the hero has the cycling angle', () => {
    expect(molise.hero.accent).toBe('Cycling Paradise');
    expect(molise.nature!.stats.length).toBe(4);
  });
});

describe('zampogna & event photos', () => {
  const z = molise.festivals!.find((f) => f.id === 'zampogna')!;
  it('Scapoli festival falls on the last weekend of July (matches 2024 and 2025 editions)', () => {
    expect(nextOccurrence(z, new Date(2024, 0, 1)).start).toEqual(new Date(2024, 6, 26)); // 26–28 Jul 2024
    expect(nextOccurrence(z, new Date(2025, 0, 1)).start).toEqual(new Date(2025, 6, 25)); // 25–27 Jul 2025
    expect(nextOccurrence(z, new Date(2025, 6, 27)).ongoing).toBe(true);
  });
  it('every festival has event-photo searches with a relevance filter', () => {
    for (const f of molise.festivals!) { expect(f.photos?.queries.length, f.id).toBeGreaterThan(0); expect(f.photos!.must.length).toBeGreaterThan(2); }
  });
  it('the Stag Man filter accepts cervo/cierv titles and rejects generic village shots', () => {
    const re = new RegExp(molise.festivals!.find((f) => f.id === 'cervo')!.photos!.must, 'i');
    expect(re.test("File:Il Cervo di Castelnuovo al Volturno 2019.jpg")).toBe(true);
    expect(re.test("File:Gl'Cierv 2.jpg")).toBe(true);
    expect(re.test('File:Castelnuovo al Volturno panorama.jpg')).toBe(false);
  });
  it('zampogna feature links the Castelnuovo pipers, Scapoli and both festivals', () => {
    const t = molise.tradition!;
    const ids = new Set(molise.places.map((p) => p.id));
    for (const id of t.placeIds) expect(ids.has(id), id).toBe(true);
    for (const id of t.festivalIds) expect(molise.festivals!.some((f) => f.id === id), id).toBe(true);
  });
});

describe('Acquaviva & no Wikipedia links', () => {
  it('Acquaviva has La Focata (21 Jan) and the Sagra della Scorpella (~20 Aug)', () => {
    const f = molise.festivals!.find((x) => x.id === 'focata')!;
    const s = molise.festivals!.find((x) => x.id === 'scorpella')!;
    expect(nextOccurrence(f, new Date(2026, 10, 14)).start).toEqual(new Date(2027, 0, 21));
    expect(nextOccurrence(s, new Date(2026, 10, 14)).start).toEqual(new Date(2027, 7, 20));
    expect(s.confirm).toBe(true);
  });
  it('no content or UI file links to wikipedia.org', async () => {
    const files = import.meta.glob(['../components/*.tsx', '../App.tsx', '../content/*.ts'], { query: '?raw', import: 'default', eager: true }) as Record<string, string>;
    for (const [name, src] of Object.entries(files)) expect(src, name).not.toMatch(/href=[^>]*wikipedia\.org|url: 'https?:\/\/[a-z.]*wikipedia\.org/);
  });
  it('photo credits never link to a Wikipedia article', async () => {
    const { safeCreditUrl } = await import('../components/RealPhoto');
    expect(safeCreditUrl('https://en.wikipedia.org/wiki/Termoli')).toBe(false);
    expect(safeCreditUrl('https://commons.wikimedia.org/wiki/File:X.jpg')).toBe(true);
    expect(safeCreditUrl('')).toBe(false);
  });
});

import { liveOffers } from '../components/Partner';
describe('Pentriatur partner', () => {
  const p = molise.partner!;
  it('uses only the Promo 2 offers', () => {
    expect(p.offers.map((o) => o.id).sort()).toEqual(['bathala', 'morocco', 'samana', 'zanzibar']);
    expect(p.offers.find((o) => o.id === 'morocco')!.priceFrom).toBe(1690); // confirmed on pentriatur.com 14 Nov 2026
    expect(p.offers.find((o) => o.id === 'bathala')!.priceFrom).toBeNull(); // live price only
  });
  it('hides offers whose departure date has passed', () => {
    expect(liveOffers(p.offers, new Date(2026, 10, 14)).map((o) => o.id)).toEqual(['bathala', 'morocco']);
    expect(liveOffers(p.offers, new Date(2026, 9, 1)).length).toBe(4);
    expect(liveOffers(p.offers, new Date(2027, 1, 8)).length).toBe(0);
  });
});

describe('Colli a Volturno & Ristorante Volturno', () => {
  it('adds the town and the spotlighted restaurant', () => {
    const colli = molise.places.find((p) => p.id === 'colli-a-volturno')!;
    const r = molise.places.find((p) => p.id === 'ristorante-volturno')!;
    expect(colli.category).toBe('see');
    expect(r.category).toBe('eat');
    expect(r.address).toMatch(/Via Fonticelle 16.*Colli a Volturno/);
    expect(r.links!.some((l) => l.url === 'tel:+390865955215')).toBe(true);
    expect(molise.spotlight!.placeId).toBe('ristorante-volturno');
    expect(molise.cycling!.routes.find((x) => x.id === 'road-venafro-lake')!.stops).toContain('ristorante-volturno');
  });
});

describe('La Molisana feature', () => {
  it('has the story, timeline and a link to lamolisana.it', () => {
    const f = molise.features!.find((x) => x.id === 'la-molisana')!;
    expect(f.link.url).toBe('https://www.lamolisana.it/en/');
    expect(f.timeline.map((t) => t.year)).toEqual(expect.arrayContaining(['1912', '2011', '2022']));
  });
});

import { isRelevant, keyTerms } from '../data/photos';
describe('photo relevance', () => {
  it('rejects off-subject search hits', () => {
    expect(isRelevant("File:Italy; handbook for travellers (1900) (14784558052).jpg", 'Sorgenti del Volturno')).toBe(false);
    expect(isRelevant('File:SS 372 nella Valle Telesina dal Pizzo Alto.jpg', 'Valle del Volturno')).toBe(false);
    expect(isRelevant('File:Sorgenti del Volturno 2.jpg', 'Sorgenti del Volturno')).toBe(true);
    expect(isRelevant('File:Brodetto_di_pesce.jpg', 'Brodetto di pesce')).toBe(true);
    expect(keyTerms('Valle del Volturno')).toEqual(['volturno']);
  });
  it('the Di Majo feature and Tintilia use the official bottle', () => {
    const t = molise.places.find((p) => p.id === 'tintilia')!;
    expect(t.images![0].src).toBe('/photos/wine/tintilia.png');
    expect(molise.features!.find((f) => f.id === 'di-majo-norante')!.images!.length).toBe(4);
  });
});

describe('Top 5', () => {
  const t = molise.top5!;
  it('has five entries in each of the five categories', () => {
    expect(t.categories.map((c) => c.id)).toEqual(['restaurants', 'hotels', 'bar', 'pizza', 'agriturismo']);
    for (const c of t.categories) expect(c.entries).toHaveLength(5);
  });
  it('includes the requested restaurants, linked to their place sheets', () => {
    const r = t.categories[0].entries;
    for (const id of ['osteria-paradiso', 'ristorante-volturno', 'ausa']) expect(r.some((e) => e.placeId === id)).toBe(true);
  });
  it('guide-ranked entries are ordered by citation count', () => {
    for (const c of t.categories) {
      const ranked = c.entries.filter((e) => !e.pick).map((e) => e.cites.length);
      expect(ranked).toEqual([...ranked].sort((a, b) => b - a));
    }
  });
});

describe('Truffle feature', () => {
  it('covers the seasons, San Pietro Avellana and has a real photo', () => {
    const f = molise.features!.find((x) => x.id === 'tartufo')!;
    expect(f.timeline).toHaveLength(4);
    expect(f.paragraphs.join(' ')).toMatch(/San Pietro Avellana/);
    expect(f.images?.[0].src).toMatch(/^https:\/\//);
    expect(f.link.url).not.toMatch(/wikipedia\.org/);
  });
});

import { CURATED, FEATURED } from '../content/cities';
import manifestRaw from '../content/photos.generated.json';
import { isBlocked } from '../content/photo-blocklist';
describe('photo blocklist', () => {
  it('no rejected photo is in the shipped manifest', () => {
    const m = manifestRaw as unknown as { single: Record<string, { pageUrl: string } | null>; events: Record<string, { photos: { pageUrl: string }[] }> };
    for (const v of Object.values(m.single)) expect(isBlocked(v?.pageUrl)).toBe(false);
    for (const v of Object.values(m.events)) for (const p of v.photos) expect(isBlocked(p.pageUrl)).toBe(false);
  });
});


describe('Restaurant photos', () => {
  it('a restaurant never gets a searched photo — only hosted images or none', () => {
    for (const g of Object.values(CURATED)) for (const p of g.places) {
      if (!p.tags?.includes('Restaurant')) continue;
      expect(p.photo, `${g.slug}/${p.id}`).toBe('none');
      expect(p.wiki, `${g.slug}/${p.id}`).toBeUndefined();
    }
  });
});


import { googlePlaceUrl, googleSearchUrl, googleStaysUrl } from '../components/BookNow';
describe('MoliCycling: Molise only, booking on Google', () => {
  it('ships a single guide: Molise', () => {
    expect(Object.keys(CURATED)).toEqual(['molise']);
    expect(FEATURED.map((f) => f.slug)).toEqual(['molise']);
  });
  it('venue booking opens the venue’s Google Maps listing', () => {
    const u = new URL(googlePlaceUrl('Ristorante Volturno', 'Colli a Volturno'));
    expect(u.hostname).toBe('www.google.com');
    expect(u.pathname).toBe('/maps/search/');
    expect(u.searchParams.get('query')).toBe('Ristorante Volturno, Colli a Volturno, Molise, Italy');
  });
  it('stays and bike rental go to Google too, never to Pentriatur', () => {
    expect(new URL(googleStaysUrl('Agnone')).searchParams.get('q')).toBe('hotels in Agnone, Molise, Italy');
    expect(googleSearchUrl('noleggio bici Isernia')).toMatch(/^https:\/\/www\.google\.com\/maps\/search\//);
    expect(googleStaysUrl()).not.toMatch(/pentriatur/);
  });
  it('no component links Book buttons to Pentriatur any more', async () => {
    const files = import.meta.glob(['../components/BookNow.tsx', '../components/Sections.tsx', '../components/Sheet.tsx', '../components/Top5.tsx'], { query: '?raw', import: 'default', eager: true }) as Record<string, string>;
    for (const [f, src] of Object.entries(files)) expect(src, f).not.toMatch(/pentriatur\.com/);
  });
});
