// Final store/release screenshot set: one per zone, a news board, and the standoff offer / win / lose screens.
// CHROME=... BASE=http://localhost:5221/ node tools/qa/release-shots.mjs docs/release-1.5.0
import { chromium } from 'playwright';
import { mkdirSync } from 'node:fs';
const out = process.argv[2] || 'docs/release-1.5.0';
mkdirSync(out, { recursive: true });
const BASE = process.env.BASE || 'http://localhost:5221/';
const b = await chromium.launch({ executablePath: process.env.CHROME, args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--no-sandbox', '--ignore-gpu-blocklist'] });
const open = async (qs) => {
  const ctx = await b.newContext({ viewport: { width: 450, height: 800 }, deviceScaleFactor: 1, hasTouch: true, isMobile: true });
  const page = await ctx.newPage();
  await page.route(/^https?:\/\/(?!localhost)/, (r) => r.abort());
  await page.goto(`${BASE}?auto=1&weather=clear&day=1${qs}`);
  await page.waitForFunction(() => window.__ready === true, null, { timeout: 90000 });
  await page.waitForFunction(() => window.__game.state === 'running', null, { timeout: 60000 });
  return page;
};
// zones (invulnerable so nothing ends the shot); the news board shot waits for a board in the readable band
for (const [name, dist] of [['1-faisal-avenue', 5], ['2-srinagar-chokepoint', 800], ['3-red-zone', 1700], ['4-d-chowk', 2700]]) {
  const page = await open(`&dist=${dist}`);
  await page.evaluate(() => { window.__game.invuln = 1e6; });
  await page.waitForTimeout(4000);
  await page.screenshot({ path: `${out}/${name}.png` });
  await page.context().close();
}
{
  const page = await open('&dist=5&news=demo');
  await page.evaluate(() => { window.__game.invuln = 1e6; });
  // wait until a board plate is on screen and big (projected height >= 130 px)
  await page.waitForFunction(() => {
    const g = window.__game, T = window.__THREE;
    for (const d of g.track.decor) { const nb = d.mesh.userData.newsBoard; if (!nb || !d.mesh.visible) continue;
      const bb = nb.mesh.geometry.boundingBox || (nb.mesh.geometry.computeBoundingBox(), nb.mesh.geometry.boundingBox);
      const p = (y) => new T.Vector3((bb.min.x + bb.max.x) / 2, y, bb.min.z).applyMatrix4(nb.mesh.matrixWorld);
      const a = p(bb.min.y).project(g.camera), c = p(bb.max.y).project(g.camera);
      if (Math.abs(a.y - c.y) * 400 >= 130 && Math.abs(a.x) < 0.75) return true; }
    return false; }, null, { timeout: 120000, polling: 100 });
  await page.screenshot({ path: `${out}/5-news-board.png` });
  await page.context().close();
}
for (const [name, mode] of [['6-standoff-offer', 'win'], ['7-standoff-win', 'win'], ['8-standoff-lose', 'lose']]) {
  const page = await open(`&rps=${mode}`);
  await page.evaluate(() => window.__game._die('caught'));
  await page.waitForSelector('[data-act="luck"]', { timeout: 60000 });
  if (name === '6-standoff-offer') {
    await page.waitForFunction(() => { const r = document.querySelector('.luck-ring .fg'); return r && parseFloat(r.style.strokeDashoffset) > 70; }, null, { timeout: 30000 });
    await page.evaluate(() => { window.__game.offerFreeze = true; });
    await page.screenshot({ path: `${out}/${name}.png` });
  } else {
    await page.click('[data-act="luck"]', { force: true });
    await page.waitForSelector('.rps [data-pick="rock"]', { timeout: 20000 });
    await page.evaluate(() => { window.__game.standoffRevealHold = 6000; window.__game.standoffHold = 12000; });
    await page.click('.rps [data-pick="rock"]', { force: true });
    await page.waitForSelector(`.rps[data-result="${mode}"]`, { timeout: 60000 });
    await page.waitForTimeout(2200);
    await page.screenshot({ path: `${out}/${name}.png` });
  }
  await page.context().close();
}
await b.close();
console.log('done');
