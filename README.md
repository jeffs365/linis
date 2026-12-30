# Linis

*Filipino for "clean"* — A household cleaning planner built with React, TypeScript, Tailwind CSS v4, and Capacitor 9, with optional Cloudflare Pages + D1 household sync.

> **Status:** Released as-is under GPLv3. I'm focusing my active development time on [Our Pet Care](https://ourpetcare.app), so issues and pull requests here are not actively monitored. Feel free to fork, study, and build on it.

## Features

- Pick 10, 25, or 60 minutes and get a chore list that fits your time.
- Optional household turn-taking and invite-link sync via Cloudflare Pages Functions + D1.
- "Fresh start" reset when you fall behind on overdue chores.

## Quick Start

```bash
npm install
npm run dev
```

### Scripts

```bash
npm run typecheck   # TypeScript check
npm test            # Run unit tests (node --test)
npm run build       # Production web build + bundle.zip
```

### Mobile (Capacitor 9)

Included native projects: iOS (`ios/`) and Android (`android/`)

```bash
npm run cap:sync
npm run cap:android   # Opens Android Studio
npm run cap:ios       # Opens Xcode (macOS only; run `npx cap add ios` first if not present)
```

Before shipping your own build to an app store:
- Change `appId` and `appName` in `capacitor.config.ts` (and corresponding native bundle IDs / package names).
- Replace app icons, splash screens, and legal/support URLs with your own.
- Update `src/components/` or `public/` links pointing to `jeffs.ph`.

## Optional OTA Updates

Self-hosted OTA updates are **disabled by default** in this repository so forks do not pull upstream bundles. To enable them for your own deployment, copy `.env.example` to `.env` and set `VITE_OTA_META_URL` and `VITE_OTA_BUNDLE_URL`.

## Optional Household Sync Backend

Linis works offline-first without any backend. To self-host household sync on Cloudflare Pages + D1:

1. Copy `wrangler.toml.example` to `wrangler.toml` and replace `YOUR_D1_DATABASE_ID` with your own D1 database ID.
2. Apply the SQL migrations in `migrations/`.
3. Set `VITE_LINIS_SYNC_ORIGIN` in `.env` for native builds pointing to your deployed origin.
4. Deploy with `npm run build && npx wrangler pages deploy --branch=main`.
## Project Structure

- `src/` — React application source
- `src/shared/core/` — Storage, haptics, and local notification helpers (aliased as `@jeffs/core`)
- `src/shared/ui/` — Shared mobile-first UI primitives and theme tokens (aliased as `@jeffs/ui`)
- `tests/` — Unit tests
- `site/` — Static landing/legal page assets (optional)

## License & Branding

Code is licensed under the [GNU General Public License v3.0](LICENSE).

The **Linis** name, app icons, branding assets, and `jeffs.ph` domain references are not granted as trademarks—if you redistribute a modified build, please give it your own name and icon.

---

Built by [Jeff](https://jeffs.ph) · More info: [linis.jeffs.ph](https://linis.jeffs.ph) · Actively building [Our Pet Care](https://ourpetcare.app)
