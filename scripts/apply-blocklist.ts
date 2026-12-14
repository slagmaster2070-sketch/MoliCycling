// Removes blocklisted photos from a manifest file. Usage: npx vite-node scripts/apply-blocklist.ts [file]
import { readFileSync, writeFileSync } from 'node:fs';
import { isBlocked } from '../src/content/photo-blocklist';
const f = process.argv[2] ?? 'src/content/photos.generated.json'; const m = JSON.parse(readFileSync(f, 'utf8')); let n = 0;
const clean = (arr: any[]) => arr.filter((p) => !isBlocked(p?.pageUrl));
for (const sec of ['single', 'multi', 'events']) for (const k of Object.keys(m[sec] ?? {})) {
  const v = m[sec][k];
  if (Array.isArray(v)) { const w = clean(v); if (w.length !== v.length) { n++; m[sec][k] = w; } }
  else if (v?.photos) { const w = clean(v.photos); if (w.length !== v.photos.length) { n++; v.photos = w; } }
  else if (v && isBlocked(v.pageUrl)) { n++; m[sec][k] = null; }
}
writeFileSync(f, JSON.stringify(m, null, 2) + '\n'); console.log('cleaned', n);
