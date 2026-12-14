import { cachedJson, MIN } from './http';
import type { CityEvent, EventKind } from '../types';
import { getKeys } from '../lib/settings';
import { safeHref, safeHttpUrl } from '../lib/safeUrl';

// Event providers are pluggable. Ticketmaster Discovery is wired up (free key,
// CORS-enabled, strong in N. America/UK/EU majors). Add more providers by
// returning CityEvent[] — e.g. PredictHQ, Eventbrite org feeds, a municipal
// open-data agenda, or a cinema showtimes API (MovieGlu / International Showtimes).

export interface EventFeed { events: CityEvent[]; provider: string; fetchedAt: number; configured: boolean }

interface TMEvent {
  id: string; name: string; url: string;
  dates: { start: { dateTime?: string; localDate: string; localTime?: string } };
  classifications?: { segment?: { name: string }; genre?: { name: string } }[];
  images?: { url: string; width: number; ratio?: string }[];
  priceRanges?: { min: number; currency: string }[];
  _embedded?: { venues?: { name: string; location?: { latitude: string; longitude: string } }[] };
}

export function tmKind(seg?: string, genre?: string): EventKind {
  if (genre && /comedy/i.test(genre)) return 'comedy';
  switch (seg) {
    case 'Music': return 'music';
    case 'Arts & Theatre': return 'theatre';
    case 'Sports': return 'sport';
    case 'Film': return 'cinema';
    case 'Family': return 'family';
    default: return 'other';
  }
}

export function mapTicketmaster(list: TMEvent[], fetchedAt: number): CityEvent[] {
  return list.map((e) => {
    const c = e.classifications?.[0];
    const v = e._embedded?.venues?.[0];
    const img = e.images?.filter((i) => i.ratio === '16_9').sort((a, b) => b.width - a.width)[0] ?? e.images?.[0];
    const p = e.priceRanges?.[0];
    return {
      id: `tm-${e.id}`, title: e.name, kind: tmKind(c?.segment?.name, c?.genre?.name),
      start: e.dates.start.dateTime ?? `${e.dates.start.localDate}T${e.dates.start.localTime ?? '20:00:00'}`,
      venue: v?.name ?? 'Venue TBA',
      venueLat: v?.location ? Number(v.location.latitude) : undefined, venueLon: v?.location ? Number(v.location.longitude) : undefined,
      url: safeHref(e.url) ?? '', image: safeHttpUrl(img?.url),
      priceFrom: p ? new Intl.NumberFormat(undefined, { style: 'currency', currency: p.currency, maximumFractionDigits: 0 }).format(p.min) : undefined,
      source: { kind: 'ticketmaster', fetchedAt },
    };
  });
}

export async function getEvents(lat: number, lon: number, days = 3, force = false, radiusKm = 30): Promise<EventFeed> {
  const key = getKeys().ticketmaster;
  if (!key) return { events: [], provider: 'Ticketmaster', fetchedAt: Date.now(), configured: false };
  const start = new Date();
  const end = new Date(start.getTime() + days * 864e5);
  const iso = (d: Date) => d.toISOString().replace(/\.\d{3}Z$/, 'Z');
  const url = `https://app.ticketmaster.com/discovery/v2/events.json?apikey=${encodeURIComponent(key)}` +
    `&latlong=${lat},${lon}&radius=${radiusKm}&unit=km&size=80&sort=date,asc&startDateTime=${iso(start)}&endDateTime=${iso(end)}`;
  const { data, fetchedAt } = await cachedJson<{ _embedded?: { events: TMEvent[] } }>(
    `tm:${lat.toFixed(2)},${lon.toFixed(2)},${days},${radiusKm}`, url, { ttl: 5 * MIN, maxStale: 6 * 60 * MIN, force });
  const events = mapTicketmaster(data._embedded?.events ?? [], fetchedAt)
    .filter((e) => new Date(e.start).getTime() > Date.now() - 2 * 3600e3);
  return { events, provider: 'Ticketmaster', fetchedAt, configured: true };
}
