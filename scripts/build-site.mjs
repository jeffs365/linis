// Builds what linis.jeffs.ph serves into dist-site/: the landing page, the legal pages,
// and the two files the iPhone and Android apps read for updates. The app itself is not published.
// Run `npm run build:app` first; `npm run build` does both.
import { cpSync, existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';

// Paste each listing URL here once it is public. Until then the badge says "Coming soon".
const APP_STORE_URL = '';
const GOOGLE_PLAY_URL = '';

const root = resolve(import.meta.dirname, '..');
const app = resolve(root, 'dist');
const out = resolve(root, 'dist-site');

const APPLE =
  '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M18.71 19.5c-.83 1.24-1.71 2.45-3.05 2.47-1.34.03-1.77-.79-3.29-.79-1.53 0-2 .77-3.27.82-1.31.05-2.3-1.32-3.14-2.53C4.25 17 2.94 12.45 4.7 9.39c.87-1.52 2.43-2.48 4.12-2.51 1.28-.02 2.5.87 3.29.87.78 0 2.26-1.07 3.81-.91.65.03 2.47.26 3.64 1.98-.09.06-2.17 1.28-2.15 3.81.03 3.02 2.65 4.03 2.68 4.04-.03.07-.42 1.44-1.38 2.83M15.97 6.33c.68-.83 1.14-1.99 1.01-3.15-.98.04-2.17.65-2.87 1.48-.63.73-1.18 1.91-1.03 3.04 1.1.08 2.21-.56 2.89-1.37z"/></svg>';
const PLAY =
  '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="#4285F4" d="M3.609 1.814L13.792 12 3.61 22.186a.996.996 0 01-.61-.92V2.734a1 1 0 01.609-.92z"/><path fill="#34A853" d="M16.991 8.802L13.792 12 3.609 1.814a1.02 1.02 0 01.96-.112l12.422 7.1z"/><path fill="#FBBC04" d="M20.4 10.75a1.42 1.42 0 010 2.5l-3.409 1.948L13.792 12l3.199-3.198z"/><path fill="#EA4335" d="M16.991 15.198l-12.422 7.1a1.02 1.02 0 01-.96-.112L13.792 12l3.199 3.198z"/></svg>';

const badge = (url, icon, live, store) =>
  url
    ? `<a class="badge" href="${url}" target="_blank" rel="noopener">${icon}<span><small>${live}</small><b>${store}</b></span></a>`
    : `<span class="badge">${icon}<span><small>Coming soon to</small><b>${store}</b></span></span>`;
const badges =
  `<div class="badges">${badge(APP_STORE_URL, APPLE, 'Download on the', 'App Store')}` +
  `${badge(GOOGLE_PLAY_URL, PLAY, 'Get it on', 'Google Play')}</div>`;

const status = {
  both: 'Now. It’s on the App Store for iPhone and on Google Play for Android.',
  ios: 'It’s on the App Store for iPhone now. The Android app is coming to Google Play.',
  android: 'It’s on Google Play for Android now. The iPhone app is coming to the App Store.',
  none: 'It isn’t out yet. Linis is coming to the App Store and Google Play.',
}[APP_STORE_URL && GOOGLE_PLAY_URL ? 'both' : APP_STORE_URL ? 'ios' : GOOGLE_PLAY_URL ? 'android' : 'none'];

for (const file of ['ota-meta.json', 'bundle.zip']) {
  if (!existsSync(resolve(app, file))) throw new Error(`dist/${file} is missing. Run "npm run build:app" first.`);
}

rmSync(out, { recursive: true, force: true });
mkdirSync(out);
cpSync(resolve(root, 'site'), out, { recursive: true });
cpSync(resolve(root, 'public'), out, { recursive: true });
for (const file of ['ota-meta.json', 'bundle.zip']) cpSync(resolve(app, file), resolve(out, file));

const page = resolve(out, 'index.html');
writeFileSync(
  page,
  readFileSync(page, 'utf8').replaceAll('<!--STORE_BADGES-->', badges).replaceAll('<!--STORE_STATUS-->', status)
);
console.log('Built dist-site/');
