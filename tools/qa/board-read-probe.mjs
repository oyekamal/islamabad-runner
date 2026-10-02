#!/usr/bin/env node
// Billboard readability probe: can a player actually READ a news headline at 450x800?
//
//   CHROME=... BASE=http://localhost:5221/ node tools/qa/board-read-probe.mjs [screenshotPrefix]
//   env: CAP_PX=20  GATE_PX=14  MIN_SECS=0.5  SPEC=1 (gate on 20 px for 1 s)  SPAN=420 (metres per zone)  ZONES=0,700,1600,2600  SHOTS=0 to skip PNGs
//        BB=x,yc,yaw,scale overrides Track.BILLBOARD for layout sweeps
//        VERBOSE=1 lists every scored headline board; DEBUG=1 dumps the best board's frame series + what blocked it
//        GAMEOVER=1 reports only (exit 0 even when below the bar)
//
// For every zone it drives a bot (centre lane, invulnerable so obstacles cannot end the run) through SPAN
// metres at the zone's natural speed, with a mocked live-headline feed so the news ticker plates (the hard
// case: 2-line headlines of 40-60 characters) are what is being read. Each rendered frame it projects every
// live billboard's SCREEN quad through the real game camera and measures:
//   capPx   headline cap height on screen = plate cap height (NewsBoards.slotCap, in units of a 245.33-unit
//           tall plate) x the quad's on-screen height / 245.33
//   vis     share of the quad inside the viewport (a half-cropped headline can't be read)
//   clear   share of 6 sample points on the quad with an unobstructed ray from the camera (trees, awnings,
//           frontage clutter and the rider in front of the board count against it)
// A frame is "readable" at P px when capPx >= P && vis >= 0.8 && clear >= 0.8. Seconds are GAME time (run.time), so a
// slow software renderer cannot flatter or punish the result.
// Per zone the best HEADLINE board (live-news ticker plate; evergreen sign plates only if none came up) is reported:
//   - the spec bar: max capPx (while vis/clear hold) and the longest unbroken stretch >= CAP_PX (20 px)
//   - the same stretch for 12..18 px, to show how far a miss is
// PASS (the regression gate) needs, in EVERY zone: >= 1 headline board scored, max capPx >= CAP_PX (20), and an unbroken
// stretch of >= MIN_SECS (0.5) at >= GATE_PX (14) on one board. That is a ratchet set just under what the shipped layout
// achieves, NOT the product goal. The goal (20 px for 1 s, SPEC=1 -> gates on it, fails today) is physically out of reach at
// 450x800 for a 2-line headline: a plate is at most ~450 px wide on screen and a 57-char headline only gets ~37/640 of
// that as cap height, so ~21 px is the peak. See docs/merge-notes.md for the arithmetic.
import { chromium } from 'playwright';
import { mkdirSync } from 'node:fs';
import { dirname } from 'node:path';

const CHROME = process.env.CHROME || '/home/oye/.cache/ms-playwright/chromium-1217/chrome-linux64/chrome';
const BASE = process.env.BASE || 'http://localhost:5221/';
const GATE_PX = process.env.SPEC ? +(process.env.CAP_PX || 20) : +(process.env.GATE_PX || 14);
const CAP_PX = +(process.env.CAP_PX || 20), MIN_SECS = +(process.env.MIN_SECS || (process.env.SPEC ? 1.0 : 0.5)), SPAN = +(process.env.SPAN || 420);
const STARTS = (process.env.ZONES || '0,700,1600,2600').split(',').map(Number);
const ZNAME = { 0: 'avenue', 700: 'chokepoint', 1600: 'redzone', 2600: 'dchowk' };
const BB = process.env.BB ? `&bb=${process.env.BB}` : '';   // board layout sweep: BB=x,yc,yaw,scale (main.js debug param)
const prefix = process.argv[2] || 'shots/board-read';
const SHOTS = process.env.SHOTS !== '0';
if (SHOTS) mkdirSync(dirname(prefix), { recursive: true });

const TITLES = ['CDA launches plantation drive along Margalla Road', 'Metro bus service extended to new Blue Area stops', 'Faisal Mosque to host the annual Seerat conference this week',
  'Weather: light showers expected in Islamabad tonight', 'Islamabad United announce squad for the new cricket season', 'Book fair opens at Lok Virsa with 200 stalls',
  'Traffic plan issued for Constitution Avenue on Friday', 'Rawal Lake cleaning campaign draws hundreds of volunteers', 'New cycling track opens near F-9 Park', 'Students showcase robots at the NUST innovation expo'];
