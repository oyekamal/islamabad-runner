// Screenshot every zone + menu and report draw calls / triangles per zone (max over a few samples).
// CHROME=... BASE=http://localhost:5201/ node tools/qa/zone-shots.mjs shots/after [dists=0,800,1600,2400,2900]
import { chromium } from 'playwright';
const [, , prefix = 'shots/zones', distArg = '0,800,1600,2400,2900'] = process.argv;
const base = process.env.BASE || 'http://localhost:5201/';
const Q = process.env.Q ?? '&weather=clear&day=1';   // pin daylight so shots compare like for like
const browser = await chromium.launch({
  executablePath: process.env.CHROME || undefined,
  args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--no-sandbox', '--ignore-gpu-blocklist'],
});
const out = [];
async function run(url, name, menu) {
  const page = await browser.newPage({ viewport: { width: 450, height: 800 }, deviceScaleFactor: 1, hasTouch: true, isMobile: true });
  const errs = [];
  page.on('pageerror', (e) => errs.push(e.message));
  await page.goto(url);
  await page.waitForFunction(() => window.__ready === true, null, { timeout: 60000 });
  if (!menu) await page.evaluate(() => { window.__game.save.data.keys = 99; });
  let calls = 0, tris = 0, live = 0, dist = 0, sumC = 0, sumT = 0;
  const n = menu ? 3 : +(process.env.SAMPLES || 8);
  for (let i = 0; i < n; i++) {
    await page.waitForTimeout(600);
    const r = await page.evaluate(() => {
      const g = window.__game;
      if (g.state === 'dead') { g.reviveCount = 0; g.revive && g.revive(); }
      return { c: g.renderer.info.render.calls, t: g.renderer.info.render.triangles, l: g.track.pool.live, d: g.distance };
    });
    calls = Math.max(calls, r.c); sumC += r.c; sumT += r.t; tris = Math.max(tris, r.t); live = Math.max(live, r.l); dist = r.d;
    if (i === 2) await page.screenshot({ path: `${prefix}_${name}.png` });
  }
  out.push({ name, calls, avgCalls: Math.round(sumC / n), tris, avgTris: Math.round(sumT / n), live, dist: Math.round(dist), errs: errs.length ? errs[0].slice(0, 80) : '' });
  await page.close();
}
if (!process.env.NOMENU) await run(base + '?' + Q.slice(1), 'menu', true);
for (const d of distArg.split(',')) await run(`${base}?auto=1&dist=${d}${Q}`, 'd' + d, false);
console.table(out);
await browser.close();
