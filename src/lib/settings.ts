// API keys live in the visitor's browser (or come from build-time env).
// For production, proxy keyed providers through a tiny server/edge function instead.
export interface Keys { ticketmaster?: string }

export function getKeys(): Keys {
  let stored: Keys = {};
  try { stored = JSON.parse(localStorage.getItem('cw:keys') ?? '{}'); } catch { /* ignore */ }
  return { ticketmaster: stored.ticketmaster || (import.meta.env.VITE_TICKETMASTER_KEY as string | undefined) || undefined };
}

export function setKeys(k: Keys) {
  try { localStorage.setItem('cw:keys', JSON.stringify(k)); } catch { /* ignore */ }
  window.dispatchEvent(new Event('cw:keys'));
}