const t = (h) => new Date(Date.now() - h * 3600e3).toUTCString();
const feed = `<?xml version="1.0"?><rss version="2.0"><channel><title>x</title>${TITLES.map((ti, i) => `<item><title>${ti} - Dawn</title><pubDate>${t(1 + i)}</pubDate></item>`).join('')}</channel></rss>`;

const browser = await chromium.launch({ executablePath: CHROME, args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--no-sandbox', '--ignore-gpu-blocklist'] });
const rows = [];
const row_zone = (st) => ZNAME[st] || st;
let failed = 0;

for (const start of STARTS) {
  const ctx = await browser.newContext({ viewport: { width: 450, height: 800 }, deviceScaleFactor: 1, hasTouch: true, isMobile: true });
  const page = await ctx.newPage();
  const errs = [];
  page.on('pageerror', (e) => errs.push(e.message));
  await page.route(/^https?:\/\/(?!localhost|127\.0\.0\.1)/, (r) => (/news\.google\.com/.test(r.request().url())
    ? r.fulfill({ status: 200, contentType: 'application/xml', headers: { 'access-control-allow-origin': '*' }, body: feed }) : r.abort()));
  await page.addInitScript(() => { try { localStorage.clear(); } catch (e) { /* ignore */ } });
  await page.goto(`${BASE}?auto=1&dist=${start + 1}&weather=clear&day=1${BB}${process.env.DEBUG ? '&dbg=1' : ''}`);
  await page.waitForFunction(() => window.__ready === true, null, { timeout: 60000 });
  await page.waitForFunction(() => window.__game.news.state.source === 'live', null, { timeout: 8000 }).catch(() => {});

  await page.evaluate(({ capPx }) => {
    const g = window.__game, T = window.__THREE;
    const eps = {}, prev = new WeakMap();
    let n = 0, lastT = g.run ? g.run.time : 0;
    const LH = 245.33, rc = new T.Raycaster(), cam = g.camera;
    const br = window.__br = { eps, frames: 0, shotReq: null, dbg: !!new URLSearchParams(location.search).get('dbg') };
    const sample = [[0.12, 0.15], [0.5, 0.15], [0.88, 0.15], [0.12, 0.85], [0.5, 0.85], [0.88, 0.85]];
    const skip = new Set([g.sky, g.ground, g.clouds, g.skyline].filter(Boolean));
    function frame() {
      requestAnimationFrame(frame);
      if (g.state !== 'running') return;
      g.invuln = 1e6;
      const now = g.run.time, dt = Math.max(0, now - lastT); lastT = now;
      br.frames++;
      cam.updateMatrixWorld(); g.scene.updateMatrixWorld(true);
      const inv = cam.matrixWorldInverse;
      for (const d of g.track.decor) {
        const root = d.mesh, nb = root.userData && root.userData.newsBoard;
        if (!nb || !root.visible) continue;
        const mesh = nb.mesh, bb = (mesh.geometry.boundingBox || mesh.geometry.computeBoundingBox() || mesh.geometry.boundingBox);
        const ax = ['x', 'y', 'z'].filter((a) => bb.max[a] - bb.min[a] > 1e-3);   // the two axes the flat quad spans
        const [a, b] = ax;
        const mk = (u, v) => { const c = new T.Vector3(); c[a] = u; c[b] = v; for (const k of ['x', 'y', 'z']) if (k !== a && k !== b) c[k] = bb.min[k]; return c.applyMatrix4(mesh.matrixWorld); };
        const P = [mk(bb.min[a], bb.min[b]), mk(bb.max[a], bb.min[b]), mk(bb.max[a], bb.max[b]), mk(bb.min[a], bb.max[b])];
        const pv = prev.get(d);                                  // one decor entry per placement (pooled meshes get new ones)
        let id;
        if (!pv) {
          id = 'e' + (++n);
          const pl = g.newsBoards.slotPlates[nb.slot] || {};
          eps[id] = { zone: g.zoneId, slot: nb.slot, text: g.newsBoards.slotText[nb.slot], news: !!pl.news, fallback: nb.fallback, x: +root.position.x.toFixed(2), scale: +root.scale.x.toFixed(2),
            capLogical: g.newsBoards.slotCap[nb.slot], maxCap: 0, geoCap: 0, tier: { 12: 0, 14: 0, 16: 0, 18: 0, 20: 0 }, tierRun: { 12: 0, 14: 0, 16: 0, 18: 0, 20: 0 }, secsSeen: 0, secsReadable: 0, bestRun: 0, run: 0, maxVis: 0, minClear: 1, bestClear: 0, minDepth: 1e9, bestSkew: 0, firstDepth: 0 };
        } else id = pv.id;
        prev.set(d, { id });
        const E = eps[id];
        const cz = P.map((p) => p.clone().applyMatrix4(inv).z);
        if (cz.some((z) => z > -0.3)) { E.run = 0; continue; }          // any corner behind / at the camera: not readable
        const pr = P.map((p) => { const q = p.clone().project(cam); return { x: (q.x * 0.5 + 0.5) * 450, y: (0.5 - q.y * 0.5) * 800 }; });
        const h = (Math.abs(pr[3].y - pr[0].y) + Math.abs(pr[2].y - pr[1].y)) / 2;
        const w = (Math.abs(pr[1].x - pr[0].x) + Math.abs(pr[2].x - pr[3].x)) / 2;
        const xs = pr.map((p) => p.x), ys = pr.map((p) => p.y);
        const x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys);
        const vis = Math.max(0, Math.min(x1, 450) - Math.max(x0, 0)) * Math.max(0, Math.min(y1, 800) - Math.max(y0, 0)) / Math.max(1e-6, (x1 - x0) * (y1 - y0));
        const cap = (E.capLogical || 0) * h / LH;
        let clear = 0;
        if (vis >= 0.3 && cap >= 8) {
          let ok = 0;
          for (const [su, sv] of sample) {
            const pt = P[0].clone().lerp(P[1], su).lerp(P[0].clone().lerp(P[1], su).add(P[3].clone().sub(P[0])), sv);
            const dir = pt.clone().sub(cam.position), dist = dir.length(); dir.normalize();
            rc.set(cam.position, dir); rc.near = 0.3; rc.far = dist - 0.15;
            let hit = false;
            for (const o of g.scene.children) {
              if (o === root || skip.has(o) || !o.visible) continue;
              const hs = rc.intersectObject(o, true).filter((i) => i.object.visible && !(i.object.material && i.object.material.transparent && i.object.material.opacity < 0.5));
              if (hs.length) { hit = true; if (br.dbg) (E.blk || (E.blk = {}))[(o.userData.poolName || o.name || o.type) + ':' + hs[0].object.name + ' y' + Math.round(hs[0].point.y) + ' x' + Math.round(hs[0].point.x)] = 1; break; }
            }
            if (!hit) ok++;
          }
          clear = ok / sample.length;
        }
        if (!E.firstDepth) E.firstDepth = -Math.max(...cz);
        const readable = cap >= capPx && vis >= 0.8 && clear >= 0.8;
        // cap only counts while the board is (nearly) on screen: a board sliding past the camera is huge but unreadable
        if (vis >= 0.8) E.geoCap = Math.max(E.geoCap, cap);          // geometry only (ignores occlusion): the ceiling of a layout
        if (vis >= 0.8 && clear >= 0.8) E.maxCap = Math.max(E.maxCap, cap);
        for (const k of Object.keys(E.tier)) { if (cap >= +k && vis >= 0.8 && clear >= 0.8) { E.tierRun[k] += dt; E.tier[k] = Math.max(E.tier[k], E.tierRun[k]); } else E.tierRun[k] = 0; }
        if (!br.shotReq && E.tierRun[14] > 0.4 && !E.shot) { E.shot = true; br.shotReq = { id, zone: g.zoneId }; }   // screenshot: first board held readable (>= 14 px) for 0.4 s
        E.maxVis = Math.max(E.maxVis, vis); E.minDepth = Math.min(E.minDepth, -Math.max(...cz));
        if (clear > 0) E.bestClear = Math.max(E.bestClear, clear);
        if (vis > 0.05) E.secsSeen += dt;
        if (readable) { E.secsReadable += dt; E.run += dt; E.bestRun = Math.max(E.bestRun, E.run); E.bestSkew = Math.max(E.bestSkew, w / (h * 8 / 3)); }
        else E.run = 0;
        (E.series || (E.series = [])).push([+(-Math.max(...cz)).toFixed(1), +cap.toFixed(1), +vis.toFixed(2), +clear.toFixed(2), +(((pr[0].x + pr[1].x) / 2) | 0)]);   // depth m, capPx, vis, clear, plate centre x px
      }
    }
    requestAnimationFrame(frame);
  }, { capPx: CAP_PX });

  // drive SPAN metres, grabbing one screenshot of the first board held at >= 14 px for 0.4 s
  let shot = null;
  const t0 = Date.now();
  while (Date.now() - t0 < 240000) {
    const st = await page.evaluate(() => ({ d: window.__game.distance, req: window.__br.shotReq, s: window.__game.state }));
    if (SHOTS && st.req && !shot) { shot = `${prefix}-${ZNAME[start] || start}.png`; await page.screenshot({ path: shot }); }
    if (st.d >= start + SPAN) break;
    await page.waitForTimeout(120);
  }
  const eps = await page.evaluate(() => Object.values(window.__br.eps));
  const frames = await page.evaluate(() => window.__br.frames);
  // boards that were already inside 70 m when first seen (the run's first blocks are generated that close) never had
  // their approach measured, so they count as 'seen' but cannot be scored
  const allSeen = eps.filter((e) => e.secsSeen > 0);
  const seen = allSeen.filter((e) => e.firstDepth >= 70);
  const heads = seen.filter((e) => e.news);                   // the headline plates are what must be readable; evergreen sign plates only if no headline came up
  // reading is not continuous: boards come in pairs sharing one headline, so also total the readable seconds per headline
  const perText = {};
  for (const e of seen) perText[e.text] = (perText[e.text] || 0) + e.secsReadable;
  const cumBest = Math.max(0, ...Object.entries(perText).filter(([k]) => heads.length ? heads.some((h) => h.text === k) : true).map(([, v]) => v));
  const best = (heads.length ? heads : seen).slice().sort((p, q) => (q.tier[GATE_PX] || 0) - (p.tier[GATE_PX] || 0) || q.bestRun - p.bestRun || q.maxCap - p.maxCap)[0];
  if (process.env.DEBUG && best) console.log('series [depth,cap,vis,clear,cx]', JSON.stringify((best.series || []).filter((_, k) => k % 3 === 0)));
  if (process.env.DEBUG && best) console.log('blockers', JSON.stringify(Object.keys(best.blk || {})));
  if (process.env.VERBOSE) for (const e of heads) console.log(`   ${row_zone(start)} headline board: cap ${e.capLogical}/245, max ${e.maxCap.toFixed(1)}px (${e.geoCap.toFixed(1)} geometric), unbroken>=20 ${e.tier[20].toFixed(2)}s, >=14 ${e.tier[14].toFixed(2)}s, readable total ${e.secsReadable.toFixed(2)}s, firstDepth ${e.firstDepth.toFixed(0)}m  "${(e.text || '').slice(0, 40)}"`);
  const tiers = best ? Object.fromEntries(Object.entries(best.tier).map(([k, v]) => [k + 'px', +v.toFixed(2)])) : {};
  const row = { zone: ZNAME[start] || start, tiers, cumS: +cumBest.toFixed(2), boards: seen.length, onNews: seen.filter((e) => e.news).length, fallback: allSeen.filter((e) => e.fallback).length, maxCapPx: best ? +best.maxCap.toFixed(1) : 0, geoCapPx: best ? +best.geoCap.toFixed(1) : 0, bestRunS: best ? +best.bestRun.toFixed(2) : 0, bestX: best ? best.x : '', bestClear: best ? +best.bestClear.toFixed(2) : '', minDepthM: best ? +best.minDepth.toFixed(1) : '', text: best ? (best.text || '').slice(0, 34) : '', capLogical: best ? best.capLogical : '', frames, errs: errs.length, shot: shot || '' };
  rows.push(row);
  const gateRun = best ? (best.tier[GATE_PX] ?? (GATE_PX === CAP_PX ? best.bestRun : 0)) : 0;
  const pass = seen.length > 0 && !!best && gateRun >= MIN_SECS && best.maxCap >= CAP_PX;
  console.log(`${pass ? 'PASS' : 'FAIL'} — ${row.zone}: headline boards scored=${row.boards} (fallback planes ${row.fallback}); best (cap ${row.capLogical}/245 plate units) max ${row.maxCapPx}px (${row.geoCapPx}px ignoring occlusion) | unbroken >=20px ${row.bestRunS}s, >=${GATE_PX}px ${gateRun.toFixed(2)}s (gate: ${MIN_SECS}s at >=${GATE_PX}px) | clear ${row.bestClear} | "${row.text}"`);
  if (!pass) failed++;
  await ctx.close();
}
console.table(rows.map(({ zone, boards, maxCapPx, geoCapPx, bestRunS, bestClear, tiers, errs }) => ({ zone, boards, maxCapPx, geoCapPx, bestClear, ...tiers, errs })));
await browser.close();
if (process.env.GAMEOVER === '1') process.exit(0);
process.exit(failed ? 1 : 0);
