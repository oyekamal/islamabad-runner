// Per-prop triangle / mesh / material counts, straight from the loaded GLBs.
// CHROME=... BASE=http://localhost:5201/ node tools/qa/prop-stats.mjs [filter]
import { chromium } from 'playwright';
const filter = process.argv[2] || '';
const browser = await chromium.launch({
  executablePath: process.env.CHROME || undefined,
  args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--no-sandbox'],
});
const page = await browser.newPage({ viewport: { width: 300, height: 400 } });
await page.goto(process.env.BASE || 'http://localhost:5201/');
await page.waitForFunction(() => window.__ready === true, null, { timeout: 60000 });
const rows = await page.evaluate((filter) => {
  const out = [];
  const props = window.__game.assets.props;
  for (const [name, root] of Object.entries(props)) {
    if (filter && !name.includes(filter)) continue;
    let tris = 0, meshes = 0, groups = 0; const mats = new Set();
    root.traverse((o) => {
      if (!o.isMesh) return;
      meshes++;
      const g = o.geometry; tris += (g.index ? g.index.count : g.attributes.position.count) / 3;
      groups += Math.max(1, g.groups.length);
      (Array.isArray(o.material) ? o.material : [o.material]).forEach((m) => mats.add(m.name));
    });
    out.push({ name, tris, meshes, drawCalls: groups, mats: [...mats].join(',') });
  }
  return out;
}, filter);
console.table(rows);
await browser.close();
