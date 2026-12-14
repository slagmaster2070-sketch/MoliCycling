import type { CityGuide } from '../types';
import { molise } from './molise';

// MoliCycling covers Molise only. The guide below is the whole site.
export const CURATED: Record<string, CityGuide> = { molise };
export const DEFAULT_GUIDE = 'molise';
export const FEATURED = [{ slug: 'molise', name: 'Molise, Italy' }];

export function liveGuide(name: string, country: string, lat: number, lon: number, timezone: string): CityGuide {
  return {
    slug: `live:${lat.toFixed(3)},${lon.toFixed(3)}`, kind: 'city', name, country, timezone, lat, lon, curated: false,
    hero: { headline: `${name}.`, subhead: 'See it. Taste it. Ride it.', wiki: name },
    intro: `A live guide to ${name}, built from open data the moment you arrived.`,
    places: [], venues: [], tips: [],
  };
}
