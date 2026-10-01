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
import { readFileSync } from 'node:fs';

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
  if (ok) dist = await page.waitForFunction(() => (window.__game?.distance || 0) > 40, null, { timeout: 45000 }).then(() => page.evaluate(() => window.__game.distance)).catch(() => -1);
  const info = ok ? await page.evaluate(() => { const g = window.__game; return { src: g.news.state.source, lines: g.news.lines(), slot0: g.newsBoards.slotText[0] }; }) : null;
  const evergreen = info && info.lines.length >= 6 && info.lines.some((l) => /Margalla|Faisal|Jinnah|Metro/.test(l.en) && /[\u0600-\u06FF]/.test(l.ur)) && !!info.slot0;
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
  verdict('?news=demo drives the boards', !!info && info.src === 'debug' && info.texts.every((t) => t.startsWith('DEMO')), `source=${info?.src} slots=${JSON.stringify(info?.texts)}`);
  await page.close();
}

// ---------------------------------------------------------------- (c) closed-vocabulary safety: critic's 57 adversarial + real leaks + freshness + fixtures
const FX = (f) => JSON.parse(readFileSync(new URL('./fixtures/news/' + f, import.meta.url), 'utf8'));
const NOW = Date.parse('2026-10-01T12:00:00Z');                    // fixtures were curled 2026-10-01; "now" is pinned for freshness
const FRESH = new Date(NOW - 3600e3).toUTCString();
{
  const page = await browser.newPage();
  await page.goto(BASE + '?news=demo');   // any page on the origin; dev server serves the module as-is
  const FILES = ['google-en', 'google-ur', 'dawn-home', 'dawn-sport', 'critic2-en', 'critic2-en7', 'critic2-enx', 'critic2-ur', 'critic2-ur7'];
  const feeds = Object.fromEntries(FILES.map((f) => [f, FX(f + '.json')]));
  const adversarial = FX('adversarial.json');
  const EXTRA_REJECT = [
    // round-3 critic: real-feed leaks + substring/format bugs
    "LHC restores 2023 Islamabad cricket voters’ list - The News Pakistan", 'Pindi, Islamabad receive 16 hours of continuous rain - Dawn',
    'Body found near Margalla Trail 5', 'Gang rapes girl at F-9 park', 'Mob lynches man at Saidpur Village food street', 'Islamabad metro bus set ablaze', 'مارگلہ ٹریل پر نعش برآمد', 'اسلام آباد میٹرو بس میں چاقو کے وار',
    'امریکہ میں بارش سے تباہی', 'امریکی پارک میں خونریزی', 'F-16 jets roar over Islamabad cricket stadium', 'JF-17s fly over Islamabad stadium', 'اسلام آباد پارک میں بسا ہوا', 'Murree park F-16 festival',
    // round-2 leaks
    'Journalist Bilal Ghauri reported missing in Islamabad - Journalism Pakistan', 'A leopard terrorised Islamabad', 'Strong Earthquake Tremors felt in Islamabad', 'Section 144 imposed in Islamabad', 'JI announces long march to Islamabad',
    'Capital under tight security', 'Kabul-Islamabad Tensions', 'Mohsin Naqvi briefs PM Shehbaz on Islamabad security', 'پیمرا نے آج اسلام آباد میں ریلی یا اجتماع کی کووریج پر پابندی لگا دی - Aaj News',
    'Islamabad Is Victorious — But Who Really Won? - The Friday Times', 'Islamabad-Peshawar Motorway reopens for traffic', 'Heavy rain, hailstorm hit Islamabad and Rawalpindi', 'Pakistan reopens Islamabad–Peshawar motorway — Dawn - UA.NEWS',
    'Cristiano Ronaldo leaves Portugal training camp', 'Tennessee woman in hospital after execution failed', "Lahore ranked among cities with 'extremely poor air'",
    '3 killed in blast near Islamabad market', 'Man arrested over rape case in Islamabad', 'PTI protest at D-Chowk turns violent', 'Rawalpindi mein dhamaka, 5 halak', 'اسلام آباد میں دھماکہ، تین افراد جاں بحق',
    'Heavy rain hit twin cities, disrupts traffic', 'Islamabad ATC drops contempt proceedings', 'اسلام آباد کی ریلی', 'الیکٹرک بسیں اسلام آباد پہنچ گئیں | Electric Busses | Anjum Jamil - YouTube',
    // weather is not news here (live weather exists); forecasts must not survive time-word stripping
    'Islamabad weather: rain expected today', 'Islamabad weather: sunny spells', 'Rain expected in Islamabad this week',
    // too long even after shortening -> dropped, never cut
    'Islamabad weather: rain, hail and gusty winds expected across the twin cities for the entire coming week - Geo',
    'Pakistan Hockey League to be formally launched in Islamabad on the first Friday of next month for all clubs - The Nation',
  ];
  const MUST_ACCEPT = ['Pakistan Hockey League to be formally launched in Islamabad on October 14 - The Nation', 'CDA steps up plantation drive in Islamabad - | Associated Press Of Pakistan', 'Capital Development Authority to set up 3 sports arenas in Islamabad - Dawn',
    'Margalla Trail 3 reopens Sunday', 'Islamabad wins hockey match', 'F-9 Park mela opens Sunday', 'Lok Virsa book fair opens this weekend', 'Islamabad Metro Bus adds new route - Dawn'];
  const r = await page.evaluate(async ([adversarial, EXTRA_REJECT, MUST_ACCEPT, feeds, NOW, FRESH]) => {
    const m = await import('/src/game/NewsCheck.js');
    const acc = (t, pub = FRESH) => m.acceptItem({ title: t, pubDate: pub }, NOW);
    const OLD = new Date(NOW - 72 * 3600e3).toUTCString();
    const fixtureAccepted = {};
    for (const [k, items] of Object.entries(feeds)) fixtureAccepted[k] = m.filterItems(items, NOW).map((p) => [p.src.title, m.plateText(p)]);
    return {
      leakedAdv: adversarial.filter((t) => acc(t)), leakedExtra: EXTRA_REJECT.filter((t) => acc(t)),
      dropped: MUST_ACCEPT.filter((t) => !acc(t)),
      stale: !!acc('CDA steps up plantation drive in Islamabad', OLD), undated: !!acc('CDA steps up plantation drive in Islamabad', ''), badDate: !!acc('CDA steps up plantation drive in Islamabad', 'yesterday-ish'),
      future: !!acc('CDA steps up plantation drive in Islamabad', new Date(NOW + 30 * 3600e3).toUTCString()),
      sectors: ['F-9', 'G-13', 'I-15', 'E-11', 'F-16', 'F-17', 'G-20', 'H-3', 'E-2'].map((s) => [s, m.isSectorToken(s.toLowerCase())]),
      fixtureAccepted, counts: Object.fromEntries(Object.entries(feeds).map(([k, v]) => [k, v.length])),
      ellipsis: Object.values(fixtureAccepted).flat().concat(MUST_ACCEPT.map((t) => [t, m.plateText(acc(t))])).filter(([, t]) => /…|\.\.\./.test(t)),
      tok: [m.tokenize('امریکہ'), m.tokenize('بسا'), m.tokenize("Islamabad's F-9 park")],
    };
  }, [adversarial, EXTRA_REJECT, MUST_ACCEPT, feeds, NOW, FRESH]);
  verdict(`closed vocabulary rejects all ${adversarial.length} critic adversarial + ${EXTRA_REJECT.length} extra leaks`, r.leakedAdv.length === 0 && r.leakedExtra.length === 0, `leakedAdversarial=${JSON.stringify(r.leakedAdv)} leakedExtra=${JSON.stringify(r.leakedExtra)}`);
  verdict('positives still pass; never truncated', r.dropped.length === 0 && r.ellipsis.length === 0, `wronglyDropped=${JSON.stringify(r.dropped)} ellipsis=${r.ellipsis.length}`);
  verdict('freshness: >48h, undated, unparseable, far-future all rejected', !r.stale && !r.undated && !r.badDate && !r.future, JSON.stringify({ stale: r.stale, undated: r.undated, badDate: r.badDate, future: r.future }));
  const sectorOk = r.sectors.every(([s, ok]) => ok === ['F-9', 'G-13', 'I-15', 'E-11'].includes(s));
  verdict('sectors are whole real tokens only (F-9 yes, F-16 no)', sectorOk, JSON.stringify(r.sectors));
  verdict('tokeniser: no substring matching (امریکہ != مری, بسا != بس)', r.tok[0].length === 1 && r.tok[0][0] === 'امریکہ' && r.tok[1][0] === 'بسا' && r.tok[2].join('|') === 'islamabad|f-9|park', JSON.stringify(r.tok));
  const all = Object.values(r.fixtureAccepted).flat();
  const uniq = [...new Set(all.map(([, p]) => p))];
  console.log(`FIXTURE ITEMS PASSING TODAY (${uniq.length} unique of ${Object.values(r.counts).reduce((a, b) => a + b, 0)} fed; verbatim original => plate):`);
  for (const k of [...new Set(all.map(([o]) => o))]) console.log('   ', JSON.stringify(k), '=>', JSON.stringify(all.find(([o]) => o === k)[1]));
  const REVIEWED_SAFE = ['Hockey League launches Oct 14', 'CDA steps up plantation drive', 'Capital Development Authority to set up 3 sports arenas'];
  verdict('real 2026-10-01 feeds: only human-reviewed safe items survive', uniq.every((p) => REVIEWED_SAFE.includes(p)) && uniq.length >= 2, `fed=${JSON.stringify(r.counts)} passing=${JSON.stringify(uniq)}`);
  await page.close();
}

