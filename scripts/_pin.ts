// One-off: apply hand-picked Commons photos to content files.
//   plan JSON: [{ kind: 'photo', name, old, file }  -> replaces `photo: '<old>'` on the entry named <name>
//               { kind: 'festival', name, files: [..], captions?: [..] } -> adds hosted `images` to the festival
//               { kind: 'field', slug, field, file } -> sets a top-level CityGuide field (e.g. mapPhoto) ]
import fs from 'node:fs';
import path from 'node:path';
(globalThis as { __MOLIPOLI_RESOLVING__?: boolean }).__MOLIPOLI_RESOLVING__ = true;
const UA = 'MoliCycling/1.0 (https://moli-cycling.vercel.app; build-time photo resolver)';
const realFetch = globalThis.fetch;
globalThis.fetch = (async (input: RequestInfo | URL, init: RequestInit = {}) => {
  await new Promise((r) => setTimeout(r, 1500));
  return realFetch(input, { ...init, signal: undefined, headers: { ...(init.headers as Record<string, string>), 'User-Agent': UA, 'Api-User-Agent': UA } });
}) as typeof fetch;
const { getPhoto } = await import('../src/data/photos');

const plan = JSON.parse(fs.readFileSync(process.argv[2], 'utf8')) as any[];
const dir = 'src/content';
const files = fs.readdirSync(dir).filter((f) => f.endsWith('.ts')).map((f) => path.join(dir, f));
const src = new Map(files.map((f) => [f, fs.readFileSync(f, 'utf8')]));
const q = (s: string) => `'${s.replace(/\\/g, '\\\\').replace(/'/g, "\\'")}'`;
const fail: string[] = [];

function locate(name: string): [string, number][] {
  const out: [string, number][] = [];
  for (const [f, t] of src) { let i = -1; while ((i = t.indexOf(q(name), i + 1)) !== -1) out.push([f, i]); }
  return out;
}

for (const step of plan) {
  if (step.kind === 'photo') {
    const hits = locate(step.name);
    let done = false;
    for (const [f, i] of hits) {
      const t = src.get(f)!;
      const lineStart = t.lastIndexOf('\n', i) + 1;
      const end = t.indexOf('\n', t.indexOf('\n', i) + 1); // name line + next line
      const win = t.slice(lineStart, end === -1 ? t.length : end);
      const old = `photo: ${q(step.old)}`;
      const k = win.indexOf(old);
      if (k === -1) continue;
      src.set(f, t.slice(0, lineStart + k) + `photo: ${q(step.file)}` + t.slice(lineStart + k + old.length));
      done = true; console.log(`photo  ${step.name} -> ${step.file}  (${path.basename(f)})`); break;
    }
    if (!done) fail.push(`photo: ${step.name} (${step.old})`);
  } else if (step.kind === 'festival') {
    const hits = locate(step.name).filter(([f, i]) => src.get(f)!.slice(Math.max(0, i - 400), i).includes("{ id: '"));
    if (!hits.length) { fail.push(`festival: ${step.name}`); continue; }
    const imgs = [];
    for (const [k, file] of step.files.entries()) {
      const r = await getPhoto({ photo: file, name: file });
      if (!r) { fail.push(`festival image: ${file}`); continue; }
      imgs.push({ ...r, ...(step.captions?.[k] ? { caption: step.captions[k] } : {}) });
    }
    if (!imgs.length) continue;
    const [f, i] = hits[0];
    const t = src.get(f)!;
    const open = t.lastIndexOf("{ id: '", i);
    const idEnd = t.indexOf(',', open) + 1;
    src.set(f, t.slice(0, idEnd) + ` images: ${JSON.stringify(imgs)},` + t.slice(idEnd));
    console.log(`fest   ${step.name} <- ${imgs.length} image(s)  (${path.basename(f)})`);
  } else if (step.kind === 'field') {
    const f = files.find((x) => src.get(x)!.includes(`slug: '${step.slug}'`))!;
    const t = src.get(f)!;
    const at = t.indexOf(`slug: '${step.slug}'`);
    const lineEnd = t.indexOf('\n', at);
    src.set(f, t.slice(0, lineEnd) + `\n  ${step.field}: ${q(step.file)},` + t.slice(lineEnd));
    console.log(`field  ${step.slug}.${step.field} = ${step.file}`);
  }
}
for (const [f, t] of src) if (t !== fs.readFileSync(f, 'utf8')) fs.writeFileSync(f, t);
console.log(fail.length ? `\nNOT APPLIED (${fail.length}):\n  ${fail.join('\n  ')}` : '\nall applied');
