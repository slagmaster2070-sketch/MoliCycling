// Core content model. Every item carries provenance so the UI can always say
// where a fact came from and how fresh it is — reliability is a feature.

export type Category = 'see' | 'eat' | 'drink' | 'party' | 'culture';

export type Provenance =
  | { kind: 'editorial'; reviewed: string; note?: string } // curated by a human editor, ISO date
  | { kind: 'osm'; fetchedAt: number } // OpenStreetMap via Overpass
  | { kind: 'wikipedia'; fetchedAt: number }
  | { kind: 'ticketmaster'; fetchedAt: number };

export interface Place {
  id: string;
  name: string;
  category: Category;
  /** short, punchy line — one sentence */
  tagline: string;
  /** longer editorial description, optional */
  body?: string;
  lat: number;
  lon: number;
  area?: string;
  /** OSM opening_hours syntax, evaluated in the city's timezone */
  openingHours?: string;
  website?: string;
  priceLevel?: 1 | 2 | 3 | 4;
  tags?: string[];
  /** Wikipedia article title, used to fetch an image + summary live */
  wiki?: string;
  /** real photo: exact Commons "File:…" (preferred) or a Commons search phrase */
  photo?: string;
  /** photos hosted on the site (used before any search); first is the cover */
  images?: import('./data/photos').PhotoResult[];
  image?: string;
  indoor?: boolean;
  /** suggested time of day for itineraries */
  bestTime?: 'morning' | 'afternoon' | 'evening' | 'night';
  durationMin?: number;
  /** the venue's own pages: Instagram, TripAdvisor, website… */
  links?: { label: string; url: string }[];
  /** street address */
  address?: string;
  /** official page with more detail (e.g. the regional tourism portal) */
  ref?: { label: string; url: string };
  /** months (1-12) when this applies, e.g. summer-only beach clubs */
  months?: number[];
  source: Provenance;
}

export type EventKind = 'cinema' | 'theatre' | 'music' | 'comedy' | 'sport' | 'family' | 'other';

export interface CityEvent {
  id: string;
  title: string;
  kind: EventKind;
  start: string; // ISO
  venue: string;
  venueLat?: number;
  venueLon?: number;
  url?: string;
  image?: string;
  priceFrom?: string;
  source: Provenance;
}

/** A venue whose programme changes daily — we link to the official programme
 *  rather than invent listings when no live feed is configured. */
export interface Venue {
  id: string;
  name: string;
  kind: EventKind;
  area: string;
  lat: number;
  lon: number;
  programmeUrl: string;
  photo?: string;
  /** photos hosted on the site, used before any search */
  images?: import('./data/photos').PhotoResult[];
  tagline: string;
  source: Provenance;
}

/** A recurring festival or tradition. Dates are computed for the next occurrence. */
export interface Festival {
  id: string;
  name: string;
  town: string;
  lat: number;
  lon: number;
  /** human description of when, e.g. "24 December, after dark" */
  when: string;
  /** fixed date (month 1-12, day) or a date relative to Easter Sunday */
  /** fixed date, a date relative to Easter Sunday, or the last given weekday of a month (0=Sun … 5=Fri) */
  date: { month: number; day: number } | { easterOffset: number } | { lastWeekday: { month: number; weekday: number } };
  /** event photos: Commons searches tried in order, keeping only titles matching `must` */
  photos?: { queries: string[]; must: string };
  /** official / organiser links */
  links?: { label: string; url: string }[];
  /** number of days the festival runs */
  days?: number;
  tagline: string;
  body?: string;
  wiki?: string;
  /** real photo: exact Commons "File:…" or a Commons search phrase */
  photo?: string;
  /** photos hosted on the site, used before any search; first is the cover */
  images?: import('./data/photos').PhotoResult[];
  /** true when the date shifts year to year and must be confirmed with the organiser */
  confirm?: boolean;
  source: Provenance;
}

export interface Town { name: string; lat: number; lon: number; blurb: string }

