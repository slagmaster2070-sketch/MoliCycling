import { defineConfig, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import { viteSingleFile } from 'vite-plugin-singlefile';

// Public site URL for absolute share-card links (Open Graph needs absolute URLs).
// On Vercel, VERCEL_PROJECT_PRODUCTION_URL is the project's production domain
// (it follows custom domains automatically). SITE_URL overrides it.
const FALLBACK_SITE = 'https://moli-cycling.vercel.app';
export function siteUrl(env: NodeJS.ProcessEnv = process.env): string {
  if (env.SITE_URL) return env.SITE_URL.replace(/\/$/, '');
  if (env.VERCEL_PROJECT_PRODUCTION_URL) return `https://${env.VERCEL_PROJECT_PRODUCTION_URL}`;
  return FALLBACK_SITE;
}

const siteMeta = (): Plugin => ({
  name: 'site-meta',
  // 'pre' so the URL is in place before Vite parses <link href> attributes
  transformIndexHtml: { order: 'pre', handler: (html) => html.replaceAll('%SITE_URL%', siteUrl()) },
});

// `npm run build:single` inlines everything into one HTML file (handy for sharing a preview).
export default defineConfig(({ mode }) => ({
  plugins: [react(), siteMeta(), ...(mode === 'single' ? [viteSingleFile()] : [])],
  build: { outDir: mode === 'single' ? 'dist-single' : 'dist' },
  test: { environment: 'jsdom' },
}));
