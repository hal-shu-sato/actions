import { readFileSync } from 'node:fs';
import { chromium } from 'playwright-core';

const base = 'http://localhost:3000';
// /_vercel/ は Vercel の配信基盤が出すもので（Analytics など）、next start には無い。外と同じに扱う
const isApp = (url) => url.startsWith(base) && !url.startsWith(`${base}/_vercel/`);
const extra = (process.env.SMOKE_PATHS ?? '').split(/\s+/).filter(Boolean);
const { routes } = JSON.parse(readFileSync('.next/prerender-manifest.json', 'utf8'));
const paths = [
  ...Object.keys(routes).filter((p) => !p.startsWith('/_') && routes[p].routeType !== 'route'),
  ...extra,
];
if (paths.length === 0) {
  console.log('[smoke harness] no pages to visit');
  process.exit(1);
}

const browser = await chromium.launch({ channel: 'chrome' });
const context = await browser.newContext();
// CI から本番の API や WebSocket を叩かない。外の通信はアプリ側で失敗として扱われる前提
await context.route('**', (route) =>
  isApp(route.request().url()) ? route.continue() : route.abort(),
);

let failed = false;
for (const path of paths) {
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(`pageerror: ${e.message}`));
  page.on('response', (r) => {
    if (isApp(r.url()) && r.status() >= 400) errors.push(`HTTP ${r.status()} ${r.url()}`);
  });
  page.on('requestfailed', (r) => {
    if (isApp(r.url())) errors.push(`request failed: ${r.url()}`);
  });
  // console.error では落とさない。通信の失敗などをアプリが意図して出しているため
  page.on('console', (m) => m.type() === 'error' && console.log(`  (console.error) ${path}: ${m.text()}`));
  await page.goto(base + path, { waitUntil: 'load' });
  await page.waitForTimeout(2000);
  console.log(errors.length ? '[smoke] ✗' : '[smoke] ✓', path, ...errors.map((e) => `\n    ${e}`));
  failed ||= errors.length > 0;
  await page.close();
}
await browser.close();
process.exit(failed ? 1 : 0);
