import type { Category, Place } from '../types';

// Shared helpers for the editorial seeds (Roma, Firenze, Venezia, Milano, Costiera Amalfitana).
// Rules as in molise.ts: long-established places only, no unverified opening hours,
// and every entry carries the DRAFT note until an editor has checked it in person.
export const DRAFT = 'Draft — awaiting on-the-ground verification by an editor.';
export const ed = () => ({ kind: 'editorial' as const, reviewed: '2026-11-15', note: DRAFT });
export const search = (q: string) => `https://www.google.com/search?q=${encodeURIComponent(q)}`;

type Extra = Partial<Omit<Place, 'id' | 'name' | 'category' | 'area' | 'lat' | 'lon' | 'tagline' | 'source'>>;

/** Compact place constructor: pl(id, name, category, area, lat, lon, tagline, { photo, tags, … }). */
export function pl(id: string, name: string, category: Category, area: string, lat: number, lon: number, tagline: string, extra: Extra = {}): Place {
  return { id, name, category, area, lat, lon, tagline, photo: extra.photo ?? name, ...extra, source: ed() };
}

export const CITY_SEASONS = [
  { label: 'Best weather', months: [4, 5, 6, 9, 10], color: '#34c759' },
  { label: 'Hot & busy', months: [7, 8], color: '#ff9f0a' },
  { label: 'Quiet & cheaper', months: [1, 2, 11], color: '#64a8ff' },
  { label: 'Christmas lights', months: [12], color: '#ff4fd8' },
];
