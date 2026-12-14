import type { ReactNode } from 'react';
import type { Category, EventKind, Provenance } from '../types';
import { useReveal } from '../hooks';

export function Reveal({ children, className = '', as: Tag = 'div' }: { children: ReactNode; className?: string; as?: 'div' | 'section' | 'header' }) {
  const ref = useReveal<HTMLDivElement>();
  return <Tag ref={ref as never} className={`reveal ${className}`}>{children}</Tag>;
}

export function ago(ts: number, now = Date.now()): string {
  const m = Math.round((now - ts) / 60000);
  if (m < 1) return 'just now';
  if (m < 60) return `${m} min ago`;
  const h = Math.round(m / 60);
  if (h < 24) return `${h} h ago`;
  return `${Math.round(h / 24)} d ago`;
}

export function SourceBadge({ source }: { source: Provenance }) {
  if (source.kind === 'editorial') return <span className="badge editorial" title={`Editor reviewed ${source.reviewed}`}>Editor’s pick</span>;
  const label = { osm: 'OpenStreetMap', wikipedia: 'Wikipedia', ticketmaster: 'Ticketmaster' }[source.kind];
  return <span className="badge" title={`Live from ${label}, updated ${ago(source.fetchedAt)}`}>{label}</span>;
}

export function provenanceText(source: Provenance): string {
  switch (source.kind) {
    case 'editorial': return `Curated by the MoliCycling editorial team · last reviewed ${new Date(source.reviewed).toLocaleDateString(undefined, { day: 'numeric', month: 'long', year: 'numeric' })}.${source.note ? ' ' + source.note : ''} Hours can change — check the venue before a special trip.`;
    case 'osm': return `Live from OpenStreetMap contributors (ODbL) · fetched ${ago(source.fetchedAt)}. Community data — hours may be out of date.`;
    case 'wikipedia': return `From Wikipedia (CC BY-SA) · fetched ${ago(source.fetchedAt)}.`;
    case 'ticketmaster': return `Live listing from Ticketmaster · updated ${ago(source.fetchedAt)}. Times shown in the city’s local time.`;
  }
}

export const CATEGORY_LABEL: Record<Category, string> = { see: 'See', eat: 'Eat', drink: 'Drink', party: 'Nightlife', culture: 'Culture' };
export const KIND_LABEL: Record<EventKind, string> = { cinema: 'Cinema', theatre: 'Theatre', music: 'Music', comedy: 'Comedy', sport: 'Sport', family: 'Family', other: 'Event' };

// Category art when no photo is available: soft gradients in the Apple marketing idiom.
export const CATEGORY_GRADIENT: Record<Category, string> = {
  see: 'linear-gradient(140deg,#fbd786 0%,#f7797d 100%)',
  eat: 'linear-gradient(140deg,#f6d365 0%,#fda085 100%)',
  drink: 'linear-gradient(140deg,#a18cd1 0%,#fbc2eb 100%)',
  party: 'linear-gradient(140deg,#30cfd0 0%,#330867 100%)',
  culture: 'linear-gradient(140deg,#89f7fe 0%,#66a6ff 100%)',
};

const P = { fill: 'none', stroke: 'currentColor', strokeWidth: 1.6, strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const };
export const Icons = {
  see: <svg viewBox="0 0 24 24" {...P}><path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12Z" /><circle cx="12" cy="12" r="3" /></svg>,
  eat: <svg viewBox="0 0 24 24" {...P}><path d="M7 2v9a2 2 0 0 0 2 2v9M5 2v5a2 2 0 0 0 2 2h4a2 2 0 0 0 2-2V2M9 2v7M17 22V2c-2.2 1-3 3.5-3 7v4h3" /></svg>,
  drink: <svg viewBox="0 0 24 24" {...P}><path d="M5 3h14l-7 9v8M8 21h8M7.5 6h9" /></svg>,
  party: <svg viewBox="0 0 24 24" {...P}><path d="M9 18V5l12-2v13" /><circle cx="6" cy="18" r="3" /><circle cx="18" cy="16" r="3" /></svg>,
  tonight: <svg viewBox="0 0 24 24" {...P}><path d="M3 8a2 2 0 0 0 0 4v5h18v-5a2 2 0 0 0 0-4V7H3v1Z" /><path d="M14 7v10" strokeDasharray="2 2" /></svg>,
  plan: <svg viewBox="0 0 24 24" {...P}><rect x="3" y="4.5" width="18" height="16" rx="3" /><path d="M3 9.5h18M8 2.5v4M16 2.5v4M7.5 14h3M7.5 17h6" /></svg>,
  fire: <svg viewBox="0 0 24 24" {...P}><path d="M12 22c4 0 7-2.7 7-6.8 0-3.6-2.4-5.6-3.6-8.7-.4 1.9-1.4 3.2-2.6 3.8C13 6.6 11.5 4 9 2c.3 3.4-4 6.6-4 11.2C5 19.3 8 22 12 22Z" /><path d="M12 22c-1.7 0-3-1.2-3-3 0-2 1.6-3 2.2-4.6.9 1 2.1 1.6 2.6 1.2.8 1 1.2 2.1 1.2 3.4 0 1.8-1.3 3-3 3Z" /></svg>,
  leaf: <svg viewBox="0 0 24 24" {...P}><path d="M5 19c0-8 5-13 15-14-1 10-6 15-14 15" /><path d="M5 19 13 11" /></svg>,
  bike: <svg viewBox="0 0 24 24" {...P}><circle cx="5.5" cy="16.5" r="3.5" /><circle cx="18.5" cy="16.5" r="3.5" /><path d="M5.5 16.5 9 9h6l3.5 7.5M9 9l3 7.5h-6.5M12 16.5 15 9M8 6h3" /></svg>,
  near: <svg viewBox="0 0 24 24" {...P}><path d="M12 21s-7-6.1-7-11.5a7 7 0 0 1 14 0C19 14.9 12 21 12 21Z" /><circle cx="12" cy="9.5" r="2.5" /></svg>,
  search: <svg viewBox="0 0 24 24" width="15" height="15" {...P}><circle cx="11" cy="11" r="7" /><path d="m20 20-4-4" /></svg>,
  settings: <svg viewBox="0 0 24 24" width="15" height="15" {...P}><circle cx="12" cy="12" r="3" /><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1Z" /></svg>,
  logo: <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><circle cx="12" cy="12" r="9" /><path d="m15.5 8.5-2 5-5 2 2-5 5-2Z" fill="currentColor" stroke="none" /></svg>,
};
