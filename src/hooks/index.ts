import { useCallback, useEffect, useRef, useState } from 'react';
import { wikiSummary, type WikiSummary } from '../data/wiki';

export interface Live<T> { data?: T; error?: string; loading: boolean; refresh: () => void }

/** Runs an async loader, re-polls on an interval while the tab is visible,
 *  and refreshes when the user returns to the tab. */
export function useLive<T>(load: (force: boolean) => Promise<T>, deps: unknown[], intervalMs?: number): Live<T> {
  const [state, setState] = useState<{ data?: T; error?: string; loading: boolean }>({ loading: true });
  const gen = useRef(0);
  const run = useCallback((force: boolean) => {
    const g = ++gen.current;
    setState((s) => ({ ...s, loading: true }));
    load(force).then(
      (data) => { if (g === gen.current) setState({ data, loading: false }); },
      (e: unknown) => { if (g === gen.current) setState((s) => ({ data: s.data, error: e instanceof Error ? e.message : String(e), loading: false })); },
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps);

  useEffect(() => {
    setState({ loading: true });
    run(false);
    if (!intervalMs) return;
    const id = setInterval(() => { if (document.visibilityState === 'visible') run(true); }, intervalMs);
    const vis = () => { if (document.visibilityState === 'visible') run(false); };
    document.addEventListener('visibilitychange', vis);
    return () => { clearInterval(id); document.removeEventListener('visibilitychange', vis); };
  }, [run, intervalMs]);

  return { ...state, refresh: () => run(true) };
}

export function useNow(ms = 30_000): Date {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => { const id = setInterval(() => setNow(new Date()), ms); return () => clearInterval(id); }, [ms]);
  return now;
}

/** Adds .in to .reveal elements as they scroll into view. */
export function useReveal<T extends HTMLElement>() {
  const ref = useRef<T>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (!('IntersectionObserver' in window)) { el.classList.add('in'); return; }
    const io = new IntersectionObserver(([e]) => { if (e.isIntersecting) { el.classList.add('in'); io.disconnect(); } }, { rootMargin: '0px 0px -10% 0px' });
    io.observe(el);
    return () => io.disconnect();
  }, []);
  return ref;
}

/** Lazily fetch a Wikipedia summary once the element is near the viewport. */
export function useWiki(title: string | undefined, eager = false) {
  const [w, setW] = useState<WikiSummary | undefined>();
  const ref = useRef<HTMLElement | null>(null);
  useEffect(() => {
    if (!title) return;
    let alive = true;
    const go = () => wikiSummary(title).then((s) => alive && setW(s), () => {});
    if (eager || !ref.current || !('IntersectionObserver' in window)) { go(); return () => { alive = false; }; }
    const io = new IntersectionObserver(([e]) => { if (e.isIntersecting) { go(); io.disconnect(); } }, { rootMargin: '400px' });
    io.observe(ref.current);
    return () => { alive = false; io.disconnect(); };
  }, [title, eager]);
  return { wiki: w, ref };
}

export function useLocation() {
  const [pos, setPos] = useState<{ lat: number; lon: number } | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const request = () => {
    if (!navigator.geolocation) { setErr('Location is not available in this browser.'); return; }
    navigator.geolocation.getCurrentPosition(
      (p) => { setPos({ lat: p.coords.latitude, lon: p.coords.longitude }); setErr(null); },
      () => setErr('Location permission was declined. Showing the city centre instead.'),
      { enableHighAccuracy: false, timeout: 10000, maximumAge: 300000 },
    );
  };
  return { pos, err, request };
}

import { getPhoto, type PhotoRef, type PhotoResult } from '../data/photos';

/** Resolve a real photo for a place/festival once it's near the viewport. */
export function usePhoto(ref: PhotoRef | undefined, eager = false) {
  const [photo, setPhoto] = useState<PhotoResult | null | undefined>(undefined);
  const el = useRef<HTMLElement | null>(null);
  const key = ref ? `${ref.photo ?? ''}|${ref.wiki ?? ''}|${ref.name}|${ref.area ?? ''}` : '';
  useEffect(() => {
    if (!ref) return;
    let alive = true;
    setPhoto(undefined);
    const go = () => getPhoto(ref).then((p) => alive && setPhoto(p));
    if (eager || !el.current || !('IntersectionObserver' in window)) { go(); return () => { alive = false; }; }
    const io = new IntersectionObserver(([e]) => { if (e.isIntersecting) { go(); io.disconnect(); } }, { rootMargin: '600px' });
    io.observe(el.current);
    return () => { alive = false; io.disconnect(); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, eager]);
  return { photo, ref: el };
}

import { resolveEventPhotos } from '../data/photos';

/**
 * Photos of a specific event or tradition: tries each query in turn and keeps only
 * files whose titles match `must` (e.g. "cervo|cierv"). If none qualify, falls back
 * to a photo of the town — and says so (`isTown`) so the UI never mislabels it.
 */
export function useEventPhotos(spec: { queries: string[]; must: string } | undefined, town: string | undefined, limit = 6, eager = false) {
  const [state, setState] = useState<{ photos: PhotoResult[]; isTown: boolean } | undefined>();
  const el = useRef<HTMLElement | null>(null);
  const key = `${spec?.queries.join('|') ?? ''}#${spec?.must ?? ''}#${town ?? ''}`;
  useEffect(() => {
    let alive = true;
    setState(undefined);
    const go = async () => { const r = await resolveEventPhotos(spec, town, limit); if (alive) setState(r); };
    if (eager || !el.current || !('IntersectionObserver' in window)) { go(); return () => { alive = false; }; }
    const io = new IntersectionObserver(([e]) => { if (e.isIntersecting) { go(); io.disconnect(); } }, { rootMargin: '600px' });
    io.observe(el.current);
    return () => { alive = false; io.disconnect(); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, eager]);
  return { state, ref: el };
}

/** Festival photos: hosted images first (no network), otherwise the Commons search. */
export function useFestivalPhotos(f: { images?: PhotoResult[]; photos?: { queries: string[]; must: string }; photo?: string; name: string; town: string } | undefined, limit = 6, eager = false) {
  const hosted = f?.images?.length ? f.images : undefined;
  const r = useEventPhotos(hosted || !f ? undefined : (f.photos ?? { queries: [f.photo ?? f.name], must: '.' }), hosted || !f ? undefined : f.town, limit, eager || !!hosted);
  return hosted ? { state: { photos: hosted, isTown: false }, ref: r.ref } : r;
}
