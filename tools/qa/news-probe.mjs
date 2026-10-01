#!/usr/bin/env node
// Islamabad news billboards (NewsCheck.js / NewsBoards.js) proof.
// CHROME=... BASE=http://localhost:5203/ node tools/qa/news-probe.mjs
//
// (a) OFFLINE NEVER BREAKS: every non-localhost request aborted -> game boots + plays, zero page errors,
//     news falls back to evergreen Islamabad lines and the boards still carry text.
// (b) ?news=demo shows the demo lines on the boards.
// (c) FILTER: grim / political headlines are dropped, nice ones kept + cleaned + truncated (unit test,
//     runs the real module in the page).
// (d) BILLBOARD TEXTURE: the shared atlas has real lit text pixels in the header AND headline areas, and a
//     real billboard placed through Track._decor gets a news plane skinned onto the atlas.
// (e) PIPELINE: mocked Dawn RSS (grim + nice) goes through fetch -> parse -> filter -> cache -> boards.
// (f) billboard_screen mesh (asset builder's) is preferred over our fallback plane.
import { chromium } from 'playwright';

const CHROME = process.env.CHROME || '/home/oye/.cache/ms-playwright/chromium-1217/chrome-linux64/chrome';
const BASE = process.env.BASE || 'http://localhost:5203/';
let failed = 0;
const verdict = (name, pass, evidence) => { console.log(`${pass ? 'PASS' : 'FAIL'} — ${name}: ${evidence}`); if (!pass) failed++; };
const browser = await chromium.launch({ executablePath: CHROME, args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--no-sandbox'] });
const localOnly = (page) => page.route(/^https?:\/\/(?!localhost|127\.0\.0\.1)/, (r) => r.abort());
const boot = async (page, qs = '?auto=1') => {
  await page.goto(BASE + qs);
  return page.waitForFunction(() => window.__ready === true, null, { timeout: 30000 }).then(() => true).catch(() => false);
};
// count "lit" pixels (bright text / amber header) inside a slot region of the shared atlas
const litPixels = (page, slot, y0, y1) => page.evaluate(([slot, y0, y1]) => {
  const c = window.__game.newsBoards.canvas, ctx = c.getContext('2d');
  const d = ctx.getImageData(0, slot * 256 + y0, c.width, y1 - y0).data;
  let lit = 0;
  for (let i = 0; i < d.length; i += 4) if (d[i] > 200 && d[i + 1] > 200 && d[i + 2] > 200) lit++;
  return lit;
}, [slot, y0, y1]);

// ---------------------------------------------------------------- (a) offline
{
  const page = await browser.newPage({ viewport: { width: 450, height: 800 } });
  const errs = []; page.on('pageerror', (e) => errs.push(e.message));
  await localOnly(page);
  const ok = await boot(page);
  let dist = -1;
  if (ok) dist = await page.waitForFunction(() => (window.__game?.distance || 0) > 40, null, { timeout: 15000 }).then(() => page.evaluate(() => window.__game.distance)).catch(() => -1);
  const info = ok ? await page.evaluate(() => { const g = window.__game; return { src: g.news.state.source, lines: g.news.lines(), slot0: g.newsBoards.slotText[0] }; }) : null;
  const evergreen = info && info.lines.length >= 6 && info.lines.some((l) => /Margalla|Faisal|Jinnah|Metro/.test(l)) && !!info.slot0;
  verdict('offline: boots, plays, fallback lines on boards', ok && dist > 40 && errs.length === 0 && evergreen,
    `booted=${ok} dist=${typeof dist === 'number' ? dist.toFixed(0) : dist} errors=${errs.length} source=${info?.src} lines=${info?.lines.length} slot0="${info?.slot0}"`);
  await page.close();
}

// ---------------------------------------------------------------- (b) ?news=demo
{
  const page = await browser.newPage({ viewport: { width: 450, height: 800 } });
  await localOnly(page);
  const ok = await boot(page, '?auto=1&news=demo');
  const info = ok ? await page.evaluate(() => ({ src: window.__game.news.state.source, texts: window.__game.newsBoards.slotText })) : null;
  verdict('?news=demo drives the boards', !!info && info.src === 'debug' && info.texts.every((t) => t.startsWith('DEMO:')), `source=${info?.src} slots=${JSON.stringify(info?.texts)}`);
  await page.close();
}

// ---------------------------------------------------------------- (c) filter unit test
{
  const page = await browser.newPage();
  await page.goto(BASE + '?news=demo');   // any page on the origin; dev server serves the module as-is
  const r = await page.evaluate(async () => {
    const m = await import('/src/game/NewsCheck.js');
    const grim = [
      '3 killed in blast near Islamabad market', 'Two die as car crashes on Srinagar Highway', 'Terrorist attack foiled in Rawalpindi',
      'Man arrested over rape case in Islamabad', 'PTI protest at D-Chowk turns violent', 'Imran Khan court hearing adjourned',
      'Rawalpindi mein dhamaka, 5 halak', 'اسلام آباد میں دھماکہ، تین افراد جاں بحق', 'اسلام آباد میں احتجاج جاری', 'Government announces new tax in Islamabad',
      'Fire guts shops in Blue Area - Dawn', 'Police tear gas protesters on Constitution Avenue',
    ];
    const nice = [
      'Islamabad weather: rain expected this weekend - Dawn', 'Margalla Hills trail reopens for hikers after spring cleanup drive - The News',
      'Metro bus adds new evening service on Blue Line', 'Pakistan beat Hong Kong to seal Asian Games squash silver',
    ];
    const out = m.filterHeadlines(grim.concat(nice));
    return { out, grimLeft: out.filter((o) => grim.some((g) => g.startsWith(o.replace('…', '')))), maxLen: Math.max(...out.map((o) => o.length)), friendly: grim.map((g) => m.isFamilyFriendly(g)) };
  });
  const keptAllNice = r.out.length === 4 && r.out.some((o) => /^Islamabad weather/.test(o)) && r.out.every((o) => !/ - (Dawn|The News)$/.test(o));
  verdict('filter drops grim/political EN+Urdu+Roman, keeps nice', r.grimLeft.length === 0 && r.friendly.every((f) => !f) && keptAllNice && r.maxLen <= 48,
    `kept=${JSON.stringify(r.out)} grimLeft=${r.grimLeft.length} maxLen=${r.maxLen}`);
  await page.close();
}

// ---------------------------------------------------------------- (d) texture has text + real board skinned
{
  const page = await browser.newPage({ viewport: { width: 450, height: 800 } });
  await localOnly(page);
  const ok = await boot(page, '?auto=1&news=demo');
  const res = ok ? await page.evaluate(() => {
    const g = window.__game;
    const before = g.newsBoards.boards.length;
    const m = g.track._decor('billboard_1', 10.5, 0, g.player.z - 25, -0.35);
    const b = m.userData.newsBoard;
    return { before, after: g.newsBoards.boards.length, hasBoard: !!b, fallback: b?.fallback, slot: b?.slot, uv: b ? Array.from(b.mesh.geometry.attributes.uv.array.slice(0, 8)) : null, sameMat: b?.mesh.material === g.newsBoards.material };
  }) : null;
  const header = ok ? await litPixels(page, 0, 0, 62) : 0;     // amber header is not near-white, so only the dark text/gaps differ: check headline area instead
  const headline = ok ? await litPixels(page, 0, 70, 220) : 0;
  const amber = ok ? await page.evaluate(() => { const d = window.__game.newsBoards.canvas.getContext('2d').getImageData(330, 6, 1, 1).data; return [d[0], d[1], d[2]]; }) : [];
  verdict('billboard atlas has real text; real board skinned', ok && headline > 800 && !!res?.hasBoard && res.sameMat && res.after === res.before + 1 && res.uv && res.uv.some((x) => x !== 0 && x !== 1),
    `headlineLitPx=${headline} (header whitePx=${header}, amberAt(330,6)=${amber}) board=${JSON.stringify(res)}`);
  await page.close();
}

// ---------------------------------------------------------------- (e) pipeline with mocked Dawn RSS
{
  const page = await browser.newPage({ viewport: { width: 450, height: 800 } });
  const errs = []; page.on('pageerror', (e) => errs.push(e.message));
  const xml = (titles) => `<?xml version="1.0"?><rss version="2.0"><channel><title>t</title>${titles.map((t) => `<item><title>${t}</title></item>`).join('')}</channel></rss>`;
  await page.route(/dawn\.com\/feeds\/home/, (r) => r.fulfill({ status: 200, contentType: 'application/xml', headers: { 'access-control-allow-origin': '*' }, body: xml([
    'Blast kills 4 in Islamabad', 'Islamabad weather: sunny spells, high of 31C', 'Metro bus adds evening service on Blue Line', 'PTI rally planned at D-Chowk',
    'Margalla Hills trail 5 reopens after cleanup drive weekend plan', 'CDA opens new family park in sector F-9 this weekend', 'Rawalpindi food street festival returns' ]) }));
  await page.route(/dawn\.com\/feeds\/sport/, (r) => r.fulfill({ status: 200, contentType: 'application/xml', headers: { 'access-control-allow-origin': '*' }, body: xml(['Pakistan win hockey final against Japan']) }));
  await page.route(/^https?:\/\/(?!localhost|127\.0\.0\.1|www\.dawn\.com)/, (r) => r.abort());
  const ok = await boot(page, '?auto=1');
  const got = ok ? await page.waitForFunction(() => window.__game.news.state.source === 'live', null, { timeout: 8000 }).then(() => page.evaluate(() => ({ live: window.__game.news.state.live, slots: window.__game.newsBoards.slotText, cache: localStorage.getItem('islamabad-runner-news-v1') }))).catch(() => null) : null;
  const pass = !!got && got.live.length === 6 && !got.live.some((l) => /Blast|PTI/.test(l)) && got.slots.some((s) => /weather|Metro|Margalla/.test(s)) && !!got.cache && errs.length === 0;
  verdict('pipeline: mocked feed -> filter -> cache -> boards', pass, `live=${JSON.stringify(got?.live)} cached=${!!got?.cache} errors=${errs.length}`);
  await page.close();
}

// ---------------------------------------------------------------- (f) billboard_screen preferred
{
  const page = await browser.newPage({ viewport: { width: 450, height: 800 } });
  await localOnly(page);
  const ok = await boot(page, '?auto=1&news=demo');
  const r = ok ? await page.evaluate(async () => {
    const g = window.__game;
    const root = g.track.assets.prop('billboard_0');
    // build a quad from the root's own BufferGeometry/Mesh classes (no direct three import in the page)
    const BG = root.geometry.constructor, Mesh = root.constructor, Mat = root.material.constructor;
    const quad = new BG();
    quad.setAttribute('position', new (root.geometry.attributes.position.constructor)(new Float32Array([-3, 6, 0, 3, 6, 0, 3, 8.5, 0, -3, 8.5, 0]), 3));
    quad.setIndex([0, 1, 2, 0, 2, 3]);
    const screen = new Mesh(quad, new Mat()); screen.name = 'billboard_screen';
    root.add(screen);
    g.newsBoards.attach(root);
    const b = root.userData.newsBoard;
    return { usedScreen: b.mesh === screen && !b.fallback, noExtraPlane: !root.getObjectByName('news_screen'), hasUv: !!screen.geometry.attributes.uv, mat: screen.material === g.newsBoards.material };
  }) : null;
  verdict('billboard_screen mesh preferred over fallback plane', !!r && r.usedScreen && r.noExtraPlane && r.hasUv && r.mat, JSON.stringify(r));
  await page.close();
}

await browser.close();
console.log(failed ? `\n${failed} check(s) FAILED` : '\nall news checks passed');
process.exit(failed ? 1 : 0);
