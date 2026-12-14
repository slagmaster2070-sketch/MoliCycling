// "Book" — every booking goes to the venue's own Google listing, where visitors read
// Google reviews and use Google's Reserve / Book buttons (offered when the venue has them).
// No API key: these are plain Google Maps / Google Travel deep links.
import config from '../config.json';

const G = config.google;

/** Google Maps search for one named venue — opens its listing with reviews, photos and Reserve/Book. */
export function googlePlaceUrl(name: string, area?: string): string {
  const q = [name, area, G.regionSuffix].filter(Boolean).join(', ');
  return `${G.mapsSearch}${encodeURIComponent(q)}`;
}

/** Google Maps search for a kind of place (e.g. "bike rental near Isernia"). */
export function googleSearchUrl(query: string): string {
  return `${G.mapsSearch}${encodeURIComponent(query)}`;
}

/** Google Hotels / Travel search — prices and direct booking for stays. */
export function googleStaysUrl(where?: string): string {
  const q = where ? `hotels in ${where}, ${G.regionSuffix}` : G.staysQuery;
  return `${G.hotelsSearch}${encodeURIComponent(q)}`;
}

/** Link-out to Google, labelled for screen readers. */
export function BookNow({ href, small, secondary, label = 'Book on Google' }: { href?: string; small?: boolean; secondary?: boolean; label?: string }) {
  return (
    <a className={`btn book-now${small ? ' small' : ''}${secondary ? ' secondary' : ''}`} href={href ?? googleStaysUrl()} target="_blank" rel="noopener" aria-label={`${label} — opens Google in a new tab`}>
      {label}
    </a>
  );
}

/** A full-width band: find a bed and a bike, booked directly through Google. */
export function BookBand({ name }: { name?: string }) {
  return (
    <section className="book-band" aria-label="Book your stay">
      <div className="wrap book-band-inner">
        <div>
          <p className="eyebrow">Ready to ride?</p>
          <h2 className="headline">{name ? `Make ${name} happen.` : 'Make it happen.'}</h2>
          <p className="subhead">Compare stays, read Google reviews and book direct, then find a bike to rent near your base.</p>
        </div>
        <div className="cta-row" style={{ justifyContent: 'flex-start' }}>
          <BookNow href={googleStaysUrl()} label="Find a stay on Google" />
          <BookNow href={googleSearchUrl(G.bikeStaysQuery)} label="Bike-friendly hotels" secondary />
          <BookNow href={googleSearchUrl(G.bikeRentalQuery)} label="Bike rental" secondary />
        </div>
      </div>
    </section>
  );
}
