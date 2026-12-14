# MoliCycling

**Molise, Italy, by bike.** A spin-off of MoliPoli with a cycle-tourism focus: curated **road** and **MTB** rides (switch at the top of the Ride section, or link straight to `?ride=mtb`), plus Molise's sights, food, festivals and Top 5, where every booking button goes to the venue's **Google** listing (Google reviews, Reserve/Book) or Google Hotels.

```bash
npm install
npm run dev          # http://localhost:5173
npm test             # unit tests
npm run build        # production build -> dist/
```

## Editing content (no code needed)
| What | File |
|---|---|
| Trails (road & MTB): name, km, climbing, time, difficulty, Komoot / Strava links | `src/content/trails.json` |
| Site name, wordmark, default Road/MTB tab, Google search phrases | `src/config.json` |
| Sights, restaurants, festivals, Top 5, Pentriatur partner | `src/content/molise.ts` |

Trail figures are copied from each route's public Komoot page (accessed 14 Dec 2026). Strava segment pages need a login, so no Strava links are filled in yet: add a `"strava": "https://www.strava.com/segments/..."` field to any trail and a "View on Strava" button appears.

Booking uses plain Google Maps / Google Travel links, so no API key and no cost. To show Google ratings and review text on the site itself, add a Google Places API key behind a Vercel function (not built).

## Deploy (Vercel)
Live: **https://moli-cycling.vercel.app**

Share-card links (`og:image`, `og:url`, canonical) are absolute. They come from Vercel's `VERCEL_PROJECT_PRODUCTION_URL` at build time, so they follow a custom domain automatically; set `SITE_URL` to override.

Import this repo at vercel.com/new. `vercel.json` sets the Vite build (`npm run build` → `dist/`), long-term caching for hashed assets, and security headers. No environment variables are required. To enable live event listings at build time, optionally set `VITE_TICKETMASTER_KEY`; it is exposed to the browser, so proxy it for production. Every push to `main` redeploys automatically.

## Design system (apple.com-inspired)
- **Two-tier sticky nav**: a 44px translucent global bar (`saturate(180%) blur(20px)`), plus a local bar with the city name, section links and one pill CTA ("Plan my day").
- **Type**: system SF Pro stack. Display sizes 56–96px with tight tracking, grey subheads (`#6e6e73`), and an eyebrow → headline → subhead → CTA hierarchy.
- **Colour**: `#1d1d1f` on white / `#f5f5f7` bands, alternating with full-bleed black sections for nightlife and Tonight. One action blue (`#0071e3`). Full dark mode.
- **Patterns**: full-bleed hero, icon chapter nav, 2-up promo tiles, snap-scrolling galleries with paddles, segmented controls, modal sheets, scroll reveals (all respect `prefers-reduced-motion`).

## Content and data: reliability first
| Layer | Source | Freshness | Notes |
|---|---|---|---|
| Editor's picks | `src/content/<city>.ts` | `reviewed` date per city | Human-curated. The UI badges them and shows the review date. |
| Weather, sunset | Open-Meteo | 10 min | Free, no key. Drives the rain-aware day plan. |
| Places + opening hours | OpenStreetMap (Overpass, 2 mirrors) | 6 h cache | Ranked by data richness (hours, website, Wikidata). |
| Photos + summaries | Wikipedia / Commons | 7 days | Licensed images; credit is shown. |
| Live events | Ticketmaster Discovery (key) | polled every 5 min | Provider interface in `src/data/events.ts`. |
| Cinema / theatre programmes | Official venue sites | live | Linked, never copied, so times are never wrong. |

Every fetch has a timeout, falls back to the next mirror, and keeps a stale-while-revalidate copy in `localStorage`, so the app keeps working on bad hotel Wi-Fi. "Open now" is evaluated in the **city's** timezone, not the phone's.

## Region mode (Molise)
A guide with `kind: 'region'` behaves differently from a city:
- **Base towns** (Campobasso, Termoli, Isernia, Agnone). "Near me" and the day plan centre on the chosen base, or on GPS when the visitor is in the region.
- **Driving times** instead of walking times (~50 km/h average on Apennine roads). Day plans stay within ~45 km of the base and skip full-day trips (Tremiti) and out-of-season entries (summer beach clubs).
- **Festivals & traditions**: a calendar of recurring events, with dates computed for the next occurrence, including Easter-relative ones (Carnival, Corpus Domini). Moving dates are labelled "date varies" and tell visitors to confirm with the comune.
- **Per-guide copy**, so a quiet rural region isn't sold like a party city.

