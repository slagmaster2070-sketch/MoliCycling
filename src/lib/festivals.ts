import type { Festival } from '../types';

/** Gregorian Easter Sunday (Anonymous/Meeus algorithm). Month is 1-based. */
export function easter(year: number): { month: number; day: number } {
  const a = year % 19, b = Math.floor(year / 100), c = year % 100;
  const d = Math.floor(b / 4), e = b % 4, f = Math.floor((b + 8) / 25), g = Math.floor((b - f + 1) / 3);
  const h = (19 * a + b - d - g + 15) % 30, i = Math.floor(c / 4), k = c % 4;
  const l = (32 + 2 * e + 2 * i - h - k) % 7, m = Math.floor((a + 11 * h + 22 * l) / 451);
  const month = Math.floor((h + l - 7 * m + 114) / 31), day = ((h + l - 7 * m + 114) % 31) + 1;
  return { month, day };
}

function dateInYear(f: Festival, year: number): Date {
  if ('easterOffset' in f.date) {
    const e = easter(year);
    return new Date(year, e.month - 1, e.day + f.date.easterOffset);
  }
  if ('lastWeekday' in f.date) {
    const { month, weekday } = f.date.lastWeekday;
    const last = new Date(year, month, 0); // last day of `month`
    return new Date(year, month - 1, last.getDate() - ((last.getDay() - weekday + 7) % 7));
  }
  return new Date(year, f.date.month - 1, f.date.day);
}

export interface NextOccurrence { start: Date; end: Date; daysAway: number; ongoing: boolean }

/** Next (or current) occurrence relative to `today` — a wall-clock date in the region's timezone. */
export function nextOccurrence(f: Festival, today: Date): NextOccurrence {
  const t = new Date(today.getFullYear(), today.getMonth(), today.getDate());
  for (const y of [t.getFullYear() - 1, t.getFullYear(), t.getFullYear() + 1]) {
    const start = dateInYear(f, y);
    const end = new Date(start.getFullYear(), start.getMonth(), start.getDate() + (f.days ?? 1) - 1);
    if (end >= t) {
      const daysAway = Math.round((start.getTime() - t.getTime()) / 864e5);
      return { start, end, daysAway: Math.max(0, daysAway), ongoing: start <= t };
    }
  }
  throw new Error('unreachable');
}

export function upcoming(fs: Festival[], today: Date) {
  return fs.map((f) => ({ f, n: nextOccurrence(f, today) })).sort((a, b) => a.n.start.getTime() - b.n.start.getTime());
}

export function relativeDays(n: NextOccurrence): string {
  if (n.ongoing) return 'On now';
  if (n.daysAway === 1) return 'Tomorrow';
  if (n.daysAway < 14) return `In ${n.daysAway} days`;
  if (n.daysAway < 60) return `In ${Math.round(n.daysAway / 7)} weeks`;
  return `In ${Math.round(n.daysAway / 30)} months`;
}
