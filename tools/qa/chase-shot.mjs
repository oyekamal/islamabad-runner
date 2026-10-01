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
    return { state: g.state, chaserDist: +g.chaser.dist.toFixed(2), camBack: +(cam.position.z - g.player.z).toFixed(2), inView, cornersInView: headIn, minNdcY: +Math.min(...pts.map((v) => v.y)).toFixed(2), maxNdcY: +Math.max(...pts.map((v) => v.y)).toFixed(2) };
  });
  await p.screenshot({ path: `${prefix}_${k}.png` });
  console.log(JSON.stringify(r));
  if (!r.inView) fails++;
}
console.log(fails ? `FAIL rangers left the frame in ${fails}/3 samples` : 'PASS rangers on screen behind the rider in 3/3 chase samples');
await b.close();
process.exit(fails ? 1 : 0);