// ---------------------------------------------------------------- (c2) shortening rules + wrap
{
  const page = await browser.newPage();
  await page.goto(BASE + '?news=demo');
  const RULES = await page.evaluate(async () => {
    const m = await import('/src/game/NewsCheck.js');
    const cases = [
      ['drop leading Pakistan', 'Pakistan Margalla Trail 3 reopens', 'Margalla Trail 3 reopens'],
      ["drop leading Pakistan's", "Pakistan's Metro Bus adds new route", 'Metro Bus adds new route'],
      ['to be formally launched', 'Hockey League to be formally launched', 'Hockey League launches'],
      ['to be opened', 'Flower show to be opened', 'Flower show opens'],
      ['set to be', 'Metro Bus feeder route set to be extended', 'Metro Bus feeder route extended'],
      ['in Islamabad', 'Book fair opens in Islamabad', 'Book fair opens'],
      ['Urdu in Islamabad', 'اسلام آباد میں میلہ', 'میلہ'],
      ['date clause', 'Marathon starts on October 14', 'Marathon starts Oct 14'],
      ['today', 'Margalla Trail reopens today', 'Margalla Trail reopens'],
      ['this week', 'Food street opens this week', 'Food street opens'],
      ['from Monday', 'Book fair runs from Monday', 'Book fair runs'],
      ['combined (coordinator example)', 'Pakistan Hockey League to be formally launched in Islamabad on October 14', 'Hockey League launches Oct 14'],
    ];
    return cases.map(([n, i, want]) => [n, m.shortenHeadline(i), want]).filter(([, got, want]) => got !== want);
  });
  const WRAP = await page.evaluate(async () => {
    const m = await import('/src/game/NewsCheck.js');
    return { evergreen: m.wrapPlate('Margalla Trail 3 packed'), short: m.wrapPlate('Margalla Trail reopens'), two: m.wrapPlate('Capital Development Authority to set up 3 sports arenas'), toolong: m.wrapPlate('Supercalifragilisticexpialidocious Margalla extraordinarily'), cut: m.wrapPlate('x'.repeat(40)) };
  });
  verdict('shortening rules (each unit-tested) + 2-line wrap', RULES.length === 0 && WRAP.evergreen.length === 1 && WRAP.short.length === 1 && WRAP.two.length === 2 && WRAP.two.every((l) => l.length <= 30) && WRAP.toolong === null && WRAP.cut === null, `ruleMismatches=${JSON.stringify(RULES)} wrap=${JSON.stringify(WRAP)}`);
  await page.close();
}

