// Debug: what mesh is under a screen pixel? node tools/qa/pick-probe.mjs "1200&weather=clear&day=1" 225 60
import { chromium } from 'playwright';
const [, , q, px = '225', py = '60'] = process.argv;
const b = await chromium.launch({ executablePath: process.env.CHROME, args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--no-sandbox'] });
const p = await b.newPage({ viewport: { width: 450, height: 800 }, isMobile: true, hasTouch: true });
await p.goto((process.env.BASE || 'http://localhost:5201/') + '?auto=1&dist=' + q);
await p.waitForFunction(() => window.__ready === true);
await p.waitForTimeout(1500);
console.log(await p.evaluate(async ([px, py]) => {
  const THREE = await import('/node_modules/three/build/three.module.js');
  const g = window.__game;
  const rc = new THREE.Raycaster();
  rc.setFromCamera(new THREE.Vector2(px / 450 * 2 - 1, -(py / 800 * 2 - 1)), g.camera);
  const hits = rc.intersectObjects(g.scene.children, true).filter((h) => h.object.visible).slice(0, 5);
  return JSON.stringify(hits.map((h) => { let o = h.object, n = o.name; while (o.parent && !o.userData.poolName) o = o.parent; return [n, o.userData.poolName || o.name, +h.distance.toFixed(1)]; }));
}, [+px, +py]));
await b.close();
