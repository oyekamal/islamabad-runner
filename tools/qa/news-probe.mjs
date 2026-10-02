#!/usr/bin/env node
// Islamabad news billboards (NewsCheck.js / NewsBoards.js) proof.
// CHROME=... BASE=http://localhost:5203/ node tools/qa/news-probe.mjs
//
// Design: like WeatherCheck, the game fetches live Islamabad headlines (Google News RSS q=Islamabad) and
// shows the TITLE on the billboards, minus the " - Source" suffix. A short whole-word blocklist of plainly
// grim words is a quiet safety net. Offline / blocked / nothing usable => evergreen bilingual sign plates.
// (a) network blocked -> boots, plays, evergreen plates, no errors
// (b) ?news=demo
// (c) mocked feed -> titles on the boards, newest first, source suffix stripped, grim titles dropped
// (d) blocklist is whole-word only (امریکہ is not مری; diesel is not die)
// (e) long titles wrap to <= 2 lines without overflow; "…" only when it genuinely cannot fit
// (f) rendering: ticker + sign plates drawn, arrow silhouette, board skinned in front of the original lettering
// (g) billboard_screen mesh (asset builder's) is preferred over the fallback plane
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

// ---------------------------------------------------------------- (a) offline
{
  const page = await browser.newPage({ viewport: { width: 450, height: 800 } });
  const errs = []; page.on('pageerror', (e) => errs.push(e.message));
  await localOnly(page);
  const ok = await boot(page);
  let dist = -1;
  if (ok) dist = await page.waitForFunction(() => (window.__game?.distance || 0) > 40, null, { timeout: 45000 }).then(() => page.evaluate(() => window.__game.distance)).catch(() => -1);
  const info = ok ? await page.evaluate(() => { const g = window.__game; return { src: g.news.state.source, lines: g.news.lines(), slot0: g.newsBoards.slotText[0] }; }) : null;
  const evergreen = info && info.src === 'none' && info.lines.length >= 6 && info.lines.every((l) => /[؀-ۿ]/.test(l.ur) && /[A-Za-z]/.test(l.en) && (l.tone === 'brown' || l.tone === 'blue')) && !!info.slot0;
  const noMetroClaim = info && !info.lines.some((l) => /رواں دواں|on the move/.test(l.ur + l.en));
  verdict('offline: boots, plays, evergreen bilingual plates on boards', ok && dist > 40 && errs.length === 0 && evergreen && noMetroClaim,
    `booted=${ok} dist=${typeof dist === 'number' ? dist.toFixed(0) : dist} errors=${errs.length} source=${info?.src} lines=${info?.lines.length} slot0="${info?.slot0}"`);
  await page.close();
}

// ---------------------------------------------------------------- (b) ?news=demo
{
  const page = await browser.newPage({ viewport: { width: 450, height: 800 } });
  await localOnly(page);
  const ok = await boot(page, '?auto=1&news=demo');
  const info = ok ? await page.evaluate(() => ({ src: window.__game.news.state.source, texts: window.__game.newsBoards.slotText })) : null;
  verdict('?news=demo drives the boards', !!info && info.src === 'debug' && info.texts.some((t) => t.startsWith('DEMO')), `source=${info?.src} slots=${JSON.stringify(info?.texts)}`);
  await page.close();
}

