// Debug: screenshot with decor matching a regex hidden: node tools/qa/hide-probe.mjs out.png "1200&weather=clear&day=1" "bridge"
import { chromium } from 'playwright';
const [, , out, q, re] = process.argv;
const b = await chromium.launch({ executablePath: process.env.CHROME, args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--no-sandbox'] });
const p = await b.newPage({ viewport: { width: 450, height: 800 }, isMobile: true, hasTouch: true });
await p.goto((process.env.BASE || 'http://localhost:5201/') + '?auto=1&dist=' + q);
await p.waitForFunction(() => window.__ready === true);
await p.waitForTimeout(1500);
console.log(await p.evaluate((re) => {
  const g = window.__game; const r = new RegExp(re); const hit = [];
  g.scene.traverse((o) => { if (o.isMesh && r.test((o.parent && o.parent.userData.poolName) || o.userData.poolName || o.name)) { o.visible = false; hit.push(o.name); } });
  return hit.slice(0, 20).join(',');
}, re));
await p.waitForTimeout(400);
await p.screenshot({ path: out });
await b.close();
