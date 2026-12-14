import { describe, expect, it } from 'vitest';
import { safeHref, safeHttpUrl } from '../lib/safeUrl';
import { toPlaces } from '../data/places';
import { mapTicketmaster } from '../data/events';
import { safeCreditUrl } from '../components/RealPhoto';
import { cityFromUrl, safeTimeZone } from '../App';
import { CURATED, DEFAULT_GUIDE } from '../content/cities';

describe('safeHref', () => {
  it('keeps http(s), tel and mailto links', () => {
    expect(safeHref('https://example.it/menu')).toBe('https://example.it/menu');
    expect(safeHref('http://example.it')).toBe('http://example.it/');
    expect(safeHref('tel:+390874123456')).toBe('tel:+390874123456');
    expect(safeHref('mailto:info@example.it')).toBe('mailto:info@example.it');
  });
  it('upgrades bare domains from OSM to https', () => {
    expect(safeHref('www.example.it')).toBe('https://www.example.it/');
    expect(safeHref('example.it/path')).toBe('https://example.it/path');
  });
  it('rejects script and data URLs, including obfuscated ones', () => {
    for (const bad of ['javascript:alert(1)', ' JavaScript:alert(1)', 'java\tscript:alert(1)', 'data:text/html,<script>alert(1)</script>', 'vbscript:x', 'file:///etc/passwd', '', '   ', null, undefined]) {
      expect(safeHref(bad as string)).toBeUndefined();
    }
  });
  it('safeHttpUrl only allows http(s)', () => {
    expect(safeHttpUrl('tel:123')).toBeUndefined();
    expect(safeHttpUrl('https://upload.wikimedia.org/x.jpg')).toBe('https://upload.wikimedia.org/x.jpg');
  });
});

describe('untrusted feeds are sanitised on the way in', () => {
  it('drops a javascript: website from an OSM place', () => {
    const [p] = toPlaces([{ type: 'node', id: 1, lat: 41.5, lon: 14.6, tags: { amenity: 'bar', name: 'Evil bar', website: 'javascript:alert(document.cookie)' } }], 0);
    expect(p.website).toBeUndefined();
  });
  it('drops a javascript: ticket URL and non-http images from Ticketmaster', () => {
    const [e] = mapTicketmaster([{ id: '1', name: 'Gig', url: 'javascript:alert(1)', dates: { start: { localDate: '2026-12-01' } }, images: [{ url: 'javascript:x', width: 100 }] }], 0);
    expect(e.url).toBe('');
    expect(e.image).toBeUndefined();
  });
  it('credit links must be http(s) and never Wikipedia', () => {
    expect(safeCreditUrl('javascript:alert(1)')).toBe(false);
    expect(safeCreditUrl('https://commons.wikimedia.org/wiki/File:X.jpg')).toBe(true);
  });
});

describe('shared-link parameters', () => {
  it('falls back on an invalid time zone instead of crashing', () => {
    expect(safeTimeZone('Europe/Rome')).toBe('Europe/Rome');
    expect(() => new Intl.DateTimeFormat('en', { timeZone: safeTimeZone('Not/AZone') })).not.toThrow();
    expect(safeTimeZone('Not/AZone')).not.toBe('Not/AZone');
  });
  it('ignores out-of-range coordinates and prototype keys', () => {
    expect(cityFromUrl('?name=X&lat=999&lon=0')).toBe(CURATED[DEFAULT_GUIDE]);
    expect(cityFromUrl('?city=__proto__')).toBe(CURATED[DEFAULT_GUIDE]);
    expect(cityFromUrl('?city=constructor')).toBe(CURATED[DEFAULT_GUIDE]);
  });
  it('caps the city name length from a shared link', () => {
    const g = cityFromUrl(`?name=${'A'.repeat(500)}&lat=41.5&lon=14.6&tz=Europe/Rome`);
    expect(g.name.length).toBe(80);
    expect(g.timezone).toBe('Europe/Rome');
  });
});