// ---------------------------------------------------------------- (c) mocked feed
{
  const page = await browser.newPage({ viewport: { width: 450, height: 800 } });
  const errs = []; page.on('pageerror', (e) => errs.push(e.message));
  const t = (h) => new Date(Date.now() - h * 3600e3).toUTCString();
  const items = [
    ['Older Margalla Trail 3 reopens for hikers - Dawn', 20], ['Newest CDA steps up plantation drive - | Associated Press Of Pakistan', 1], ['3 killed in blast near Islamabad market - Geo News', 2],
    ['Hockey League launches in Islamabad - The Nation (Pakistan )', 3], ['امریکہ میں نیا پارک کھلا - Jang', 4], ['اسلام آباد میں دھماکہ، تین افراد جاں بحق - جیو', 5], ['Man murdered in Rawalpindi - Dawn', 6],
    ['Book fair opens at Lok Virsa - Express Tribune - UA.NEWS', 7], ['Diesel price steady in Islamabad - Dawn', 8], ['Two die as car crashes - Dawn', 9],
    ...Array.from({ length: 12 }, (_, i) => [`Filler headline number ${i} about Islamabad parks - Dawn`, 10 + i]),
  ];
  const xml = `<?xml version="1.0"?><rss version="2.0"><channel><title>x</title>${items.map(([ti, h]) => `<item><title>${ti.replace(/&/g, '&amp;')}</title><pubDate>${t(h)}</pubDate></item>`).join('')}</channel></rss>`;
  await page.route(/^https?:\/\/(?!localhost|127\.0\.0\.1)/, (r) => (/news\.google\.com/.test(r.request().url()) ? r.fulfill({ status: 200, contentType: 'application/xml', headers: { 'access-control-allow-origin': '*' }, body: xml }) : r.abort()));
  const ok = await boot(page, '?auto=1');
  const got = ok ? await page.waitForFunction(() => window.__game.news.state.source === 'live', null, { timeout: 8000 }).then(() => page.evaluate(() => ({ live: window.__game.news.state.live.map((p) => p.text), slots: window.__game.newsBoards.slotText, cached: !!localStorage.getItem('islamabad-runner-news-v5') }))).catch(() => null) : null;
  const L = got?.live || [];
  const pass = !!got && L.length === 10 && L[0] === 'Newest CDA steps up plantation drive' && L.indexOf('Hockey League launches in Islamabad') === 1 && L.includes('Book fair opens at Lok Virsa') && L.includes('Diesel price steady in Islamabad')
    && L.includes('امریکہ میں نیا پارک کھلا') && !L.some((x) => / - |killed|blast|murder|دھماکہ|die |crashes/.test(x)) && got.slots.filter((s) => L.includes(s)).length >= 3 && got.cached && errs.length === 0;
  verdict('mocked feed: titles on boards, newest first, suffix stripped, grim dropped, امریکہ kept', pass, `live=${JSON.stringify(L)} slots=${JSON.stringify(got?.slots)} cached=${got?.cached} errors=${errs.length}`);
  await page.close();
}

// ---------------------------------------------------------------- (d) blocklist is whole-word, short
{
  const page = await browser.newPage();
  await page.goto(BASE + '?news=demo');
  const r = await page.evaluate(async () => {
    const m = await import('/src/game/NewsCheck.js');
    const grim = ['3 killed in blast near market', 'Two die as car crashes', 'Terror attack foiled', 'Man murdered in F-8', 'Rape case registered', 'Road accident injures 4', 'Suicide reported', 'Dead body found', 'Death toll rises',
      'اسلام آباد میں دھماکہ', 'تین افراد جاں بحق', 'پارک میں خودکش حملہ', 'مارگلہ ٹریل پر نعش برآمد', 'Rawalpindi mein dhamaka', 'Hamla hua', 'Qatl ka muqadma'];
    const ok = ['Diesel price steady', 'Studies show city parks help', 'امریکہ میں میلہ', 'امریکی سفیر کا دورہ', 'مری میں برفباری', 'لاشعور پر کتاب میلہ', 'Hockey League launches', 'CDA steps up plantation drive', 'Metro Bus ride', 'Deadline for entries'];
    return { grimLeft: grim.filter((t) => m.isGrimFree(t)), okDropped: ok.filter((t) => !m.isGrimFree(t)), strip: [m.stripSource('A headline - Dawn'), m.stripSource('A headline - The Express Tribune - UA.NEWS'), m.stripSource('Margalla Trail 3 - reopens soon')] };
  });
  verdict('blocklist: grim EN/Urdu/Roman dropped; whole-word only (امریکہ != مری, diesel != die); suffix stripping', r.grimLeft.length === 0 && r.okDropped.length === 0 && r.strip[0] === 'A headline' && r.strip[1] === 'A headline', JSON.stringify(r));
  await page.close();
}

