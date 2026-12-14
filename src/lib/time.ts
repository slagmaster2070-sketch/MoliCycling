import type OpeningHoursT from 'opening_hours';

// The parser is ~500 kB (holiday tables), so it loads after first paint.
let OpeningHours: typeof OpeningHoursT | null = null;
export const hoursReady: Promise<void> = import('opening_hours').then((m) => { OpeningHours = (m as unknown as { default: typeof OpeningHoursT }).default ?? (m as unknown as typeof OpeningHoursT); });

/** A Date whose *local* fields equal the current wall-clock time in `tz`.
 *  opening_hours evaluates in local time, so this lets us evaluate a Lisbon
 *  venue correctly from a phone still set to New York time. */
export function wallClock(tz: string, at: Date = new Date()): Date {
  const parts = Object.fromEntries(
    new Intl.DateTimeFormat('en-US', { timeZone: tz, hourCycle: 'h23', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit' })
      .formatToParts(at).map((p) => [p.type, p.value]),
  );
  return new Date(+parts.year, +parts.month - 1, +parts.day, +parts.hour, +parts.minute, +parts.second);
}

export function formatClock(tz: string, at: Date = new Date()): string {
  return new Intl.DateTimeFormat(undefined, { timeZone: tz, hour: '2-digit', minute: '2-digit' }).format(at);
}

export function formatTimeIn(tz: string, iso: string): string {
  return new Intl.DateTimeFormat(undefined, { timeZone: tz, hour: '2-digit', minute: '2-digit' }).format(new Date(iso));
}

export function formatDayIn(tz: string, iso: string): string {
  const d = new Date(iso);
  const day = (x: Date) => new Intl.DateTimeFormat('en-CA', { timeZone: tz }).format(x);
  const today = day(new Date());
  const tomorrow = day(new Date(Date.now() + 864e5));
  if (day(d) === today) return 'Today';
  if (day(d) === tomorrow) return 'Tomorrow';
  return new Intl.DateTimeFormat(undefined, { timeZone: tz, weekday: 'short', day: 'numeric', month: 'short' }).format(d);
}

export interface OpenState { known: boolean; open: boolean; label: string }

const cache = new Map<string, OpeningHoursT | null>();

export function openState(hours: string | undefined, tz: string, at: Date = new Date()): OpenState {
  if (!hours || !OpeningHours) return { known: false, open: false, label: '' };
  let oh = cache.get(hours);
  if (oh === undefined) {
    try { oh = new OpeningHours(hours, null, 0); } catch { oh = null; }
    cache.set(hours, oh);
  }
  if (!oh) return { known: false, open: false, label: '' };
  try {
    const now = wallClock(tz, at);
    const open = oh.getState(now);
    const next = oh.getNextChange(now);
    const hhmm = (d: Date) => `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
    let label = open ? 'Open now' : 'Closed';
    if (next) {
      const sameDay = next.toDateString() === now.toDateString();
      const mins = (next.getTime() - now.getTime()) / 60000;
      if (open) label = mins <= 60 ? `Closes soon · ${hhmm(next)}` : `Open · until ${hhmm(next)}`;
      else label = sameDay ? `Closed · opens ${hhmm(next)}` : `Closed · opens ${next.toLocaleDateString(undefined, { weekday: 'short' })} ${hhmm(next)}`;
    }
    return { known: true, open, label };
  } catch { return { known: false, open: false, label: '' }; }
}

/** Is the place open at a given wall-clock time (already in city time)? undefined = unknown. */
export function isOpenAtWall(hours: string | undefined, wall: Date): boolean | undefined {
  if (!hours) return undefined;
  openState(hours, 'UTC'); // warm the parser cache
  const oh = cache.get(hours);
  if (!oh) return undefined;
  try { return oh.getState(wall); } catch { return undefined; }
}