export interface CityGuide {
  slug: string;
  /** a single city, or a region of towns where visitors drive between stops */
  kind: 'city' | 'region';
  name: string;
  country: string;
  timezone: string;
  lat: number;
  lon: number;
  /** headline; `accent` renders as a second, much larger magenta line (e.g. "Il Molise" / "Esiste.") */
  hero: { headline: string; accent?: string; subhead: string; wiki?: string; slides?: string[]; images?: import('./data/photos').PhotoResult[] };
  /** photo for the "The map." tile: exact Commons "File:…" or a search phrase (default: "<name> panorama") */
  mapPhoto?: string;
  /** big-number facts band */
  facts?: { value: string; label: string }[];
  /** "When to go" calendar rows */
  seasons?: { label: string; months: number[]; color: string }[];
  /** illustrated region map (paths from content/*-geo.ts) */
  map?: { view: { x: number; y: number; w: number; h: number }; outline: string; context: string[]; labels: { text: string; lat: number; lon: number; sea?: boolean }[] };
  intro: string;
  places: Place[];
  venues: Venue[];
  tips: { title: string; body: string }[];
  /** region guides: towns a visitor can base themselves in (first = default) */
  towns?: Town[];
  festivals?: Festival[];
  /** per-guide copy overrides so a quiet rural region isn't sold as Ibiza */
  copy?: Partial<Record<'seeSub' | 'eatTitle' | 'eatSub' | 'nightTitle' | 'nightSub' | 'tonightSub' | 'eatTile' | 'festivalsTitle' | 'festivalsTileTitle' | 'festivalsTileSub', string>>;
  eventsRadiusKm?: number;
  /** browse-by-theme cards; `match` is tested against each place's tags, area and category */
  themes?: { id: string; label: string; blurb: string; photo: string; match: string; ref?: string }[];
  /** "Wild by nature" band: headline facts about landscape and low industrialisation */
  nature?: { headline: string; sub: string; photo: string; stats: { value: string; label: string }[]; match: string };
  /** feature on a living tradition (e.g. the zampogna) */
  tradition?: { id: string; eyebrow: string; headline: string; sub: string; body: string; photos: { queries: string[]; must: string }; placeIds: string[]; festivalIds: string[] };
  /** cycling routes (road and MTB); data lives in content/trails.json */
  cycling?: {
    headline: string; sub: string; base: string;
    /** per-discipline copy for the Road / MTB switch */
    disciplines?: Record<Discipline, { label: string; headline: string; sub: string }>;
    tips: { title: string; body: string }[];
    /** tips that apply to one discipline only */
    disciplineTips?: Partial<Record<Discipline, { title: string; body: string }[]>>;
    routes: CyclingRoute[];
  };
  /** editorial spotlight on one place (e.g. a restaurant), shown as a feature block */
  spotlight?: { placeId: string; eyebrow: string; headline: string; sub: string; backdrop: string; backdropCaption: string; highlights: string[] };
  /** long-form brand / producer features ("Made in Molise") */
  features?: Feature[];
  /** "Top 5" rankings per category, ordered by how often each place is cited by the major guides */
  top5?: { headline: string; sub: string; method: string; categories: TopCategory[] };
  /** featured local partner (clearly labelled as a partner) */
  partner?: Partner;
  /** official tourist office */
  officialInfo?: { name: string; address: string; phones: string[]; url: string; note: string };
  /** whether this guide has editorial content or is live-data only */
  curated: boolean;
}

export type Discipline = 'road' | 'mtb';

export interface CyclingRoute {
  id: string;
  name: string;
  /** road bike or mountain bike; routes without one are road routes */
  discipline?: Discipline;
  /** published distance (km) and climbing (m), e.g. from the route's Komoot page */
  km?: number;
  climbM?: number;
  /** moving time as published, "h:mm" */
  duration?: string;
  /** surface, e.g. "Paved", "Mostly gravel & tratturo" */
  surface?: string;
  /** where the ride starts (town) */
  start?: string;
  /** public route pages: Komoot tour, Strava segment/route; leave empty rather than guess */
  komoot?: string;
  /** Komoot map widget for this route (www.komoot.com/…/embed?…); only Komoot URLs are rendered */
  komootEmbed?: string;
  strava?: string;
  /** where the published figures came from */
  sourceNote?: string;
  difficulty: 'Easy' | 'Moderate' | 'Hard' | 'Very hard';
  shape: 'loop' | 'out-and-back' | 'one-way';
  tagline: string;
  body: string;
  /** ordered road waypoints (towns); first is the start */
  waypoints: { name: string; lat: number; lon: number }[];
  /** highest town/point on the route, metres (approximate) */
  highM?: number;
  /** ids of places in the guide passed on the way */
  stops: string[];
  season: string;
  /** photo strip: Commons search, keeping only results whose title matches `must` (e.g. cycling words) */
  gallery?: { query: string; must: string; fallbackQuery: string; caption: string; fallbackCaption: string };
}

export interface PartnerOffer {
  id: string;
  destination: string;
  title: string;
  kind: string;            // e.g. "Flight + hotel · 7 nights · full board"
  /** € per person, "from"; null when the agency only quotes a live price */
  priceFrom: number | null;
  departure: string;       // ISO date; offers disappear automatically once departed
  departFrom?: string;
  photo: string;           // Commons search for a real destination photo
}

export interface Partner {
  id: string;
  name: string;
  /** brand wordmark split for two-colour rendering, e.g. ["PENTRIA", "TUR"] */
  wordmark: [string, string];
  brandColors: [string, string];
  subtitle: string;
  slogan: string;
  intro: string;
  address: string;
  lat: number;
  lon: number;
  phone: string;
  email: string;
  website: string;
  services: { title: string; body: string }[];
  offers: PartnerOffer[];
  offersAsOf: string;      // ISO date the offers were captured
  /** "why choose us" points, from the partner's own site */
  reasons: { title: string; body: string }[];
  /** holiday types the partner promotes */
  categories: string[];
  /** legal entity line */
  legal: string;
  fineprint: string;
}

export interface Feature {
  id: string;
  eyebrow: string;
  title: string;
  dek: string;
  /** big typographic mark shown when no photo is available (e.g. "1912") */
  mark: string;
  paragraphs: string[];
  timeline: { year: string; text: string }[];
  claims?: { label: string; items: string[] };
  link: { label: string; url: string };
  links?: { label: string; url: string }[];
  note?: string;
  /** hosted product/brand photos, shown whole (product shots) */
  images?: import('./data/photos').PhotoResult[];
  lat: number;
  lon: number;
  address: string;
}

export interface TopEntry {
  name: string;
  town: string;
  /** one line on why it is worth it */
  why: string;
  /** guides / awards that cite it; length drives the ranking */
  cites: string[];
  /** opens the full place sheet when the place is also in the guide */
  placeId?: string;
  /** the user's own pick rather than a guide-ranked entry */
  pick?: boolean;
  url?: string;
}
export interface TopCategory { id: string; label: string; icon: string; entries: TopEntry[] }
