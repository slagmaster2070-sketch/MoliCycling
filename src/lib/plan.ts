import type { Category, Place } from '../types';
import { distanceKm, travelLabel, type TravelMode } from './geo';
import { isOpenAtWall } from './time';

export type SlotKey = 'morning' | 'afternoon' | 'evening' | 'night';
export interface PlanStop { place: Place; at: string; leg?: { km: number; label: string } }
export interface PlanColumn { key: SlotKey; label: string; stops: PlanStop[] }

const SPEC: { key: SlotKey; label: string; picks: { cats: Category[]; hour: number; time: Place['bestTime'] }[] }[] = [
  { key: 'morning', label: 'Morning', picks: [{ cats: ['see', 'culture'], hour: 9.75, time: 'morning' }, { cats: ['eat'], hour: 11.5, time: 'morning' }] },
  { key: 'afternoon', label: 'Afternoon', picks: [{ cats: ['see', 'culture'], hour: 14, time: 'afternoon' }, { cats: ['see', 'culture', 'eat', 'drink'], hour: 16.5, time: 'afternoon' }] },
  { key: 'evening', label: 'Evening', picks: [{ cats: ['drink', 'see'], hour: 18.5, time: 'evening' }, { cats: ['eat'], hour: 20.25, time: 'evening' }] },
  { key: 'night', label: 'Late', picks: [{ cats: ['drink', 'party'], hour: 22.5, time: 'night' }, { cats: ['party'], hour: 0.75, time: 'night' }] },
];

function rng(seed: number) {
  return () => { seed |= 0; seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

const fmt = (h: number) => { const hh = Math.floor(h) % 24, mm = Math.round((h % 1) * 60); return `${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')}`; };

export interface PlanOptions {
  wet: boolean; today: Date; seed: number; start: { lat: number; lon: number };
  /** 'drive' for regions: distances are cheaper, but stops must stay within reach of the base */
  mode?: TravelMode;
  /** region day trips: ignore anything further than this from the base */
  maxKmFromStart?: number;
}

/**
 * Greedy, explainable itinerary: each stop is scored by time-of-day fit, travel
 * distance from the previous stop, weather (indoor bias when wet) and whether it
 * is actually open at that hour. Deterministic for a given seed so "Shuffle" is stable.
 */
export function buildPlan(places: Place[], opts: PlanOptions): PlanColumn[] {
  const mode = opts.mode ?? 'walk';
  const kmWeight = mode === 'drive' ? 0.12 : 1.4; // 10 km by car ≈ 1 km on foot
  const rand = rng(opts.seed);
  const used = new Set<string>();
  const pool = opts.maxKmFromStart != null
    ? places.filter((p) => distanceKm(opts.start.lat, opts.start.lon, p.lat, p.lon) <= opts.maxKmFromStart!)
    : places;
  let prev = opts.start;
  let first = true;
  return SPEC.map((slot) => {
    const stops: PlanStop[] = [];
    for (const pick of slot.picks) {
      const wall = new Date(opts.today); wall.setHours(0, 0, 0, 0);
      wall.setMinutes(Math.round(pick.hour * 60) + (pick.hour < 4 ? 24 * 60 : 0));
      let best: { p: Place; score: number } | null = null;
      for (const p of pool) {
        if (used.has(p.id) || !pick.cats.includes(p.category)) continue;
        if (isOpenAtWall(p.openingHours, wall) === false) continue;
        if (p.months && !p.months.includes(opts.today.getMonth() + 1)) continue;
        let score = distanceKm(prev.lat, prev.lon, p.lat, p.lon) * kmWeight;
        if (p.bestTime && p.bestTime !== pick.time) score += 4;
        if (!p.bestTime) score += 1.5;
        if (opts.wet && pick.hour < 19 && !p.indoor && p.category !== 'eat') score += 10;
        if (p.source.kind === 'editorial') score -= 1.5;
        if (p.durationMin && p.durationMin > 300) score += 6; // full-day trips don't fit a mixed day
        score += rand() * 2.5;
        if (!best || score < best.score) best = { p, score };
      }
      if (!best) continue;
      used.add(best.p.id);
      const km = distanceKm(prev.lat, prev.lon, best.p.lat, best.p.lon);
      stops.push({ place: best.p, at: fmt(pick.hour), leg: first ? undefined : { km, label: travelLabel(km, mode) } });
      prev = best.p; first = false;
    }
    return { key: slot.key, label: slot.label, stops };
  });
}
