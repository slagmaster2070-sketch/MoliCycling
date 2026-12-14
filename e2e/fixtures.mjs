// Realistic API fixtures so the UI can be exercised without network access.
const now = Date.now();
const iso = (h) => new Date(now + h * 3600e3).toISOString().slice(0, 19) + 'Z';
export const weather = { current: { temperature_2m: 18.4, weather_code: 1, is_day: 1, precipitation: 0 },
  daily: { temperature_2m_max: [20.1], temperature_2m_min: [13.2], precipitation_probability_max: [10], sunrise: ['2026-11-14T07:27'], sunset: ['2026-11-14T17:23'] } };
const el = (id, lat, lon, tags) => ({ type: 'node', id, lat, lon, tags });
// Coordinates are offsets from the query centre, so fixtures work for any guide.
export const overpassAround = (lat, lon) => ({ elements: [
  el(1, 38.7105, -9.1420, { amenity: 'restaurant', name: 'Trattoria del Borgo', cuisine: 'portuguese', opening_hours: 'Mo-Sa 12:00-23:30', website: 'x', 'addr:street': 'Rua das Flores' }),
  el(2, 38.7118, -9.1401, { amenity: 'cafe', name: 'Bar Centrale', opening_hours: 'Mo-Su 08:00-24:00', wikidata: 'Q1', website: 'x', 'addr:street': 'Rua Garrett' }),
  el(3, 38.7131, -9.1452, { amenity: 'bar', name: 'Enoteca della Piazza', opening_hours: 'Mo-Su 18:00-02:00', website: 'x', wikidata: 'Q2' }),
  el(4, 38.7090, -9.1440, { amenity: 'bar', name: 'Birreria del Corso', opening_hours: 'Mo-Su 12:00-02:00', website: 'x' }),
  el(5, 38.7078, -9.1452, { amenity: 'nightclub', name: 'Club Notte', opening_hours: 'Th-Sa 23:00-06:00', website: 'x' }),
  el(6, 38.7160, -9.1390, { amenity: 'restaurant', name: 'Osteria del Castello', cuisine: 'portuguese;seafood', opening_hours: 'Mo-Sa 12:00-16:00', website: 'x', wikidata: 'Q3' }),
  el(7, 38.7125, -9.1395, { amenity: 'cinema', name: 'Cinema Teatro Centrale', website: 'https://example.org', opening_hours: 'Mo-Su 13:00-24:00' }),
  el(8, 38.7100, -9.1360, { tourism: 'museum', name: 'Museo Civico', opening_hours: 'Tu-Su 10:00-18:00', wikidata: 'Q4', website: 'x' }),
].map((e) => ({ ...e, lat: lat + (e.lat - 38.7118), lon: lon + (e.lon - -9.1401) })) });
export const tm = { _embedded: { events: [
  ['Fado ao Vivo', 'Music', 'World', 2, 'Clube de Fado', 18], ['Hamlet', 'Arts & Theatre', 'Theatre', 3, 'Teatro Nacional D. Maria II', 15],
  ['Stand-up Night', 'Arts & Theatre', 'Comedy', 4, 'Teatro Tivoli BBVA', 22], ['Orquestra Gulbenkian', 'Music', 'Classical', 26, 'Grande Auditório Gulbenkian', 25],
  ['Benfica v Porto', 'Sports', 'Football', 28, 'Estádio da Luz', 40],
].map(([name, seg, genre, h, venue, price], i) => ({ id: 'e' + i, name, url: 'https://example.org', dates: { start: { dateTime: iso(h), localDate: '2026-11-14' } },
  classifications: [{ segment: { name: seg }, genre: { name: genre } }], priceRanges: [{ min: price, currency: 'EUR' }],
  _embedded: { venues: [{ name: venue, location: { latitude: '38.715', longitude: '-9.14' } }] } })) } };
export const summary = (t) => ({ title: t, extract: `${t} is one of the city's best-known landmarks.`, content_urls: { desktop: { page: 'https://en.wikipedia.org/wiki/' + t } } });
export const geo = { results: [{ id: 1, name: 'Porto', country: 'Portugal', admin1: 'Porto', latitude: 41.15, longitude: -8.61, timezone: 'Europe/Lisbon', feature_code: 'PPLA' }] };
