import { cachedJson, HOUR } from './http';
import { wikiSummary } from './wiki';
import manifest from '../content/photos.generated.json';
import picks from '../content/photo-picks.json';

// Photos are resolved ahead of time by scripts/resolve-photos.ts and shipped in
// photos.generated.json, so visitors' browsers don't hammer the Wikimedia API
// (which rate-limits). Live lookups remain only as a fallback for anything new.
type Manifest = { single: Record<string, PhotoResult | null>; multi: Record<string, PhotoResult[]>; events: Record<string, { photos: PhotoResult[]; isTown: boolean }> };
const M = manifest as unknown as Manifest;
const useManifest = () => !(globalThis as { __MOLIPOLI_RESOLVING__?: boolean }).__MOLIPOLI_RESOLVING__;
export const sigSingle = (r: PhotoRef) => `${r.photo ?? ''}|${r.wiki ?? ''}|${r.name}|${r.area ?? ''}`;
export const sigMulti = (q: string, must = '', limit = 6) => `${q}#${must}#${limit}`;
export const sigEvent = (spec: { queries: string[]; must: string } | undefined, town: string | undefined, limit = 6) => `${spec?.queries.join('|') ?? ''}#${spec?.must ?? ''}#${town ?? ''}#${limit}`;

// Real photographs only. Resolution order for any place, festival or tile:
//   1. `photo: "File:Exact name.jpg"` — an editor-chosen Commons file (most reliable)
//   2. `wiki` — the Wikipedia article's lead image (English, then Italian)
//   3. a Commons search for `photo` (free text) or the item's name + area
// Every result carries credit + licence so attribution is always shown.

export interface PhotoResult {
  src: string;        // 1920px rendition (or the original if smaller) for heroes, tiles and sheets
  thumb: string;      // 960px rendition for cards
  original?: string;  // full-size file, last-resort fallback if a thumbnail fails
  width?: number;     // original pixel width, when known
  srcset?: string;    // responsive renditions, "url 960w, url 1280w, …" — lets each screen pick a sharp size
  credit: string;     // author, plain text
  license: string;    // e.g. "CC BY-SA 4.0"
  pageUrl: string;    // where the credit links (Commons file page or article)
  caption?: string;   // optional caption shown under gallery photos
  fit?: 'cover' | 'contain'; // 'contain' for product shots (e.g. a wine bottle) so nothing is cropped
}

export interface PhotoRef { photo?: string; wiki?: string; name: string; area?: string }

interface CommonsPage {
  title: string;
  imageinfo?: { url: string; thumburl?: string; width: number; height: number; mime: string; descriptionurl: string;
    extmetadata?: Record<string, { value: string } | undefined> }[];
}
interface CommonsQuery { query?: { pages?: Record<string, CommonsPage & { index?: number }> } }

const API = 'https://commons.wikimedia.org/w/api.php?action=query&format=json&origin=*&prop=imageinfo&iiprop=url%7Csize%7Cmime%7Cextmetadata&iiurlwidth=1920';

// Wikimedia only serves thumbnails at standard widths (requests for other widths are
// refused or rate-limited), so every rendition we ask for is one of these steps.
export const THUMB_STEPS = [120, 250, 330, 500, 960, 1280, 1920] as const;
const RENDITIONS = [960, 1280, 1920];
/** Largest original we'll serve directly (≈ a few MB at most) for very wide, sharp screens. */
const MAX_ORIGINAL_W = 3200;
/** Below this width a photo looks soft on large/retina screens. */
export const SHARP_W = 1600;

