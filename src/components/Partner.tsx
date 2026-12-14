import type { CityGuide, PartnerOffer } from '../types';
import { usePhoto } from '../hooks';
import { mapsUrl } from '../lib/geo';
import { RealPhoto } from './RealPhoto';
import { Reveal } from './ui';

/** Offers whose departure date hasn't passed yet (by calendar day). */
export function liveOffers(offers: PartnerOffer[], today: Date): PartnerOffer[] {
  const t = new Date(today.getFullYear(), today.getMonth(), today.getDate()).getTime();
  return offers
    .filter((o) => new Date(`${o.departure}T00:00:00`).getTime() >= t)
    .sort((a, b) => a.departure.localeCompare(b.departure));
}

const euro = (n: number) => new Intl.NumberFormat('en-IE', { style: 'currency', currency: 'EUR', maximumFractionDigits: 0 }).format(n);
const day = (iso: string) => new Date(`${iso}T00:00:00`).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' });

function OfferCard({ o }: { o: PartnerOffer }) {
  const { photo, ref } = usePhoto({ photo: o.photo, name: o.title });
  return (
    <article ref={ref as never} className="offer-card">
      <div className="offer-media media-stack">
        <RealPhoto photo={photo} alt={o.destination} sizes="(max-width: 734px) 82vw, 330px" />
        <span className="offer-depart">Departs {day(o.departure)}{o.departFrom ? ` · ${o.departFrom}` : ''}</span>
      </div>
      <div className="offer-body">
        <p className="offer-dest">{o.destination}</p>
        <h3>{o.title}</h3>
        <p className="offer-kind">{o.kind}</p>
        {o.priceFrom != null
          ? <p className="offer-price"><span>from</span> {euro(o.priceFrom)} <em>per person</em></p>
          : <p className="offer-price live">Live price <em>on pentriatur.com</em></p>}
      </div>
    </article>
  );
}

export function PartnerSection({ city, now }: { city: CityGuide; now: Date }) {
  const p = city.partner;
  if (!p) return null;
  const offers = liveOffers(p.offers, now);
  const quote = `mailto:${p.email}?subject=${encodeURIComponent('Richiesta preventivo (da MoliCycling)')}&body=${encodeURIComponent('Buongiorno,\n\nvorrei un preventivo per:\n- Destinazione:\n- Date:\n- Numero di persone (adulti/bambini):\n- Aeroporto di partenza:\n- Budget indicativo:\n\nGrazie!')}`;
  return (
    <section id={p.id} className="section partner">
      <Reveal className="wrap section-head">
        <div>
          <p className="eyebrow">Local partner · Isernia</p>
          <h2 className="headline">Ready for the next trip?</h2>
          <p className="subhead">{p.intro}</p>
        </div>
      </Reveal>
      <div className="wrap partner-grid">
        <div className="partner-card">
          <div className="partner-wordmark" aria-label={p.name}>
            <span style={{ color: p.brandColors[0] }}>{p.wordmark[0]}</span><span style={{ color: p.brandColors[1] }}>{p.wordmark[1]}</span>
          </div>
          <p className="partner-sub">{p.subtitle}</p>
          <p className="partner-slogan">{p.slogan}</p>
          <div className="partner-contacts">
            <a href={`tel:${p.phone.replace(/\s/g, '')}`}>{p.phone}</a>
            <a href={`mailto:${p.email}`}>{p.email}</a>
            <a href={mapsUrl(p.name, p.lat, p.lon, p.address)} target="_blank" rel="noreferrer">{p.address}</a>
          </div>
          <div className="cta-row" style={{ justifyContent: 'flex-start' }}>
            <a className="btn" href={quote}>Request a quote</a>
            <a className="btn secondary" href={p.website} target="_blank" rel="noreferrer">pentriatur.com</a>
          </div>
        </div>
        <div className="partner-services">
          {p.services.map((s) => <div key={s.title} className="tip"><h3>{s.title}</h3><p>{s.body}</p></div>)}
        </div>
      </div>
      <div className="wrap"><div className="partner-cats">{p.categories.map((c) => <span key={c} className="chip">{c}</span>)}</div></div>
      <div className="wrap">
        <h3 className="title" style={{ fontSize: 24, margin: '48px 0 16px' }}>Why book with a local agent</h3>
        <ol className="partner-reasons">{p.reasons.map((r) => <li key={r.title}><strong>{r.title}</strong><span>{r.body}</span></li>)}</ol>
      </div>
      {offers.length > 0 && <>
        <div className="wrap"><h3 className="title" style={{ fontSize: 24, margin: '48px 0 16px' }}>Current offers</h3></div>
        <div className="wrap offer-grid">{offers.map((o) => <OfferCard key={o.id} o={o} />)}</div>
      </>}
      <div className="wrap"><p className="caption" style={{ marginTop: 14 }}>{p.fineprint} Pentriatur is a MoliCycling partner. {p.legal}.</p></div>
    </section>
  );
}
