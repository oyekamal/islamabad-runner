// Regression: no billboard geometry may sit inside the rider's corridor (|x| <= 3.4 m, 0.3 m <= y <= 6.6 m = rider
// top while jetpacking at FLY_ALTITUDE). Triangle AABBs, not mesh AABBs (merged meshes: see bridge-probe.mjs).
// CHROME=... BASE=http://localhost:5199/ node tools/qa/billboard-probe.mjs
import { chromium } from 'playwright';
const browser = await chromium.launch({ executablePath: process.env.CHROME, args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'] });
let bad = 0;
for (const dist of [60, 400, 900, 1700, 2650]) {
  const page = await browser.newPage({ viewport: { width: 450, height: 800 } });
  const errs = []; page.on('pageerror', (e) => errs.push(e.message));
  await page.goto((process.env.BASE || 'http://localhost:5199/') + `?auto=1&dist=${dist}`);
  await page.waitForFunction(() => window.__ready);
  await page.waitForTimeout(1500);
  const r = await page.evaluate(() => {
    const g = window.__game, out = { boards: 0, worst: null };
    const decor = g.track.decor.filter((d) => d.mesh && String(d.mesh.name).startsWith('billboard_'));
    for (const d of decor) {
      out.boards++;
      d.mesh.updateWorldMatrix(true, true);
      d.mesh.traverse((n) => {
        if (!n.isMesh || !n.geometry?.attributes.position) return;
        const pos = n.geometry.attributes.position, idx = n.geometry.index;
        const tc = idx ? idx.count / 3 : pos.count / 3, v = [0, 1, 2].map(() => new n.position.constructor());
        for (let t = 0; t < tc; t++) {
          for (let c = 0; c < 3; c++) { const k = idx ? idx.getX(t * 3 + c) : t * 3 + c; v[c].set(pos.getX(k), pos.getY(k), pos.getZ(k)).applyMatrix4(n.matrixWorld); }
          const minX = Math.min(v[0].x, v[1].x, v[2].x), maxX = Math.max(v[0].x, v[1].x, v[2].x);
          const minY = Math.min(v[0].y, v[1].y, v[2].y), maxY = Math.max(v[0].y, v[1].y, v[2].y);
          if (maxX < -3.4 || minX > 3.4 || maxY < 0.3 || minY > 6.6) continue;
          const w = { board: d.mesh.name, x: [+minX.toFixed(1), +maxX.toFixed(1)], y: [+minY.toFixed(1), +maxY.toFixed(1)], z: +v[0].z.toFixed(0), px: +d.mesh.position.x.toFixed(1) };
          if (!out.worst || maxX - minX > out.worst.x[1] - out.worst.x[0]) out.worst = w;
        }
      });
    }
    return out;
  });
  const fail = r.worst || errs.length;
  if (fail) bad++;
  console.log(`${fail ? 'FAIL' : 'PASS'} dist=${dist} boards=${r.boards} ${r.worst ? JSON.stringify(r.worst) : ''} errs=${errs.length}`);
  await page.close();
}
await browser.close();
process.exit(bad ? 1 : 0);