// ---------------------------------------------------------------- (e) long titles wrap without overflow
{
  const page = await browser.newPage({ viewport: { width: 450, height: 800 } });
  await localOnly(page);
  const ok = await boot(page, '?auto=1&news=demo');
  const r = ok ? await page.evaluate(() => {
    const nb = window.__game.newsBoards;
    const cases = [['short', 'CDA steps up plantation drive', false], ['mid', 'Hockey League to be formally launched in Islamabad on October 14', false],
      ['long', 'Capital Development Authority approves sweeping multi-year plan to redevelop Blue Area, add parks, widen footpaths and plant trees along Jinnah Avenue', false],
      ['huge', 'word '.repeat(60).trim() + ' end', false], ['urdu-long', 'اسلام آباد میں سی ڈی اے نے شہر بھر میں شجرکاری مہم کا آغاز کر دیا ہے اور نئے پارکس بھی کھولے جائیں گے', true], ['urdu-short', 'اسلام آباد میں مزید شجرکاری', true]];
    return cases.map(([n, t, rtl]) => { const L = nb.layoutHeadline(t, rtl); return { n, lines: L.lines.length, size: L.size, truncated: L.truncated, w: Math.round(L.maxWidth), limit: L.limit, ell: L.lines.some((l) => l.endsWith('…')), text: L.lines }; });
  }) : null;
  const by = (n) => r.find((x) => x.n === n);
  const pass = !!r && r.every((x) => x.lines <= 2 && x.w <= x.limit + 0.5 && (x.ell === x.truncated)) && !by('short').truncated && !by('mid').truncated && !by('urdu-short').truncated && by('huge').truncated && by('huge').ell;
  verdict('long titles: <= 2 lines, never overflow, "…" only when it cannot fit', pass, JSON.stringify(r.map(({ text, ...x }) => x)));
  await page.close();
}

// ---------------------------------------------------------------- (f) rendering
{
  const page = await browser.newPage({ viewport: { width: 450, height: 800 } });
  await localOnly(page);
  const ok = await boot(page, '?auto=1');
  const res = ok ? await page.evaluate(() => {
    const g = window.__game, nb = g.newsBoards;
    g.news.setItems([{ title: 'Hockey League launches in Islamabad - Dawn', pubDate: new Date().toUTCString() }, { title: 'اسلام آباد میں مزید شجرکاری - جنگ', pubDate: new Date().toUTCString() }]);
    nb.paint();
    const c = nb.canvas.getContext('2d'), K = 1.5, SH = Math.round(245.33 * K);
    const px = (slot, x, y) => Array.from(c.getImageData(Math.round(x * K), slot * SH + Math.round(y * K), 1, 1).data);
    const lit = (slot, x0, y0, x1, y1) => { const d = c.getImageData(Math.round(x0 * K), slot * SH + Math.round(y0 * K), Math.round((x1 - x0) * K), Math.round((y1 - y0) * K)).data; let n = 0; for (let i = 0; i < d.length; i += 4) if (d[i] > 200 && d[i + 1] > 200 && d[i + 2] > 200) n++; return n; };
    const plates = nb.slotPlates.map((p) => (p.news ? 'news' : p.tone));
    const sNews = plates.indexOf('news'), sBrown = plates.indexOf('brown'), sBlue = plates.indexOf('blue');
    const before = nb.boards.length;
    const m = g.track._decor('billboard_1', 10.5, 0, g.player.z - 25, -0.35);
    const b = m.userData.newsBoard;
    // ghost check: no vertex of anything else in the board (old 3D lettering, frame, lamps) may stand in front of the screen
    // quad within the quad's own x/y rectangle (lamps and the catwalk sit above/below it, which is fine). The lowest 15% of
    // the quad is skipped: the mast's top end pokes ~12 cm past the screen plane there (assets branch; harmless, below the text).
    const sb = (b.mesh.geometry.computeBoundingBox(), b.mesh.geometry.boundingBox), screenZ = sb.min.z;
    let otherMaxZ = -1e9, others = 0, inFront = 0;
    m.traverse((o) => {
      if (!o.isMesh || o === b.mesh) return;
      others++;
      const pos = o.geometry.attributes.position;
      for (let k = 0; k < pos.count; k++) {
        const x = pos.getX(k), y = pos.getY(k), z = pos.getZ(k);
        if (x > sb.min.x + 0.01 && x < sb.max.x - 0.01 && y > sb.min.y + 0.15 * (sb.max.y - sb.min.y) && y < sb.max.y - 0.01) { otherMaxZ = Math.max(otherMaxZ, z); if (z > screenZ + 0.005) inFront++; }
      }
    });
    return {
      plates, header: px(sNews, 300, 8), tickerText: lit(sNews, 32, 56, 608, 228), brown: px(sBrown, 24, 122), blue: px(sBlue, 24, 122), tipCorner: px(sBrown, 636, 3),
      skinned: !!b, sameMat: b?.mesh.material === nb.material, screenZ, otherMaxZ, others, inFront, added: nb.boards.length - before,
    };
  }) : null;
  const near = (a, t, tol = 30) => a && a.slice(0, 3).every((v, i) => Math.abs(v - t[i]) <= tol);
  const pass = ok && res.plates.includes('news') && near(res.header, [255, 183, 3]) && res.tickerText > 1500 && near(res.brown, [123, 74, 34]) && near(res.blue, [11, 95, 176]) && res.tipCorner[3] === 0 && res.skinned && res.sameMat && res.others >= 1 && res.inFront === 0;   // screen is the front-most surface: no old lettering ghosts through
  verdict('rendering: ticker plate (amber header, white title), brown/blue arrow sign plates, transparent arrow corner, screen is the front-most surface of the board (no old 3D lettering ghosting through)', pass, JSON.stringify(res));
  await page.close();
}