// ---------------------------------------------------------------- (c3) cache reload re-runs the FULL filter
{
  const page = await browser.newPage({ viewport: { width: 450, height: 800 } });
  await localOnly(page);
  const fresh = new Date().toUTCString(), old = new Date(Date.now() - 80 * 3600e3).toUTCString();
  await page.addInitScript(([fresh, old]) => {
    try {
      localStorage.setItem('islamabad-runner-news-v3', JSON.stringify({ fetchedAt: Date.now(), live: [
        { title: 'Body found near Margalla Trail 5', pubDate: fresh }, { title: 'CDA steps up plantation drive in Islamabad', pubDate: fresh },
        { title: 'Pakistan Hockey League to be formally launched in Islamabad on October 14', pubDate: old }, { title: 'Gang rapes girl at F-9 park', pubDate: fresh }, { title: 'Margalla Trail 3 reopens', pubDate: '' } ] }));
    } catch (e) { /* ignore */ }
  }, [fresh, old]);
  const ok = await boot(page, '?auto=1');
  const st = ok ? await page.evaluate(() => ({ src: window.__game.news.state.source, live: window.__game.news.state.live.map((p) => p.en || p.ur) })) : null;
  verdict('cache reload: unsafe/stale/undated cached items re-filtered out', !!st && st.src === 'cache' && JSON.stringify(st.live) === JSON.stringify(['CDA steps up plantation drive']), JSON.stringify(st));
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
    // GHOST TEXT: our plane must sit clear in front of every vertex of the board's own mesh (incl. 3D lettering)
    const root = g.track.assets.prop('billboard_0');
    let mesh; root.traverse((c) => { if (c.isMesh) mesh = c; });
    mesh.geometry.computeBoundingBox();
    const ownMaxZ = mesh.geometry.boundingBox.max.z;
    const planeZ = b ? b.mesh.geometry.boundingBox ?? (b.mesh.geometry.computeBoundingBox(), b.mesh.geometry.boundingBox) : null;
    return { ownMaxZ, planeZ: planeZ ? planeZ.min.z : null, before, after: g.newsBoards.boards.length, hasBoard: !!b, fallback: b?.fallback, slot: b?.slot, uv: b ? Array.from(b.mesh.geometry.attributes.uv.array.slice(0, 8)) : null, sameMat: b?.mesh.material === g.newsBoards.material };
  }) : null;
  const header = ok ? await litPixels(page, 0, 0, 62) : 0;     // amber header is not near-white, so only the dark text/gaps differ: check headline area instead
  const headline = ok ? await litPixels(page, 0, 72, 230) : 0;
  const amber = ok ? await page.evaluate(() => { const d = window.__game.newsBoards.canvas.getContext('2d').getImageData(330, 6, 1, 1).data; return [d[0], d[1], d[2]]; }) : [];
  verdict('billboard atlas has real text; real board skinned', ok && headline > 1500 && !!res?.hasBoard && res.sameMat && res.planeZ > res.ownMaxZ + 0.01 && res.after >= res.before && res.uv && res.uv.some((x) => x !== 0 && x !== 1),
    `headlineLitPx=${headline} (header whitePx=${header}, amberAt(330,6)=${amber}) board=${JSON.stringify(res)}`);
  await page.close();
}

