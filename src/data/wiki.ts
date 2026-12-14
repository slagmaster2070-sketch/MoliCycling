import { cachedJson, HOUR } from './http';
import type { Place } from '../types';

export interface WikiSummary { title: string; extract: string; image?: string; thumb?: string; original?: string; url: string; fetchedAt: number; lang: string }

interface RestSummary { title: string; extract: string; thumbnail?: { source: string }; originalimage?: { source: string }; content_urls: { desktop: { page: string } } }

/** Split an optional language prefix: "it:Castello d'Evoli" → ['it', "Castello d'Evoli"]. */
export function parseWikiRef(ref: string): [string, string] {
  const m = /^([a-z]{2}):(.+)$/.exec(ref);
  return m ? [m[1], m[2]] : ['en', ref];
}

/**
 * Wikipedia's REST summary: free, CORS-enabled, CC BY-SA text, Commons images.
 * Small Italian places often only have an Italian article, so an English miss
 * falls back to it.wikipedia (image used; Italian text is not shown in the English UI).
 */
export async function wikiSummary(ref: string): Promise<WikiSummary> {
  const [lang, title] = parseWikiRef(ref);
  try { return await fetchSummary(lang, title); } catch (e) {
    if (lang === 'en') return fetchSummary('it', title);
    throw e;
  }
}

async function fetchSummary(lang: string, title: string): Promise<WikiSummary> {
  const url = `https://${lang}.wikipedia.org/api/rest_v1/page/summary/${encodeURIComponent(title.replace(/ /g, '_'))}`;
  const { data, fetchedAt } = await cachedJson<RestSummary>(`v2:wiki:${lang}:${title}`, url, { ttl: 7 * 24 * HOUR, maxStale: 60 * 24 * HOUR });
  return {
    lang,
    title: data.title, extract: data.extract,
    // prefer a ~1200px rendition over the multi-MB original
    // standard Wikimedia thumbnail steps only (960 / 1280) — other widths are refused
    image: data.originalimage?.source ? resizeCommons(data.thumbnail?.source ?? data.originalimage.source, 1280) : undefined,
    thumb: data.thumbnail?.source ? resizeCommons(data.thumbnail.source, 960) : undefined,
    original: data.originalimage?.source,
    url: data.content_urls.desktop.page, fetchedAt,
  };
}

/** Commons thumbnail URLs embed the width as /NNNpx-; rewrite to the size we need. */
export function resizeCommons(src: string, w: number): string {
  return /\/\d+px-/.test(src) ? src.replace(/\/\d+px-/, `/${w}px-`) : src;
}

interface GeoQuery { query?: { pages: Record<string, { pageid: number; title: string; description?: string; thumbnail?: { source: string }; coordinates?: { lat: number; lon: number }[] }> } }

const SKIP = /(station|school|hospital|church of|parish|district|municipality|street|avenue|metro|railway|stadium|university|company|embassy|hotel|cemetery|bank)/i;

/** For cities without an editorial guide: notable sights near the centre, from Wikipedia geodata. */
export async function wikiNearbySights(lat: number, lon: number): Promise<Place[]> {
  const url = `https://en.wikipedia.org/w/api.php?action=query&format=json&origin=*&generator=geosearch` +
    `&ggscoord=${lat}%7C${lon}&ggsradius=10000&ggslimit=50&prop=pageimages%7Cdescription%7Ccoordinates&piprop=thumbnail&pithumbsize=960`;
  const { data, fetchedAt } = await cachedJson<GeoQuery>(`v2:wikigeo:${lat.toFixed(2)},${lon.toFixed(2)}`, url, { ttl: 24 * HOUR });
  return Object.values(data.query?.pages ?? {})
    .filter((p) => p.thumbnail && p.coordinates?.[0] && !SKIP.test(`${p.title} ${p.description ?? ''}`))
    .slice(0, 16)
    .map((p) => ({
      id: `wiki-${p.pageid}`, name: p.title, category: 'see' as const,
      tagline: p.description ? p.description.charAt(0).toUpperCase() + p.description.slice(1) + '.' : 'A notable local landmark.',
      lat: p.coordinates![0].lat, lon: p.coordinates![0].lon, wiki: p.title, image: p.thumbnail!.source,
      source: { kind: 'wikipedia' as const, fetchedAt },
    }));
}