export function stripHtml(s = ''): string {
  return s.replace(/<[^>]*>/g, '').replace(/&amp;/g, '&').replace(/&quot;/g, '"').replace(/&#0?39;/g, "'").replace(/\s+/g, ' ').trim();
}

// Whole words only ("bitmap" or "Mappamondo" street names must not trip it).
const NOT_PHOTO = /\b(maps?|mappa|cartina|stemma|coat of arms|logo|flag|bandiera|diagram|plan|pianta|locator|svg|scheme|schema|drawing|disegno)\b/i;

/** Real, landscape-ish photos only — no maps, logos, diagrams or drawings. */
export function isGoodPhoto(p: CommonsPage, minWidth = 900): boolean {
  const ii = p.imageinfo?.[0];
  if (!ii || ii.mime !== 'image/jpeg') return false; // JPEG ≈ photograph; PNG/SVG are usually maps/logos
  if (ii.width < minWidth || ii.width < ii.height * 0.95) return false;
  return !NOT_PHOTO.test(p.title);
}

/** Rank search results: relevance first, then resolution and a pleasing landscape ratio. */
export function photoScore(p: CommonsPage, rank: number): number {
  const ii = p.imageinfo![0];
  const ratio = ii.width / ii.height;
  const res = Math.min(ii.width, 4000) / 4000;               // 0..1, saturates at 4000px
  const shape = ratio >= 1.25 && ratio <= 1.9 ? 1 : 0.6;      // 4:3 … 16:9 crops best into cards and heroes
  return (1 - rank / 12) * 1.2 + res * 1.0 + shape * 0.5;
}

/** Standard-width renditions of a Commons thumbnail URL, up to the original's width. */
export function renditions(thumbUrl: string, original: string, width: number): { src: string; thumb: string; srcset: string } {
  const isThumb = /\/\d+px-/.test(thumbUrl);
  const at = (w: number) => thumbUrl.replace(/\/\d+px-/, `/${w}px-`);
  const steps = isThumb ? RENDITIONS.filter((w) => w < width) : [];
  const set = steps.map((w) => `${at(w)} ${w}w`);
  if (width <= MAX_ORIGINAL_W || !steps.length) set.push(`${original} ${width}w`);
  const src = steps.length ? at(steps[steps.length - 1]) : original;
  const thumb = steps.includes(960) ? at(960) : src;
  return { src, thumb, srcset: set.join(', ') };
}

export function toResult(p: CommonsPage): PhotoResult {
  const ii = p.imageinfo![0];
  const md = ii.extmetadata ?? {};
  const r = renditions(ii.thumburl ?? ii.url, ii.url, ii.width);
  return {
    ...r, original: ii.url, width: ii.width,
    credit: stripHtml(md.Artist?.value) || 'Wikimedia Commons contributor',
    license: stripHtml(md.LicenseShortName?.value) || 'see source',
    pageUrl: ii.descriptionurl,
  };
}

async function commonsPage(title: string): Promise<CommonsPage | null> {
  const url = `${API}&titles=${encodeURIComponent(title)}`;
  const { data } = await cachedJson<CommonsQuery>(`v3:cfile:${title}`, url, { ttl: 30 * 24 * HOUR, maxStale: 180 * 24 * HOUR });
  const p = Object.values(data.query?.pages ?? {})[0];
  return p?.imageinfo ? p : null;
}

const fold = (s: string) => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[_\-'’]/g, ' ');
// Words too generic to prove a photo shows the right subject.
const GENERIC = new Set(['molise', 'italia', 'italy', 'italian', 'valle', 'valley', 'lago', 'lake', 'fiume', 'river', 'chiesa', 'church', 'castello', 'castle', 'borgo', 'village', 'panorama', 'paesaggio', 'landscape', 'centro', 'storico', 'strada', 'road', 'montagna', 'mountain', 'monte', 'spiaggia', 'beach', 'mare', 'sea', 'marina', 'lido', 'dune', 'riserva', 'oasi', 'vino', 'wine', 'vigneto', 'vigneti', 'festa', 'sagra', 'della', 'delle', 'dello', 'degli', 'del', 'dei', 'the', 'and', 'con', 'per', 'tra']);
/** Distinctive words of a search query (≥4 letters, not generic). */
export function keyTerms(q: string): string[] {
  return [...new Set(fold(q).split(/[^a-z0-9]+/).filter((w) => w.length >= 4 && !GENERIC.has(w)))];
}
/** A search hit is relevant only if its file title contains a distinctive query word. */
export function isRelevant(title: string, q?: string): boolean {
  if (!q) return true;
  const terms = keyTerms(q);
  if (!terms.length) return true;
  const t = fold(title);
  return terms.some((w) => t.includes(w));
}

/** Best real photo for a query: relevant title, prefer sharp (≥1600px), then smaller tiers. */
export function pickBest(pages: (CommonsPage & { index?: number })[], query?: string): CommonsPage | null {
  const ranked = [...pages].sort((a, b) => (a.index ?? 0) - (b.index ?? 0)).filter((p) => isRelevant(p.title, query));
  for (const min of [SHARP_W, 1000, 800]) {
    const ok = ranked.map((p, i) => ({ p, i })).filter(({ p }) => isGoodPhoto(p, min));
    if (ok.length) return ok.sort((a, b) => photoScore(b.p, b.i) - photoScore(a.p, a.i))[0].p;
  }
  return null;
}

async function commonsSearch(q: string): Promise<CommonsPage | null> {
  const url = `${API}&generator=search&gsrnamespace=6&gsrlimit=12&gsrsearch=${encodeURIComponent(`${q} filetype:bitmap`)}`;
  const { data } = await cachedJson<CommonsQuery>(`v4:csearch:${q}`, url, { ttl: 14 * 24 * HOUR, maxStale: 180 * 24 * HOUR });
  return pickBest(Object.values(data.query?.pages ?? {}), q);
}

/** Several distinct real photos for a query, optionally only those whose title matches `must`. */
export async function searchPhotos(q: string, opts: { must?: string; limit?: number } = {}): Promise<PhotoResult[]> {
  const pre = useManifest() ? M.multi[sigMulti(q, opts.must, opts.limit ?? 6)] : undefined;
  if (pre) return pre;
  const url = `${API}&generator=search&gsrnamespace=6&gsrlimit=30&gsrsearch=${encodeURIComponent(`${q} filetype:bitmap`)}`;
  const { data } = await cachedJson<CommonsQuery>(`v3:cmulti:${q}`, url, { ttl: 14 * 24 * HOUR, maxStale: 180 * 24 * HOUR });
  const must = opts.must ? new RegExp(opts.must, 'i') : null;
  return Object.values(data.query?.pages ?? {})
    .sort((a, b) => (a.index ?? 0) - (b.index ?? 0))
    .filter((p) => isGoodPhoto(p, 1000) && (must ? must.test(p.title) : isRelevant(p.title, q)))
    .slice(0, opts.limit ?? 6)
    .map(toResult);
}

/** Commons file name from an upload.wikimedia.org thumbnail/original URL. */
export function fileFromUrl(u: string): string | null {
  const m = /\/commons\/(?:thumb\/)?[0-9a-f]\/[0-9a-f]{2}\/([^/]+)/.exec(u);
  return m ? `File:${decodeURIComponent(m[1])}` : null;
}

const inflight = new Map<string, Promise<PhotoResult | null>>();

export function getPhoto(ref: PhotoRef): Promise<PhotoResult | null> {
  const sig = sigSingle(ref);
  if (useManifest() && sig in M.single) return Promise.resolve(M.single[sig]);
  const key = `${ref.photo ?? ''}|${ref.wiki ?? ''}|${ref.name}`;
  if (!inflight.has(key)) inflight.set(key, resolve(ref).catch(() => null));
  return inflight.get(key)!;
}

async function resolve(ref: PhotoRef): Promise<PhotoResult | null> {
  // Editor's choice for this exact slot (photo-picks.json) beats every automatic source.
  const pick = (picks as Record<string, string>)[sigSingle(ref)];
  if (pick) {
    const p = await commonsPage(pick).catch(() => null);
    if (p) return toResult(p);
  }
  if (ref.photo === 'none') return null; // e.g. restaurants: a random town photo would mislead
  if (ref.photo?.startsWith('File:')) {
    const p = await commonsPage(ref.photo).catch(() => null);
    if (p) return toResult(p); // an editor chose this exact file — trust it
  }
  const query = ref.photo && !ref.photo.startsWith('File:') ? ref.photo : [ref.name, ref.area].filter(Boolean).join(' ');
  let lead: CommonsPage | null = null;
  let leadFallback: PhotoResult | null = null;
  if (ref.wiki) {
    const w = await wikiSummary(ref.wiki).catch(() => null);
    const file = w?.image ? fileFromUrl(w.image) : null;
    if (file) lead = await commonsPage(file).catch(() => null);
    // Article's lead image is the most relevant — use it when it's a sharp real photo.
    if (lead && isGoodPhoto(lead, SHARP_W)) return toResult(lead);
    if (!lead && w?.image) leadFallback = { src: w.image, thumb: w.thumb ?? w.image, original: w.original, credit: 'Wikimedia Commons', license: 'see source', pageUrl: '' };
  }
  // Lead image missing, small, or not a photo (maps, flags…): look for a sharper real photo.
  // `photo` may list fallbacks, most specific first: "Caciocavallo Agnone || Caciocavallo".
  for (const q of query.split(/\s*\|\|\s*/).filter(Boolean)) {
    const found = await commonsSearch(q).catch(() => null);
    if (found) return toResult(found);
  }
  if (lead && isGoodPhoto(lead, 600)) return toResult(lead);
  return leadFallback;
}

/** Photos of a specific event: tries each query, keeping only titles matching `must`;
 *  falls back to a photo of the town (flagged so the UI can say so). */
export async function resolveEventPhotos(spec: { queries: string[]; must: string } | undefined, town: string | undefined, limit = 6): Promise<{ photos: PhotoResult[]; isTown: boolean }> {
  const pre = useManifest() ? M.events[sigEvent(spec, town, limit)] : undefined;
  if (pre) return pre;
  for (const q of spec?.queries ?? []) {
    const found = await searchPhotos(q, { must: spec!.must, limit }).catch(() => []);
    if (found.length) return { photos: found, isTown: false };
  }
  const t = town ? await getPhoto({ wiki: town, name: town }).catch(() => null) : null;
  return { photos: t ? [t] : [], isTown: !!t };
}