// ---------------------------------------------------------------- (g) billboard_screen preferred
{
  const page = await browser.newPage({ viewport: { width: 450, height: 800 } });
  await localOnly(page);
  const ok = await boot(page, '?auto=1&news=demo');
  const r = ok ? await page.evaluate(() => {
    const g = window.__game;
    // 1. the asset builder's real billboard_screen (8 x 3 m quad, UV 0..1) is what gets skinned, in all three boards
    const real = ['billboard_0', 'billboard_1', 'billboard_2'].map((n) => {
      const root = g.track.assets.prop(n);
      const screens = []; root.traverse((o) => { if (o.isMesh && o.name === 'billboard_screen') screens.push(o); });
      g.newsBoards.attach(root);
      const b = root.userData.newsBoard, bb = b.mesh.geometry.boundingBox || (b.mesh.geometry.computeBoundingBox(), b.mesh.geometry.boundingBox);
      return { n, screens: screens.length, usedScreen: b.mesh === screens[0] && !b.fallback, noExtraPlane: !root.getObjectByName('news_screen'), uv: !!b.mesh.geometry.attributes.uv, mat: b.mesh.material === g.newsBoards.material, w: +(bb.max.x - bb.min.x).toFixed(2) };
    });
    // 2. a board WITHOUT a screen mesh falls back to our own plane
    const bare = g.track.assets.prop('billboard_0');
    const dead = []; bare.traverse((o) => { if (o.isMesh && o.name === 'billboard_screen') dead.push(o); }); dead.forEach((o) => o.parent.remove(o));
    g.newsBoards.attach(bare);
    const fb = bare.userData.newsBoard;
    return { real, fallbackOk: fb.fallback === true && !!bare.getObjectByName('news_screen') };
  }) : null;
  verdict('billboard_screen (8 m x 3 m asset quad) is what the news plates skin on every board; fallback plane only when a board has none', !!r && r.fallbackOk && r.real.every((x) => x.screens === 1 && x.usedScreen && x.noExtraPlane && x.uv && x.mat && Math.abs(x.w - 8) < 0.05), JSON.stringify(r));
  await page.close();
}

await browser.close();
console.log(failed ? `\n${failed} check(s) FAILED` : '\nall news checks passed');
process.exit(failed ? 1 : 0);
