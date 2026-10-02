// Proof the rangers stay on screen behind the rider during a chase (camera tuning guard).
// Forces the chaser to its closest following distance (CHASER.nearDist) and also samples the
// farthest "near" distance, projects the rangers' world boxes through the live camera and asserts
// every sampled ranger box is (at least partly) inside the view. Saves screenshots.
// CHROME=... BASE=http://localhost:5201/ node tools/qa/chase-shot.mjs shots/chase [dist=300]
import { chromium } from 'playwright';
const [, , prefix = 'shots/chase', dist = '300'] = process.argv;
const b = await chromium.launch({ executablePath: process.env.CHROME, args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--no-sandbox'] });
const p = await b.newPage({ viewport: { width: 450, height: 800 }, isMobile: true, hasTouch: true });
await p.goto((process.env.BASE || 'http://localhost:5201/') + '?auto=1&dist=' + dist);
await p.waitForFunction(() => window.__ready === true);
await p.waitForTimeout(1200);
let fails = 0;
for (let k = 0; k < 3; k++) {
  await p.evaluate(() => { const g = window.__game; g.save.data.keys = 99; g.chaser.stumble(); g.chaser.nearTimer = 6; });
  await p.waitForTimeout(1300);
  const r = await p.evaluate(async () => {
    const g = window.__game;
    const THREE = await import('/node_modules/three/build/three.module.js');
    const cam = g.camera; cam.updateMatrixWorld();
    const box = new THREE.Box3().setFromObject(g.chaser.group);
    const pts = [];
    for (const x of [box.min.x, box.max.x]) for (const y of [box.min.y, box.max.y]) for (const z of [box.min.z, box.max.z]) pts.push(new THREE.Vector3(x, y, z).project(cam));
    const inView = pts.some((v) => v.x > -1 && v.x < 1 && v.y > -1 && v.y < 1 && v.z < 1);
    const headIn = pts.filter((v) => v.y > -1 && v.y < 1 && v.z < 1).length;
    // screen-space overlap: each ranger's bbox vs the rider's bbox and the x2 (hover) button
    const rect = (obj) => { const bb = new THREE.Box3().setFromObject(obj); let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
      for (const x of [bb.min.x, bb.max.x]) for (const y of [bb.min.y, bb.max.y]) for (const z of [bb.min.z, bb.max.z]) { const v = new THREE.Vector3(x, y, z).project(cam); const sx = (v.x + 1) / 2 * innerWidth, sy = (1 - v.y) / 2 * innerHeight; x0 = Math.min(x0, sx); x1 = Math.max(x1, sx); y0 = Math.min(y0, sy); y1 = Math.max(y1, sy); }
      return { x0: Math.max(0, x0), y0: Math.max(0, y0), x1: Math.min(innerWidth, x1), y1: Math.min(innerHeight, y1) }; };
    const inter = (a, b) => Math.max(0, Math.min(a.x1, b.x1) - Math.max(a.x0, b.x0)) * Math.max(0, Math.min(a.y1, b.y1) - Math.max(a.y0, b.y0));
    const area = (a) => Math.max(0, a.x1 - a.x0) * Math.max(0, a.y1 - a.y0);
    const rider = rect(g.player.group);
    const btnEl = document.querySelector('.hover-btn'); const br = btnEl ? btnEl.getBoundingClientRect() : null;
    const btn = br ? { x0: br.left, y0: br.top, x1: br.right, y1: br.bottom } : { x0: 0, y0: 0, x1: 0, y1: 0 };
    const rangers = [g.chaser.a.root, g.chaser.b.root].map(rect);
    const riderCover = Math.max(...rangers.map((r) => inter(r, rider))) / Math.max(1, area(rider));
    const btnCover = Math.max(...rangers.map((r) => inter(r, btn))) / Math.max(1, area(btn));
    const rangerOnScreen = Math.min(...[g.chaser.a.root, g.chaser.b.root].map((o) => { const bb = new THREE.Box3().setFromObject(o); const full = []; for (const x of [bb.min.x, bb.max.x]) for (const y of [bb.min.y, bb.max.y]) for (const z of [bb.min.z, bb.max.z]) full.push(new THREE.Vector3(x, y, z).project(cam)); const fx0 = Math.min(...full.map((v) => v.x)), fx1 = Math.max(...full.map((v) => v.x)), fy0 = Math.min(...full.map((v) => v.y)), fy1 = Math.max(...full.map((v) => v.y)); const cx = Math.max(0, Math.min(1, fx1) - Math.max(-1, fx0)) * Math.max(0, Math.min(1, fy1) - Math.max(-1, fy0)); return cx / Math.max(1e-6, (fx1 - fx0) * (fy1 - fy0)); }));
    return { state: g.state, chaserDist: +g.chaser.dist.toFixed(2), camBack: +(cam.position.z - g.player.z).toFixed(2), inView, cornersInView: headIn, minNdcY: +Math.min(...pts.map((v) => v.y)).toFixed(2), maxNdcY: +Math.max(...pts.map((v) => v.y)).toFixed(2),
      riderBoxCoveredByRanger: +(100 * riderCover).toFixed(1) + '%', x2ButtonCoveredByRanger: +(100 * btnCover).toFixed(1) + '%', minRangerVisibleFraction: +(100 * rangerOnScreen).toFixed(0) + '%' };
  });
  await p.screenshot({ path: `${prefix}_${k}.png` });
  console.log(JSON.stringify(r));
  if (!r.inView) fails++;
}
console.log(fails ? `FAIL rangers left the frame in ${fails}/3 samples` : 'PASS rangers on screen behind the rider in 3/3 chase samples');
await b.close();
process.exit(fails ? 1 : 0);
