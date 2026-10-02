#!/usr/bin/env node
// Screenshot a run with news billboards forced into view (organic ones are rare/random).
//   CHROME=... BASE=http://localhost:5203/ node tools/qa/news-shot.mjs shots/news_live "?auto=1" live      # today's REAL Google News titles
//   CHROME=... BASE=http://localhost:5203/ node tools/qa/news-shot.mjs shots/news_offline "?auto=1" offline # network blocked -> evergreen
//   CHROME=... BASE=http://localhost:5203/ node tools/qa/news-shot.mjs shots/news_demo "?auto=1&news=demo"
// `live` fetches the RSS in node (a browser page is CORS-blocked) and injects it through the normal
// NewsCheck.setItems pipeline (blocklist, suffix strip, newest-first, top 10), exactly as the Android path would.
import { chromium } from 'playwright';
import { writeFileSync } from 'node:fs';
const [, , out = 'shots/news', qs = '?auto=1&news=demo', mode = ''] = process.argv;
const browser = await chromium.launch({ executablePath: process.env.CHROME, args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--no-sandbox', '--ignore-gpu-blocklist'] });
const page = await browser.newPage({ viewport: { width: 450, height: 800 }, deviceScaleFactor: 1, hasTouch: true, isMobile: true });
if (mode === 'offline' || mode === 'live') await page.route(/^https?:\/\/(?!localhost|127\.0\.0\.1)/, (r) => r.abort());
page.on('pageerror', (e) => console.log('PAGEERROR', e.message));
await page.goto((process.env.BASE || 'http://localhost:5173/') + qs);
await page.waitForFunction(() => window.__ready === true, null, { timeout: 60000 });
if (mode === 'live') {
  const feeds = ['https://news.google.com/rss/search?q=Islamabad+when:2d&hl=en-US&gl=US&ceid=US:en', 'https://news.google.com/rss/search?q=%D8%A7%D8%B3%D9%84%D8%A7%D9%85+%D8%A2%D8%A8%D8%A7%D8%AF+when:2d&hl=ur&gl=PK&ceid=PK:ur'];
  const dec = (x) => x.replace(/<!\[CDATA\[|\]\]>/g, '').replace(/&amp;/g, '&').replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&lt;/g, '<').replace(/&gt;/g, '>');
  const items = [];
  for (const u of feeds) {
    try {
      const x = await (await fetch(u)).text();
      for (const m of x.matchAll(/<item>[\s\S]*?<title>([\s\S]*?)<\/title>[\s\S]*?<pubDate>([\s\S]*?)<\/pubDate>/g)) items.push({ title: dec(m[1]), pubDate: m[2] });
    } catch (e) { console.log('feed failed', e.message); }
  }
  console.log('fetched', items.length, 'raw items');
  await page.evaluate((items) => { const g = window.__game; g.news.setItems(items); g.newsBoards.paint(); }, items);
  console.log('titles on boards:', JSON.stringify(await page.evaluate(() => window.__game.news.state.live.map((p) => p.text)), null, 1));
}
await page.evaluate(() => {
  const g = window.__game, z = g.player.z;
  g.track._decor('billboard_0', 10.5, 0, z - 22, -0.35);
  g.track._decor('billboard_2', -10.5, 0, z - 38, 0.35);
  g.track._decor('billboard_1', 10.5, 0, z - 58, -0.35);
});
await page.waitForTimeout(1200);   // let the bundled Nastaliq face load + repaint
await page.screenshot({ path: out + '.png' });
const atlas = await page.evaluate(() => window.__game.newsBoards.canvas.toDataURL('image/png'));
writeFileSync(out + '_atlas.png', Buffer.from(atlas.split(',')[1], 'base64'));
console.log('saved', out + '.png', await page.evaluate(() => JSON.stringify({ src: window.__game.news.state.source, slots: window.__game.newsBoards.slotText })));
await browser.close();
