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

import vercel from '../../vercel.json';
import trails from '../content/trails.json';
import { komootEmbedSrc } from '../components/Outdoors';

describe('security headers (vercel.json)', () => {
  const all = Object.fromEntries(vercel.headers.find((h) => h.source === '/(.*)')!.headers.map((h) => [h.key.toLowerCase(), h.value]));
  const csp = Object.fromEntries(all['content-security-policy'].split(';').map((d) => d.trim()).filter(Boolean).map((d) => { const [k, ...v] = d.split(/\s+/); return [k, v.join(' ')]; }));
  it('CSP: deny by default, no inline or eval script, no plugins, no base hijack', () => {
    expect(csp['default-src']).toBe("'none'");
    expect(csp['script-src']).toBe("'self'");
    expect(all['content-security-policy']).not.toMatch(/unsafe-eval|strict-dynamic|\*\s|https:\s|https:;/);
    expect(csp['object-src']).toBe("'none'");
    expect(csp['base-uri']).toBe("'none'");
    expect(csp['form-action']).toBe("'none'");
    expect(csp['frame-ancestors']).toBe("'none'");
    expect(csp['require-trusted-types-for']).toBe("'script'");
  });
  it('CSP: frames only from Komoot, images only from known hosts', () => {
    expect(csp['frame-src']).toBe('https://www.komoot.com');
    expect(csp['img-src'].split(' ').sort()).toEqual(["'self'", 'blob:', 'data:', 'https://*.ticketm.net', 'https://thumb.wikimedia.org', 'https://upload.wikimedia.org'].sort());
  });
  it('transport, framing, sniffing, referrer and cross-origin isolation headers are set', () => {
    expect(all['strict-transport-security']).toMatch(/max-age=(\d{8,}).*includeSubDomains/);
    expect(all['x-frame-options']).toBe('DENY');
    expect(all['x-content-type-options']).toBe('nosniff');
    expect(all['referrer-policy']).toBe('strict-origin-when-cross-origin');
    expect(all['cross-origin-opener-policy']).toBe('same-origin');
    expect(all['cross-origin-resource-policy']).toBe('same-site');
    for (const f of ['camera', 'microphone', 'payment', 'usb', 'browsing-topics']) expect(all['permissions-policy']).toContain(`${f}=()`);
  });
});

describe('Komoot embeds', () => {
  it('every trail embed is a valid Komoot widget for that same tour', () => {
    for (const r of trails.routes) {
      expect(komootEmbedSrc(r.komootEmbed), r.id).toBeDefined();
      expect(r.komootEmbed.startsWith(`${r.komoot}/embed?`), r.id).toBe(true);
    }
  });
  it('rejects anything that is not a Komoot embed', () => {
    for (const bad of ['javascript:alert(1)', 'http://www.komoot.com/smarttour/1/embed', 'https://evil.com/smarttour/1/embed', 'https://www.komoot.com.evil.com/smarttour/1/embed',
      'https://user:pw@www.komoot.com/smarttour/1/embed', 'https://www.komoot.com/smarttour/1', 'https://www.komoot.com/settings/embed', 'https://www.komoot.com:8443/smarttour/1/embed', undefined, '']) {
      expect(komootEmbedSrc(bad as string), String(bad)).toBeUndefined();
    }
    expect(komootEmbedSrc('https://www.komoot.com/smarttour/46351600/embed?layout=classic')).toBeDefined();
  });
});
