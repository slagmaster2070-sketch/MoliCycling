import { cachedJson, MIN } from './http';

export interface Weather {
  tempC: number; code: number; isDay: boolean; label: string; icon: string;
  todayMax: number; todayMin: number; rainChance: number;
  sunrise: string; sunset: string; // local ISO (no offset), city time
  wet: boolean;
  fetchedAt: number;
}

// WMO weather interpretation codes (Open-Meteo docs).
export function describe(code: number, isDay = true): { label: string; icon: string } {
  if (code === 0) return { label: 'Clear', icon: isDay ? '☀️' : '🌙' };
  if (code <= 2) return { label: 'Partly cloudy', icon: isDay ? '🌤️' : '☁️' };
  if (code === 3) return { label: 'Overcast', icon: '☁️' };
  if (code <= 48) return { label: 'Fog', icon: '🌫️' };
  if (code <= 57) return { label: 'Drizzle', icon: '🌦️' };
  if (code <= 67) return { label: 'Rain', icon: '🌧️' };
  if (code <= 77) return { label: 'Snow', icon: '🌨️' };
  if (code <= 82) return { label: 'Showers', icon: '🌧️' };
  if (code <= 86) return { label: 'Snow showers', icon: '🌨️' };
  return { label: 'Thunderstorm', icon: '⛈️' };
}

interface OM {
  current: { temperature_2m: number; weather_code: number; is_day: number; precipitation: number };
  daily: { temperature_2m_max: number[]; temperature_2m_min: number[]; precipitation_probability_max: number[]; sunrise: string[]; sunset: string[] };
}

export async function getWeather(lat: number, lon: number, force = false): Promise<Weather> {
  const url = `https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lon}` +
    `&current=temperature_2m,weather_code,is_day,precipitation` +
    `&daily=temperature_2m_max,temperature_2m_min,precipitation_probability_max,sunrise,sunset&forecast_days=1&timezone=auto`;
  const { data, fetchedAt } = await cachedJson<OM>(`wx:${lat.toFixed(2)},${lon.toFixed(2)}`, url, { ttl: 10 * MIN, maxStale: 6 * 60 * MIN, force });
  const c = data.current, d = data.daily;
  const { label, icon } = describe(c.weather_code, c.is_day === 1);
  const rainChance = d.precipitation_probability_max?.[0] ?? 0;
  return {
    tempC: Math.round(c.temperature_2m), code: c.weather_code, isDay: c.is_day === 1, label, icon,
    todayMax: Math.round(d.temperature_2m_max[0]), todayMin: Math.round(d.temperature_2m_min[0]),
    rainChance, sunrise: d.sunrise[0], sunset: d.sunset[0],
    wet: c.precipitation > 0.2 || rainChance >= 60 || (c.weather_code >= 51 && c.weather_code <= 99),
    fetchedAt,
  };
}
