import type { PhotoResult } from './photos';

// Attribution lives on a single "Photo credits" page instead of on the pictures.
// Every photo that actually loads registers here; the credits page lists them.
export interface CreditEntry { subject: string; credit: string; license: string; pageUrl: string; src: string }

const seen = new Map<string, CreditEntry>();
const listeners = new Set<() => void>();

export function registerCredit(p: PhotoResult, subject: string) {
  if (!p?.src || seen.has(p.src)) return;
  seen.set(p.src, { subject, credit: p.credit, license: p.license, pageUrl: p.pageUrl, src: p.src });
  listeners.forEach((l) => l());
}
export const allCredits = () => [...seen.values()].sort((a, b) => a.subject.localeCompare(b.subject));
export function onCredits(fn: () => void) { listeners.add(fn); return () => { listeners.delete(fn); }; }
