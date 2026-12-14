// Links that come from outside the repo (OpenStreetMap tags, Ticketmaster,
// Commons metadata) are untrusted: OSM is crowd-edited, and React 18 still
// renders `javascript:` hrefs. Every such link goes through safeHref first.

const SAFE_PROTOCOLS = new Set(['http:', 'https:', 'tel:', 'mailto:']);

/** Returns a normalised href if it uses a safe protocol, otherwise undefined. */
export function safeHref(raw?: string | null): string | undefined {
  if (!raw) return undefined;
  let s = raw.trim();
  if (!s) return undefined;
  // OSM often stores bare domains ("www.example.it"): treat them as https.
  if (/^[a-z0-9-]+(\.[a-z0-9-]+)+(\/|$)/i.test(s)) s = `https://${s}`;
  try {
    const u = new URL(s);
    return SAFE_PROTOCOLS.has(u.protocol) ? u.href : undefined;
  } catch {
    return undefined;
  }
}

/** Like safeHref, but only http(s) — for image sources and other fetched media. */
export function safeHttpUrl(raw?: string | null): string | undefined {
  const h = safeHref(raw);
  return h && /^https?:/.test(h) ? h : undefined;
}
