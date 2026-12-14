import { useEffect, useState } from 'react';
import type { CityGuide } from '../types';
import { allCredits, onCredits, type CreditEntry } from '../data/credits';
import { safeCreditUrl } from './RealPhoto';
import { Sheet } from './Sheet';

/** All photo attributions in one place, instead of on the pictures themselves. */
export function CreditsSheet({ city, onClose }: { city: CityGuide; onClose: () => void }) {
  const [seen, setSeen] = useState<CreditEntry[]>(allCredits());
  useEffect(() => onCredits(() => setSeen(allCredits())), []);
  // Photos hosted on the site are always listed, even if not yet viewed.
  const hosted: CreditEntry[] = [...city.places, ...(city.festivals ?? []), ...city.venues].flatMap((p) => (p.images ?? []).map((i) => ({ subject: i.caption ? `${p.name} — ${i.caption}` : p.name, credit: i.credit, license: i.license, pageUrl: i.pageUrl, src: i.src })));
  const rows = [...new Map([...hosted, ...seen].map((r) => [r.src, r])).values()];
  return (
    <Sheet onClose={onClose} label="Photo credits">
      <div className="sheet-body">
        <p className="eyebrow">Photo credits</p>
        <h2 className="title">Thank you to the photographers.</h2>
        <p className="small" style={{ color: 'var(--text-2)' }}>MoliCycling uses photos shared under free licences on Wikimedia Commons and, where noted, photos used with permission. Each is listed with its author, licence and source.</p>
        <ul className="credits-list">
          {rows.map((r) => (
            <li key={r.src}>
              <span className="credits-subject">{r.subject || 'Photo'}</span>
              <span className="credits-meta">
                © {r.credit} · {r.license}
                {safeCreditUrl(r.pageUrl) && <> · <a href={r.pageUrl} target="_blank" rel="noreferrer">source</a></>}
              </span>
            </li>
          ))}
        </ul>
        {rows.length === 0 && <p className="small">Photos you view are listed here as they load.</p>}
      </div>
    </Sheet>
  );
}
