import { cachedJson, HOUR } from './http';

export interface GeoResult { id: number; name: string; country: string; admin1?: string; lat: number; lon: number; timezone: string; population?: number }

interface OMGeo { results?: { id: number; name: string; country: string; admin1?: string; latitude: number; longitude: number; timezone: string; population?: number; feature_code: string }[] }

export async function searchCities(q: string): Promise<GeoResult[]> {
  if (q.trim().length < 2) return [];
  const url = `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(q.trim())}&count=8&language=en&format=json`;
  const { data } = await cachedJson<OMGeo>(`geo:${q.trim().toLowerCase()}`, url, { ttl: 24 * HOUR });
  return (data.results ?? [])
    .filter((r) => r.feature_code?.startsWith('PPL'))
    .map((r) => ({ id: r.id, name: r.name, country: r.country, admin1: r.admin1, lat: r.latitude, lon: r.longitude, timezone: r.timezone, population: r.population }));
}
