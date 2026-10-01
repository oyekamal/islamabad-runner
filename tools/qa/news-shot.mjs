#!/usr/bin/env node
// Screenshot a run with news billboards forced into view (organic ones are rare/random).
// CHROME=... BASE=http://localhost:5203/ node tools/qa/news-shot.mjs shots/news_demo "?auto=1&news=demo" [offline]
import { chromium } from 'playwright';
const [, , out = 'shots/news', qs = '?auto=1&news=demo', mode = ''] = process.argv;
const browser = await chromium.launch({ executablePath: process.env.CHROME, args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--no-sandbox', '--ignore-gpu-blocklist'] });
const page = await browser.newPage({ viewport: { width: 450, height: 800 }, deviceScaleFactor: 1, hasTouch: true, isMobile: true });
if (mode === 'offline' || mode === 'live') await page.route(/^https?:\/\/(?!localhost|127\.0\.0\.1)/, (r) => r.abort());
page.on('pageerror', (e) => console.log('PAGEERROR', e.message));
await page.goto((process.env.BASE || 'http://localhost:5173/') + qs);
await page.waitForFunction(() => window.__ready === true, null, { timeout: 60000 });
if (mode === 'live') await page.evaluate(() => {   // inject today's accepted fixture headlines (see news-probe) as if fetched live
  const g = window.__game;
  g.news.state = { live: [{ ur: '', en: 'Hockey League launches Oct 14' }, { ur: '', en: 'Capital Development Authority to set up 3 sports arenas' }, { ur: '', en: 'CDA steps up plantation drive' }, { ur: 'لوک ورثہ میں کتاب میلہ', en: '' }], fetchedAt: Date.now(), source: 'live' };
  g.newsBoards.paint();
});
await page.evaluate(() => {
  const g = window.__game, z = g.player.z;
  g.track._decor('billboard_0', 10.5, 0, z - 22, -0.35);
  g.track._decor('billboard_2', -10.5, 0, z - 38, 0.35);
  g.track._decor('billboard_1', 10.5, 0, z - 58, -0.35);
});
await page.waitForTimeout(700);
await page.waitForTimeout(500);   // let the bundled Nastaliq face load + repaint
await page.screenshot({ path: out + '.png' });
const atlas = await page.evaluate(() => window.__game.newsBoards.canvas.toDataURL('image/png'));
(await import('node:fs')).writeFileSync(out + '_atlas.png', Buffer.from(atlas.split(',')[1], 'base64'));
console.log('saved', out + '.png', await page.evaluate(() => JSON.stringify({ src: window.__game.news.state.source, slots: window.__game.newsBoards.slotText.slice(0, 3), dist: window.__game.distance })));
await browser.close();
