import type { CityGuide, Feature as F } from '../types';
import { mapsUrl } from '../lib/geo';
import { RealPhoto } from './RealPhoto';
import { registerCredit } from '../data/credits';
import { Reveal } from './ui';

function FeatureArticle({ f }: { f: F }) {
  const img = f.images?.[0];
  return (
    <section id={f.id} className="section feature">
      <div className="wrap feature-grid">
        <div className="feature-visual media-stack">
          {f.images && f.images.length > 1
            ? <div className="feature-lineup">{f.images.map((b) => <img key={b.src} src={b.src} alt={b.caption ?? f.title} title={b.caption} loading="lazy" decoding="async" onLoad={() => registerCredit(b, b.caption ?? f.title)} />)}</div>
            : img ? <RealPhoto photo={img} alt={img.caption ?? f.title} size="src" sizes="(max-width: 860px) 90vw, 480px" />
            : <div className="feature-mark" aria-hidden><span>{f.mark}</span><em>{f.address.split(',').pop()?.trim()}</em></div>}
        </div>
        <div>
          <Reveal>
            <p className="eyebrow">{f.eyebrow}</p>
            <h2 className="headline">{f.title}</h2>
            <p className="subhead">{f.dek}</p>
          </Reveal>
          <div className="feature-body">{f.paragraphs.map((p, i) => <p key={i}>{p}</p>)}</div>
          {f.claims && (
            <div className="feature-claims"><span className="caption">{f.claims.label}</span>
              <div>{f.claims.items.map((c) => <span key={c} className="chip">{c}</span>)}</div>
            </div>
          )}
          <div className="cta-row" style={{ justifyContent: 'flex-start' }}>
            <a className="btn" href={f.link.url} target="_blank" rel="noreferrer">{f.link.label}</a>
            {f.links?.map((l) => <a key={l.url} className="btn secondary" href={l.url} target={l.url.startsWith('tel:') ? undefined : '_blank'} rel="noreferrer">{l.label}</a>)}
            <a className="btn secondary" href={mapsUrl(f.title.replace(/\.$/, ''), f.lat, f.lon, f.address)} target="_blank" rel="noreferrer">Directions</a>
          </div>
          {f.note && <p className="caption" style={{ marginTop: 12 }}>{f.note}</p>}
        </div>
      </div>
      <div className="wrap">
        <ol className="feature-timeline">{f.timeline.map((t) => <li key={t.year + t.text}><strong>{t.year}</strong><span>{t.text}</span></li>)}</ol>
      </div>
    </section>
  );
}

export function Features({ city }: { city: CityGuide }) {
  return <>{(city.features ?? []).map((f) => <FeatureArticle key={f.id} f={f} />)}</>;
}
