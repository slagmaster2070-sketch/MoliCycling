# MoliCycling

Molise-only cycle-tourism guide, forked from `Projects/Moli-Poli` on 2026-12-14 (MoliPoli stays separate and must not be changed from here).

- Stack: Vite + React + TypeScript, static site on Vercel. Repo: github.com/slagmaster2070-sketch/molicycling; pushes to `main` auto-deploy, so ask before pushing.
- Trails live in `src/content/trails.json`; site settings in `src/config.json`. Change content there, not in components.
- Trail figures come from public Komoot pages. Never estimate or invent km/climbing or Strava segment IDs; leave fields out instead.
- All booking goes to Google (Maps listing / Google Travel) via `src/components/BookNow.tsx`. Pentriatur stays only as the partner section.
- Run `npm test` and `npm run build` before committing.
- Security: headers and CSP live in `vercel.json` and are locked by `src/__tests__/security.test.ts`. Never add `unsafe-eval`, wildcard hosts, or new frame/script/image hosts without updating that test deliberately. Only Komoot route widgets may be framed (`komootEmbedSrc`).
