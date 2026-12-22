import { test } from 'vitest';
import { mkdirSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import M from '../src/content/photos.generated.json';
import { CURATED } from '../src/content/cities';
import { sigSingle, sigMulti, sigEvent } from '../src/data/photos';
test('audit', () => {
  const m = M as any; const out: string[] = [];
  const single = (slug: string, label: string, ref: any, file?: string) => { const s = sigSingle(ref); if (!m.single[s]) out.push(`${slug}\tsingle\t${label}\t${s in m.single ? 'null' : 'nokey'}\t${JSON.stringify(ref)}`); };
  const multi = (slug: string, label: string, q: string, must: any, l: number) => { const s = sigMulti(q, must, l); if (!m.multi[s]?.length) out.push(`${slug}\tmulti\t${label}\t${s in m.multi ? 'empty' : 'nokey'}\t${q}`); };
  const event = (slug: string, label: string, spec: any, town: any, l: number) => { const s = sigEvent(spec, town, l); const v = m.events[s]; if (!v || !v.photos.length || v.isTown) out.push(`${slug}\tevent\t${label}\t${!v ? 'nokey' : v.photos.length ? 'townfallback' : 'empty'}\t${JSON.stringify(spec)}|${town ?? ''}`); };
  for (const [slug, city] of Object.entries(CURATED) as any) {
    for (const r of city.hero.images?.length ? [] : (city.hero.slides ?? [city.hero.wiki ?? city.name])) single(slug, `hero: ${r}`, { wiki: r, name: r });
    for (const p of city.places) { if (p.images?.length || p.photo === 'none' || p.image) continue; single(slug, `place[${p.category}]: ${p.name}`, { photo: p.photo, wiki: p.wiki, name: p.name, area: p.area }); }
    for (const v of city.venues) { if (v.images?.length || v.photo === 'none') continue; single(slug, `venue: ${v.name}`, { photo: v.photo, name: v.name, area: v.area }); }
    for (const t of city.themes ?? []) single(slug, `theme: ${t.label}`, { photo: t.photo, name: t.label });
    if (city.nature) single(slug, 'nature band', { photo: city.nature.photo, name: city.name });
    if (city.spotlight) single(slug, 'spotlight', { photo: city.spotlight.backdrop, name: city.spotlight.backdropCaption });
    single(slug, "tile: map", { name: city.name, photo: city.mapPhoto ?? `${city.name} panorama` });
    for (const f of city.festivals ?? []) { if (!f.images?.length) event(slug, `festival: ${f.name}`, f.photos ?? { queries: [f.photo ?? f.name], must: '.' }, f.town, 6); single(slug, `tile: ${f.name}`, { photo: f.photo, wiki: f.wiki, name: f.name, area: f.town }); }
    if (city.tradition) event(slug, `tradition: ${city.tradition.headline}`, city.tradition.photos, undefined, 5);
    for (const r of city.cycling?.routes ?? []) if (r.gallery) { multi(slug, `cycling riders: ${r.name}`, r.gallery.query, r.gallery.must, 4); multi(slug, `cycling land: ${r.name}`, r.gallery.fallbackQuery, undefined, 4); }
    for (const o of city.partner?.offers ?? []) single(slug, `offer: ${o.title}`, { photo: o.photo, name: o.title });
  }
  const dir = join(tmpdir(), 'mp');
  mkdirSync(dir, { recursive: true });
  writeFileSync(join(dir, 'audit.tsv'), out.join('\n'));
});
