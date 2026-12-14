import { cachedJson, HOUR } from './http';
import type { Category, Place } from '../types';
import { safeHref } from '../lib/safeUrl';

// Live venues from OpenStreetMap via the Overpass API (ODbL — attribution in footer).
// OSM is community-maintained, so we rank by "data richness": places with hours,
// websites and Wikidata links are better maintained and more likely to be right.

const MIRRORS = [
  'https://overpass-api.de/api/interpreter',
  'https://overpass.private.coffee/api/interpreter',
];

interface OverpassEl { type: string; id: number; lat?: number; lon?: number; center?: { lat: number; lon: number }; tags?: Record<string, string> }

export function buildQuery(lat: number, lon: number, radius: number): string {
  const a = `(around:${radius},${lat},${lon})`;
  return `[out:json][timeout:25];(
    nwr["amenity"~"^(restaurant|cafe|bar|pub|biergarten|nightclub|cinema|theatre|arts_centre)$"]["name"]${a};
    nwr["tourism"~"^(museum|gallery|attraction|viewpoint)$"]["name"]${a};
  );out center tags 600;`;
}

export function categorise(t: Record<string, string>): Category | null {
  const am = t.amenity, to = t.tourism;
  if (am === 'restaurant' || am === 'cafe') return 'eat';
  if (am === 'bar' || am === 'pub' || am === 'biergarten') return 'drink';
  if (am === 'nightclub') return 'party';
  if (am === 'cinema' || am === 'theatre' || am === 'arts_centre' || to === 'museum' || to === 'gallery') return 'culture';
  if (to === 'attraction' || to === 'viewpoint') return 'see';
  return null;
}

export function richness(t: Record<string, string>): number {
  let s = 0;
  if (t.opening_hours) s += 3;
  if (t.website || t['contact:website']) s += 2;
  if (t.wikidata) s += 3;
  if (t.wikipedia) s += 2;
  if (t.cuisine) s += 1;
  if (t.phone || t['contact:phone']) s += 1;
  if (t['addr:street']) s += 1;
  if (t.wheelchair) s += 0.5;
  return s;
}

function tagline(t: Record<string, string>, cat: Category): string {
  const cuisine = t.cuisine?.split(';').slice(0, 2).map((c) => c.replace(/_/g, ' ')).join(' · ');
  const kind = t.amenity ?? t.tourism ?? '';
  const nice: Record<string, string> = { restaurant: 'Restaurant', cafe: 'Café', bar: 'Bar', pub: 'Pub', biergarten: 'Beer garden', nightclub: 'Nightclub', cinema: 'Cinema', theatre: 'Theatre', arts_centre: 'Arts centre', museum: 'Museum', gallery: 'Gallery', attraction: 'Attraction', viewpoint: 'Viewpoint' };
  const base = nice[kind] ?? cat;
  return cuisine ? `${base} · ${cuisine.charAt(0).toUpperCase()}${cuisine.slice(1)}` : base;
}

export function toPlaces(els: OverpassEl[], fetchedAt: number): Place[] {
  const out: Place[] = [];
  const seen = new Set<string>();
  for (const el of els) {
    const t = el.tags ?? {};
    const cat = categorise(t);
    const lat = el.lat ?? el.center?.lat, lon = el.lon ?? el.center?.lon;
    if (!cat || lat == null || lon == null || !t.name) continue;
    const dedupe = `${t.name.toLowerCase()}|${cat}`;
    if (seen.has(dedupe)) continue;
    seen.add(dedupe);
    out.push({
      id: `osm-${el.type}-${el.id}`, name: t.name, category: cat, tagline: tagline(t, cat), lat, lon,
      area: t['addr:suburb'] ?? t['addr:quarter'] ?? t['addr:street'],
      openingHours: t.opening_hours, website: safeHref(t.website ?? t['contact:website']),
      wiki: t.wikipedia?.startsWith('en:') ? t.wikipedia.slice(3) : undefined,
      tags: [richness(t).toString()],
      source: { kind: 'osm', fetchedAt },
    });
  }
  return out.sort((a, b) => Number(b.tags![0]) - Number(a.tags![0]));
}

export async function getLivePlaces(lat: number, lon: number, radius = 1800): Promise<Place[]> {
  const q = buildQuery(lat, lon, radius);
  const { data, fetchedAt } = await cachedJson<{ elements: OverpassEl[] }>(
    `osm:${lat.toFixed(3)},${lon.toFixed(3)},${radius}`,
    MIRRORS.map((m) => `${m}?data=${encodeURIComponent(q)}`),
    { ttl: 6 * HOUR, maxStale: 14 * 24 * HOUR, timeout: 30000 },
  );
  return toPlaces(data.elements, fetchedAt);
}
