// Share of the frame showing bare carriageway (|x| < 3.6 m, y ~ 0 on a road tile), via a 24x40 raycast
// grid through the live camera, averaged over a few frames per start distance.
// CHROME=... BASE=http://localhost:5201/ node tools/qa/road-share.mjs [dists=100,500,1000,1800,2200,2700]
import { chromium } from 'playwright';
const dists = (process.argv[2] || '100,500,1000,1800,2200,2700').split(',');
const b = await chromium.launch({ executablePath: process.env.CHROME, args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--no-sandbox'] });
const rows = [];
for (const d of dists) {
  const p = await b.newPage({ viewport: { width: 450, height: 800 }, isMobile: true, hasTouch: true });
  await p.goto((process.env.BASE || 'http://localhost:5201/') + '?auto=1&weather=clear&day=1&dist=' + d);
  await p.waitForFunction(() => window.__ready === true);
  let acc = 0, n = 0;
  for (let k = 0; k < 4; k++) {
    await p.waitForTimeout(700);
    const r = await p.evaluate(async () => {
      const THREE = await import('/node_modules/three/build/three.module.js');
      const g = window.__game; g.save.data.keys = 99;
      const rc = new THREE.Raycaster(); let road = 0, tot = 0;
      for (let i = 0; i < 24; i++) for (let j = 0; j < 40; j++) {
        rc.setFromCamera(new THREE.Vector2((i + 0.5) / 24 * 2 - 1, (j + 0.5) / 40 * 2 - 1), g.camera);
        const h = rc.intersectObjects(g.scene.children, true).find((x) => x.object.visible);
        tot++;
        if (!h) continue;
        let o = h.object; while (o.parent && !o.userData.poolName) o = o.parent;
        if (/^road_tile/.test(o.userData.poolName || '') && Math.abs(h.point.x) < 3.6 && h.point.y < 0.05) road++;
      }
      return road / tot;
    });
    acc += r; n++;
  }
  rows.push({ dist: d, roadShare: (100 * acc / n).toFixed(1) + '%' });
  await p.close();
}
console.table(rows);
await b.close();