## Nature & cycling
- **Wild by nature**: a full-bleed band near the top makes the case for low industrialisation and intact landscape. Every figure is defensible: density ≈65/km² (≈290k people on ≈4,460 km², about a third of the Italian average); mountains over half the region; part of the Abruzzo, Lazio & Molise National Park plus a UNESCO biosphere reserve; hundreds of km of tratturi versus a short coastal motorway. The copy names the Termoli industrial area rather than claiming "no industry".
- **Molise — Cycling Paradise**: six routes from Isernia (`cycling` in `molise.ts`). Each has a mini route map, difficulty, ≈distance (towns along the way × 1.35 for winding roads), high point from town altitudes, linked stops, and an "Open in Google Maps (cycling)" button for the exact route and climbing.
- **Capracotta climb photos**: the strip only shows Commons photos whose titles mention cycling (ciclismo/cycling/bici/Giro…), captioned "Riders on the climb". If none exist it shows Capracotta landscapes, captioned as such. It never presents a landscape as athletes.

## Sources
- **No links to Wikipedia** anywhere on the site, and no Wikipedia text is shown. Wikipedia is only used behind the scenes to find a page's lead photo. Photo credits name the author and licence, and link only to the Commons file page (`safeCreditUrl`).
- **turismoinmolise.com** (© Turismo in Molise) was used as research for Acquaviva d'Isernia: history, sights, La Focata and food, all rewritten. The article is linked from the entry. Its photos are not reused without permission.
- **visitmolise.eu**, the official tourism portal of Regione Molise (Assessorato al Turismo), is used as background research only. Its text and images are © Regione Molise and are not copied. Entries it corroborates link to the relevant portal page (`ref`), and its tourist-office contacts are shown in "Know before you go". MoliCycling is an independent guide and does not use the Region's logo or branding unless authorised.

## Brand
An original MoliCycling mark (`src/components/Logo.tsx`, rendered assets in `public/`):
- **Mark:** an "M" drawn as two Apennine peaks, the Adriatic as a wave beneath, and a magenta sun over the peaks (a "you are here" pin, after *Il Molise Esiste*).
- **Wordmark:** "Moli" in white, "Poli" in magenta.
- **Assets:** `favicon.svg`, `favicon-32.png`, `apple-touch-icon.png`, `icon-192/512.png` (maskable), `site.webmanifest`, `og-image.png` (1200×630 share card), and `brand/molicycling-logo.{svg,png}` / `brand/molicycling-mark.svg`. Regenerate with `node e2e/brand.mjs`.

## Visual system
- **Always-black theme**: black background, white and grey text, one magenta accent. Magenta text `#ff4fd8` on black has 7.4:1 contrast; white on magenta buttons `#cc00a3` has 5.1:1 (WCAG AA).
- **Real photographs only** (`src/data/photos.ts`). Each item resolves its photo in this order:
  1. `photo: "File:…"`: an exact Wikimedia Commons file chosen by an editor (most reliable, so prefer this before launch);
  2. `wiki`: the Wikipedia article's lead image (English, then Italian for small comuni);
  3. a Commons search for `photo` (free text) or the item's name + area. This keeps JPEG landscape photos ≥900 px wide and rejects maps, coats of arms, logos and diagrams.

  Every photo shows its author and licence, linked to the Commons file page. While a photo loads, the slot shows a dark shimmer, never a drawing.
- **Hero slideshow**: crossfading Ken Burns photos from `hero.slides`; stays still under reduced motion.
- **Illustrated region map** (`RegionMap`): the Molise outline from svg-maps (CC BY 4.0), with a Mercator projection calibrated to within ~0.3 px. It shows colour-coded pins, festival markers, base towns (tap one to switch base) and a 45 km day-trip ring.
- **Facts band** and **When to go** calendar.

## Adding a city or region
Copy `src/content/molise.ts` (region) or `src/content/lisbon.ts` (city), then register it in `src/content/cities.ts`. The first entry is the default guide. Any other city still works as a live-only guide built from open data (use the search in the nav).

## Before launch (not done yet)
0. **Pin exact photos.** The Commons search finds a real photo for every entry, but it can pick an unrepresentative shot. Before launch, an editor should choose one file per entry and set `photo: "File:…"`.
1. **Verify the Molise seed on the ground** (≈50 entries). Every entry carries a visible "Draft" note until an editor checks it. Coordinates are approximate, and museum hours were deliberately left blank rather than guessed. Festival dates marked `confirm` need the current year's date from each comune. Remove the DRAFT note in `molise.ts` once that's done. (The Lisbon seed needs the same pass.)
2. **Local event feeds for Italy.** Ticketmaster coverage in Molise is thin. Better sources: the Regione Molise / comuni event calendars, TicketOne (partnership needed), Teatro Savoia's programme, and cinema showtimes from a licensed API. Each plugs in as an `EventFeed` provider.
3. **Italian translation**: the content is in English for international visitors. Add IT (and DE, which is big for Italian rural tourism) via i18n.
4. **Proxy keyed APIs** (Ticketmaster, and any showtimes API) through an edge function, so keys aren't shipped to browsers.
5. **Cinema showtimes**: there is no free, open showtimes API. License MovieGlu or International Showtimes and add it as an `EventFeed` provider. Alternatively, partner with venues or the city tourism board for a feed (many publish an open-data agenda).
6. Add a CMS (Sanity/Contentful) for editors, plus analytics and PWA/offline install. Offline matters in the Molise mountains.
