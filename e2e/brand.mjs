// Renders brand assets from the canonical mark geometry. Run: node e2e/brand.mjs
import { createRequire } from 'node:module';
import fs from 'node:fs';
const { chromium } = createRequire(import.meta.url)('playwright');
const P = 'M9 47 L23.5 21.5 L32 35 L40.5 21.5 L55 47', W = 'M11 55.5 q5.25 -4 10.5 0 t10.5 0 t10.5 0 t10.5 0', M = '#ff4fd8';
const mark = (tile, pad = 0) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${-pad} ${-pad} ${64 + 2 * pad} ${64 + 2 * pad}">${tile ? `<rect x="${-pad}" y="${-pad}" width="${64 + 2 * pad}" height="${64 + 2 * pad}" rx="${tile === 'round' ? 14 + pad : 0}" fill="#000"/>` : ''}<path d="${P}" fill="none" stroke="#fff" stroke-width="5.5" stroke-linecap="round" stroke-linejoin="round"/><path d="${W}" fill="none" stroke="#fff" stroke-opacity=".55" stroke-width="3" stroke-linecap="round"/><circle cx="49" cy="13.5" r="5.5" fill="${M}"/></svg>`;
fs.writeFileSync('public/favicon.svg', mark('round'));
fs.writeFileSync('public/brand/molicycling-mark.svg', mark(false));
const font = `-apple-system, BlinkMacSystemFont, 'SF Pro Display', 'Helvetica Neue', Helvetica, Arial, sans-serif`;
const lockup = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 252 72"><rect width="252" height="72" fill="#000"/><g transform="translate(4 4)">${mark(false).replace(/^<svg[^>]*>|<\/svg>$/g, '')}</g><text x="80" y="49" font-family="${font.replace(/'/g, '')}" font-size="40" font-weight="700" letter-spacing="-0.8" fill="#fff">Moli<tspan fill="${M}">Poli</tspan></text></svg>`;
fs.writeFileSync('public/brand/molicycling-logo.svg', lockup);
const b = await chromium.launch(); const page = await b.newPage();
async function png(svg, w, h, out, bg = 'transparent') {
  await page.setViewportSize({ width: w, height: h });
  await page.setContent(`<html><body style="margin:0;background:${bg}">${svg.replace('<svg ', `<svg width="${w}" height="${h}" `)}</body></html>`);
  await page.screenshot({ path: out, omitBackground: bg === 'transparent' });
}
await png(mark('round'), 32, 32, 'public/favicon-32.png');
await png(mark('square', 8), 180, 180, 'public/apple-touch-icon.png');   // iOS rounds corners itself
await png(mark('square', 8), 192, 192, 'public/icon-192.png');
await png(mark('square', 14), 512, 512, 'public/icon-512.png');          // maskable safe zone
await png(lockup, 504, 144, 'public/brand/molicycling-logo.png');
// Social share card
await page.setViewportSize({ width: 1200, height: 630 });
await page.setContent(`<html><body style="margin:0;width:1200px;height:630px;background:radial-gradient(70% 80% at 80% 20%,#2a0d24 0%,#000 65%);font-family:${font};color:#fff;display:flex;flex-direction:column;justify-content:center;padding:0 96px;box-sizing:border-box">
  <div style="display:flex;align-items:center;gap:14px;margin-bottom:56px">${mark(false).replace('<svg ', '<svg width="56" height="56" ')}<span style="font-size:34px;font-weight:700;letter-spacing:-.02em">Moli<span style="color:${M}">Poli</span></span></div>
  <div style="font-size:64px;font-weight:600;letter-spacing:-.01em;line-height:1">Il Molise</div>
  <div style="font-size:190px;font-weight:800;letter-spacing:-.045em;line-height:.95;color:${M}">Esiste.</div>
  <div style="font-size:30px;color:#a1a1a6;margin-top:26px">Samnite stones. Mountain fire. The Adriatic, unhurried.</div></body></html>`);
await page.screenshot({ path: 'public/og-image.png' });
await b.close();
console.log('ok');
