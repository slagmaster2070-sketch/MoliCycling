# Security policy

MoliCycling is a static website: no accounts, no logins, no payments and no server-side code. Booking happens on Google; nothing personal is collected or stored by the site.

## Reporting a vulnerability
Please report privately through GitHub: **Security → Report a vulnerability** on this repository. Do not open a public issue. We aim to reply within 5 working days.

## What is in place
- Strict Content Security Policy (deny by default, no inline or eval script, Trusted Types), HSTS, clickjacking protection and a locked-down Permissions-Policy — see `vercel.json`; tests in `src/__tests__/security.test.ts` fail if they are weakened.
- All links and data from outside sources (OpenStreetMap, Ticketmaster, Wikimedia) are sanitised before display; only Komoot route widgets may be embedded, sandboxed.
- Dependabot updates, CI with `npm audit`, and CodeQL code scanning on every push.
