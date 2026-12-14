import type { Town } from '../types';
import { usePhoto } from '../hooks';
import { RealPhoto } from './RealPhoto';
import { Sheet } from './Sheet';

/** Real photo of a base town (from its Wikipedia lead image / Commons), never a drawing. */
function TownPhoto({ town, size = 'thumb', eager = false }: { town: Town; size?: 'thumb' | 'src'; eager?: boolean }) {
  const { photo, ref } = usePhoto({ wiki: town.name, name: town.name, photo: `${town.name} panorama || ${town.name}` }, eager);
  return <div ref={ref as never} className="media-stack town-photo"><RealPhoto photo={photo} alt={town.name} size={size} sizes="(max-width: 734px) 90vw, 360px" label={town.name} /></div>;
}

/** Inline base chooser (Near me, Plan my day): segmented control + photo of the chosen town. */
export function BasePicker({ towns, current, onPick }: { towns: Town[]; current?: string; onPick: (t: Town) => void }) {
  const chosen = towns.find((t) => t.name === current);
  return (
    <div className="base-picker">
      <div>
        <p className="caption" style={{ margin: '0 0 8px' }}>Your base</p>
        <div className="segmented" role="group" aria-label="Base town">
          {towns.map((t) => <button key={t.name} aria-pressed={current === t.name} onClick={() => onPick(t)}>{t.name}</button>)}
        </div>
        {chosen && <p className="small base-blurb">{chosen.blurb}</p>}
      </div>
      {chosen && <div className="base-picker-photo"><TownPhoto town={chosen} eager /></div>}
    </div>
  );
}

/** "Where's your base?" sheet opened from the top bar: a photo card per town. */
export function BaseSheet({ towns, current, onPick, onClose }: { towns: Town[]; current?: string; onPick: (t: Town) => void; onClose: () => void }) {
  return (
    <Sheet onClose={onClose} label="Choose your base">
      <div className="sheet-body">
        <p className="eyebrow">Where’s your base?</p>
        <h2 className="title">Pick the town you’re staying in.</h2>
        <p className="small" style={{ color: 'var(--text-2)' }}>“Near me”, the day plan and the map’s day-trip ring all centre on your base.</p>
        <div className="base-grid">
          {towns.map((t) => (
            <button key={t.name} className={`base-card ${current === t.name ? 'on' : ''}`} onClick={() => { onPick(t); onClose(); }} aria-pressed={current === t.name}>
              <TownPhoto town={t} eager />
              <span className="base-card-body"><strong>{t.name}{current === t.name ? ' ✓' : ''}</strong><em>{t.blurb}</em></span>
            </button>
          ))}
        </div>
      </div>
    </Sheet>
  );
}
