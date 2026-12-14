export function distanceKm(aLat: number, aLon: number, bLat: number, bLon: number): number {
  const R = 6371, r = Math.PI / 180;
  const dLat = (bLat - aLat) * r, dLon = (bLon - aLon) * r;
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(aLat * r) * Math.cos(bLat * r) * Math.sin(dLon / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
}
/** ~4.8 km/h with a 1.3 detour factor for real streets (Lisbon hills will laugh at this). */
export function walkMinutes(km: number): number { return Math.max(1, Math.round((km * 1.3) / 4.8 * 60)); }
/** Human travel estimate: walk when it's sensible, otherwise a taxi/transit time. */
export type TravelMode = 'walk' | 'drive';
/** Rural roads: ~1.35 detour factor at ~50 km/h average on winding Apennine roads. */
export function driveMinutes(km: number): number { return Math.max(3, Math.round((km * 1.35) / 50 * 60)); }
export function travelLabel(km: number, mode: TravelMode = 'walk'): string {
  if (km <= (mode === 'drive' ? 1.2 : 2.5)) return `~${walkMinutes(km)} min walk`;
  if (mode === 'drive') { const m = driveMinutes(km); return m >= 60 ? `~${Math.floor(m / 60)} h ${m % 60} min drive` : `~${m} min drive`; }
  return `~${Math.max(5, Math.round((km * 1.3) / 18 * 60) + 4)} min by taxi or transit`;
}
export function formatDistance(km: number): string { return km < 1 ? `${Math.round(km * 1000 / 10) * 10} m` : `${km.toFixed(1)} km`; }
/** Directions link. With a street address, search by name + address (exact venue);
 *  otherwise fall back to coordinates. */
export function mapsUrl(name: string, lat: number, lon: number, address?: string): string {
  const ua = typeof navigator !== 'undefined' ? navigator.userAgent : '';
  const apple = /iPhone|iPad|Macintosh/.test(ua);
  if (address) {
    const q = encodeURIComponent(`${name}, ${address}`);
    return apple ? `https://maps.apple.com/?q=${q}` : `https://www.google.com/maps/search/?api=1&query=${q}`;
  }
  return apple
    ? `https://maps.apple.com/?q=${encodeURIComponent(name)}&ll=${lat},${lon}`
    : `https://www.google.com/maps/search/?api=1&query=${lat},${lon}`;
}
