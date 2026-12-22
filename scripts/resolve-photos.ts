// Resolve every curated photo ahead of time and write src/content/photos.generated.json.
//
//   NODE_USE_ENV_PROXY=1 npx vite-node scripts/resolve-photos.ts            # resume / fill gaps
//   NODE_USE_ENV_PROXY=1 npx vite-node scripts/resolve-photos.ts --fresh    # start over
//
// Uses the site's own resolvers (src/data/photos.ts), so the manifest contains exactly
// what the browser would have found — but fetched once, politely: one request at a time,
// a real User-Agent, and Retry-After/exponential backoff on HTTP 429.
import fs from 'node:fs';

(globalThis as { __MOLIPOLI_RESOLVING__?: boolean }).__MOLIPOLI_RESOLVING__ = true;

const OUT = process.env.PHOTOS_OUT || 'src/content/photos.generated.json';
const UA = 'MoliCycling/1.0 (https://moli-cycling.vercel.app; build-time photo resolver)';
const GAP_MS = 1500;
let last = 0, requests = 0;
const realFetch = globalThis.fetch;
globalThis.fetch = (async (input: RequestInfo | URL, init: RequestInit = {}) => {
  for (let attempt = 0; ; attempt++) {
    const wait = Math.max(0, last + GAP_MS - Date.now());
    if (wait) await new Promise((r) => setTimeout(r, wait));
    last = Date.now(); requests++;
    const res = await realFetch(input, { ...init, signal: undefined, headers: { ...(init.headers as Record<string, string>), 'User-Agent': UA, 'Api-User-Agent': UA } });
    if (res.status !== 429 && res.status !== 503) return res;
    const ra = Number(res.headers.get('retry-after')) || Math.min(300, 15 * 2 ** attempt);
    process.stdout.write(`  ⏳ ${res.status}, waiting ${ra}s (attempt ${attempt + 1})\n`);
    if (attempt >= 8) return res;
    await new Promise((r) => setTimeout(r, ra * 1000));
  }
}) as typeof fetch;

const { getPhoto, searchPhotos, resolveEventPhotos, sigSingle, sigMulti, sigEvent } = await import('../src/data/photos');
const { CURATED } = await import('../src/content/cities');
const { isBlocked } = await import('../src/content/photo-blocklist');
type PR = Awaited<ReturnType<typeof getPhoto>>;

const fresh = process.argv.includes('--fresh');
const out: { generatedAt: string | null; single: Record<string, PR>; multi: Record<string, unknown[]>; events: Record<string, unknown> } =
  !fresh && fs.existsSync(OUT) ? JSON.parse(fs.readFileSync(OUT, 'utf8')) : { generatedAt: null, single: {}, multi: {}, events: {} };
const save = () => { out.generatedAt = new Date().toISOString(); fs.writeFileSync(OUT, JSON.stringify(out, null, 1) + '\n'); };
const misses: string[] = [];

async function single(label: string, ref: Parameters<typeof getPhoto>[0]) {
  const sig = sigSingle(ref);
  if (sig in out.single && out.single[sig]) return;
  const got = await getPhoto(ref);
  const r = got && isBlocked(got.pageUrl) ? null : got;
  out.single[sig] = r; save();
  console.log(`${r ? '✓' : '✗'} ${label}${r ? `  ${r.width ?? '?'}px` : ''}`);
  if (!r) misses.push(label);
}
async function multi(label: string, q: string, must: string | undefined, limit: number) {
  const sig = sigMulti(q, must, limit);
  if (out.multi[sig]?.length) return;
  const r = (await searchPhotos(q, { must, limit }).catch(() => [])).filter((p) => !isBlocked(p.pageUrl));
  out.multi[sig] = r; save();
  console.log(`${r.length ? '✓' : '·'} ${label}  (${r.length})`);
}
async function event(label: string, spec: { queries: string[]; must: string } | undefined, town: string | undefined, limit: number) {
  const sig = sigEvent(spec, town, limit);
  const prev = out.events[sig] as { photos: unknown[]; isTown: boolean } | undefined;
  if (prev && prev.photos.length && !prev.isTown) return;
  const got = await resolveEventPhotos(spec, town, limit);
  const r = { ...got, photos: got.photos.filter((p) => !isBlocked(p.pageUrl)) };
  out.events[sig] = r; save();
  console.log(`${r.photos.length ? (r.isTown ? '~' : '✓') : '✗'} ${label}  (${r.photos.length}${r.isTown ? ', town fallback' : ''})`);
  if (!r.photos.length) misses.push(label);
}

for (const city of Object.values(CURATED)) {
  console.log(`\n== ${city.name}`);
  for (const r of city.hero.slides ?? [city.hero.wiki ?? city.name]) await single(`hero: ${r}`, { wiki: r, name: r });
  for (const t of city.towns ?? []) await single(`town: ${t.name}`, { wiki: t.name, name: t.name, photo: `${t.name} panorama || ${t.name}` });
  for (const p of city.places) {
    if (p.images?.length || p.photo === 'none' || p.image) continue;
    await single(`place: ${p.name}`, { photo: p.photo, wiki: p.wiki, name: p.name, area: p.area });
  }
  for (const v of city.venues) await single(`venue: ${v.name}`, { photo: v.photo, name: v.name, area: v.area });
  for (const t of city.themes ?? []) await single(`theme: ${t.label}`, { photo: t.photo, name: t.label });
  if (city.nature) await single('nature band', { photo: city.nature.photo, name: city.name });
  if (city.spotlight) await single('spotlight backdrop', { photo: city.spotlight.backdrop, name: city.spotlight.backdropCaption });
  await single('tile: map', { name: city.name, photo: city.mapPhoto ?? `${city.name} panorama` });
  for (const f of city.festivals ?? []) {
    await event(`festival: ${f.name}`, f.photos ?? { queries: [f.photo ?? f.name], must: '.' }, f.town, 6);
    await single(`tile: ${f.name}`, { photo: f.photo, wiki: f.wiki, name: f.name, area: f.town });
  }
  if (city.tradition) await event(`tradition: ${city.tradition.headline}`, city.tradition.photos, undefined, 5);
  for (const r of city.cycling?.routes ?? []) if (r.gallery) {
    await multi(`cycling riders: ${r.name}`, r.gallery.query, r.gallery.must, 4);
    await multi(`cycling landscape: ${r.name}`, r.gallery.fallbackQuery, undefined, 4);
  }
  for (const o of city.partner?.offers ?? []) await single(`offer: ${o.title}`, { photo: o.photo, name: o.title });
}
save();
console.log(`\nDone: ${requests} requests. Missing (${misses.length}):\n  ${misses.join('\n  ') || '—'}`);
