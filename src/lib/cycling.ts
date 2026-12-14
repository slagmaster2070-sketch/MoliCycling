import type { CyclingRoute } from '../types';
import { distanceKm } from './geo';

/** Winding mountain roads are ~35% longer than the straight line between towns. */
export const ROAD_FACTOR = 1.35;

/** Estimated riding distance (km). Out-and-back routes are doubled. Always shown with "≈". */
export function routeKm(r: CyclingRoute): number {
  let km = 0;
  for (let i = 1; i < r.waypoints.length; i++) {
    const a = r.waypoints[i - 1], b = r.waypoints[i];
    km += distanceKm(a.lat, a.lon, b.lat, b.lon);
  }
  km *= ROAD_FACTOR * (r.shape === 'out-and-back' ? 2 : 1);
  return Math.round(km / 5) * 5;
}

/** Google Maps directions in cycling mode — the authoritative distance and elevation. */
export function googleBikeUrl(r: CyclingRoute): string {
  const pts = r.waypoints.map((w) => `${w.name}, Molise, Italy`);
  const origin = pts[0];
  const destination = r.shape === 'loop' ? pts[pts.length - 1] : pts[pts.length - 1];
  const via = pts.slice(1, -1).filter((p, i, a) => a.indexOf(p) === i && p !== origin);
  const q = new URLSearchParams({ api: '1', origin, destination, travelmode: 'bicycling' });
  if (via.length) q.set('waypoints', via.join('|'));
  return `https://www.google.com/maps/dir/?${q.toString()}`;
}
