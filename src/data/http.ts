// Small, dependable fetch layer: timeouts, retries across mirrors, and a
// stale-while-revalidate cache in localStorage so the app keeps working on
// patchy hotel Wi‑Fi. Every result reports when it was fetched.

export interface Fetched<T> { data: T; fetchedAt: number; fromCache: boolean }

const mem = new Map<string, { at: number; data: unknown }>();

function readStore(key: string): { at: number; data: unknown } | undefined {
  if (mem.has(key)) return mem.get(key);
  try {
    const raw = localStorage.getItem('cw:' + key);
    if (!raw) return undefined;
    const v = JSON.parse(raw);
    mem.set(key, v);
    return v;
  } catch { return undefined; }
}
function writeStore(key: string, data: unknown) {
  const v = { at: Date.now(), data };
  mem.set(key, v);
  try { localStorage.setItem('cw:' + key, JSON.stringify(v)); } catch { /* quota/private mode */ }
}

export async function fetchWithTimeout(url: string, init: RequestInit = {}, ms = 12000): Promise<Response> {
  const ctl = new AbortController();
  const t = setTimeout(() => ctl.abort(), ms);
  try {
    const res = await fetch(url, { ...init, signal: ctl.signal });
    if (!res.ok) throw new Error(`HTTP ${res.status} for ${new URL(url).host}`);
    return res;
  } finally { clearTimeout(t); }
}

/**
 * Fetch JSON with caching. If a fresh cached copy exists (younger than ttl) it is
 * returned without a network hit. If the network fails, a stale copy (younger than
 * maxStale) is returned instead of an error.
 */
export async function cachedJson<T>(
  key: string,
  urls: string | string[],
  opts: { ttl: number; maxStale?: number; init?: RequestInit; timeout?: number; force?: boolean },
): Promise<Fetched<T>> {
  const hit = readStore(key);
  if (!opts.force && hit && Date.now() - hit.at < opts.ttl) return { data: hit.data as T, fetchedAt: hit.at, fromCache: true };
  let lastErr: unknown;
  for (const url of Array.isArray(urls) ? urls : [urls]) {
    try {
      const res = await fetchWithTimeout(url, opts.init, opts.timeout);
      const data = (await res.json()) as T;
      writeStore(key, data);
      return { data, fetchedAt: Date.now(), fromCache: false };
    } catch (e) { lastErr = e; }
  }
  if (hit && Date.now() - hit.at < (opts.maxStale ?? 7 * 864e5)) return { data: hit.data as T, fetchedAt: hit.at, fromCache: true };
  throw lastErr instanceof Error ? lastErr : new Error('Network error');
}

export const MIN = 60_000;
export const HOUR = 60 * MIN;
