#!/usr/bin/env node
// Screenshot a run with news billboards forced into view (organic ones are rare/random).
// CHROME=... BASE=http://localhost:5203/ node tools/qa/news-shot.mjs shots/news_demo "?auto=1&news=demo" [offline]
import { chromium } from 'playwright';
const [, , out = 'shots/news', qs = '?auto=1&news=demo', mode = ''] = process.argv;
const browser = await chromium.launch({ executablePath: process.env.CHROME, args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--no-sandbox', '--ignore-gpu-blocklist'] });
const page = await browser.newPage({ viewport: { width: 450, height: 800 }, deviceScaleFactor: 1, hasTouch: true, isMobile: true });
if (mode === 'offline') await page.route(/^https?:\/\/(?!localhost|127\.0\.0\.1)/, (r) => r.abort());
page.on('pageerror', (e) => console.log('PAGEERROR', e.message));
await page.goto((process.env.BASE || 'http://localhost:5173/') + qs);
await page.waitForFunction(() => window.__ready === true, null, { timeout: 60000 });
await page.evaluate(() => {
  const g = window.__game, z = g.player.z;
  g.track._decor('billboard_0', 10.5, 0, z - 22, -0.35);
  g.track._decor('billboard_2', -10.5, 0, z - 38, 0.35);
  g.track._decor('billboard_1', 10.5, 0, z - 58, -0.35);
});
await page.waitForTimeout(700);
await page.screenshot({ path: out + '.png' });
console.log('saved', out + '.png', await page.evaluate(() => JSON.stringify({ src: window.__game.news.state.source, slots: window.__game.newsBoards.slotText.slice(0, 3), dist: window.__game.distance })));
await browser.close();