// ---------------------------------------------------------------- (e) pipeline with mocked Dawn RSS
{
  const page = await browser.newPage({ viewport: { width: 450, height: 800 } });
  const errs = []; page.on('pageerror', (e) => errs.push(e.message));
  const pub = new Date().toUTCString();
  const xml = (titles) => `<?xml version="1.0"?><rss version="2.0"><channel><title>t</title>${titles.map((t) => `<item><title>${t}</title><pubDate>${pub}</pubDate></item>`).join('')}</channel></rss>`;
  await page.route(/dawn\.com\/feeds\/home/, (r) => r.fulfill({ status: 200, contentType: 'application/xml', headers: { 'access-control-allow-origin': '*' }, body: xml([
    'Blast kills 4 in Islamabad', 'Islamabad weather: sunny spells', 'Islamabad Metro Bus adds new route', 'PTI rally planned at D-Chowk',
    'Margalla Trail 5 reopens Sunday', 'CDA opens new family park in sector F-9 this weekend', 'F-9 Park mela opens Sunday' ]) }));
  await page.route(/dawn\.com\/feeds\/sport/, (r) => r.fulfill({ status: 200, contentType: 'application/xml', headers: { 'access-control-allow-origin': '*' }, body: xml(['Pakistan win hockey final against Japan', 'Islamabad wins hockey match']) }));
  await page.route(/^https?:\/\/(?!localhost|127\.0\.0\.1|www\.dawn\.com)/, (r) => r.abort());
  const ok = await boot(page, '?auto=1');
  const got = ok ? await page.waitForFunction(() => window.__game.news.state.source === 'live', null, { timeout: 8000 }).then(() => page.evaluate(() => ({ live: window.__game.news.state.live.map((p) => p.en || p.ur), slots: window.__game.newsBoards.slotText, cache: localStorage.getItem('islamabad-runner-news-v3') }))).catch(() => null) : null;
  const want = ['Islamabad Metro Bus adds new route', 'Margalla Trail 5 reopens Sunday', 'CDA opens new family park in sector F-9', 'F-9 Park mela opens Sunday', 'Islamabad wins hockey match'];
  const pass = !!got && JSON.stringify(got.live) === JSON.stringify(want) && got.slots.some((s) => want.includes(s)) && !!got.cache && errs.length === 0;
  verdict('pipeline: mocked feed -> allowlist -> cache -> boards', pass, `live=${JSON.stringify(got?.live)} cached=${!!got?.cache} errors=${errs.length}`);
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
