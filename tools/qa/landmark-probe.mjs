// Lists landmark/tunnel decor around a start distance: node tools/qa/landmark-probe.mjs [dist=1770]
import { chromium } from 'playwright';
const dist = process.argv[2] || '1770';
const b = await chromium.launch({ executablePath: process.env.CHROME, args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--no-sandbox'] });
const p = await b.newPage({ viewport: { width: 450, height: 800 } });
await p.goto((process.env.BASE || 'http://localhost:5201/') + '?auto=1&dist=' + dist);
await p.waitForFunction(() => window.__ready === true);
await p.waitForTimeout(1500);
console.log(await p.evaluate(() => {
  const g = window.__game;
  return JSON.stringify({ pz: Math.round(g.player.z), dist: Math.round(g.distance),
    lm: g.track.decor.filter((d) => /landmark|tunnel|overpass|gantry|bridge/.test(d.mesh.userData.poolName)).map((d) => [d.mesh.userData.poolName, Math.round(d.mesh.position.x), Math.round(d.z), d.mesh.visible]) });
}));
await b.close();
