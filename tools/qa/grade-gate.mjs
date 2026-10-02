// A/B gate for the colour grade: identical seeded scenes rendered with and without the grade
// (?nograde=1). Reports mean frame luminance (vignette included, HUD hidden), mid-road colour,
// Margalla ridge colour and the Faisal Mosque white, and FAILS if any zone is > 5 luma darker or the
// grade pulls the mosque white down (below 225 and more than 6 under the ungraded value).
// CHROME=... BASE=http://localhost:5201/ node tools/qa/grade-gate.mjs [dists]
import { chromium } from 'playwright';
import { writeFileSync } from 'node:fs';
const dists = (process.argv[2] || '100,500,1000,1400,1800,2200,2700').split(',');
const b = await chromium.launch({ executablePath: process.env.CHROME, args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--no-sandbox'] });
const seed = `(() => { let s = 12345; Math.random = () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; })();`;
async function measure(d, nograde) {
  const p = await b.newPage({ viewport: { width: 450, height: 800 }, isMobile: true, hasTouch: true });
  await p.addInitScript(seed);
  await p.goto((process.env.BASE || 'http://localhost:5201/') + `?auto=1&weather=clear&day=1&dist=${d}${nograde ? '&nograde=1' : ''}`);
  await p.waitForFunction(() => window.__ready === true);
  await p.waitForTimeout(1500);
  await p.evaluate(() => { const g = window.__game; g.save.data.keys = 99; g.pause && g.pause(); });
  await p.addStyleTag({ content: '#ui { display: none !important; }' });
  await p.waitForTimeout(300);
  const cls = await p.evaluate(async () => {
    const THREE = await import('/node_modules/three/build/three.module.js');
    const g = window.__game; const rc = new THREE.Raycaster(); const out = { road: [], ridge: [], mosque: [] };
    for (let i = 0; i < 45; i++) for (let j = 0; j < 80; j++) {
      const px = (i + 0.5) * 10, py = (j + 0.5) * 10;
      rc.setFromCamera(new THREE.Vector2(px / 450 * 2 - 1, -(py / 800 * 2 - 1)), g.camera);
      const h = rc.intersectObjects(g.scene.children, true).find((x) => x.object.visible); if (!h) continue;
      let o = h.object, name = ''; while (o) { name = o.userData.poolName || o.name || name; if (o.userData.poolName || /margalla|faisal/.test(o.name)) break; o = o.parent; }
      if (/^road_tile/.test(name) && Math.abs(h.point.x) < 3.6 && h.point.y < 0.05) out.road.push([px, py]);
      else if (/margalla/.test(name)) out.ridge.push([px, py]);
      else if (/faisal/.test(name)) out.mosque.push([px, py]);
    }
    return out;
  });
  const shot = await p.screenshot();
  const png = await p.evaluate(async (b64) => { const img = new Image(); img.src = 'data:image/png;base64,' + b64; await img.decode(); const c = document.createElement('canvas'); c.width = img.width; c.height = img.height; const x = c.getContext('2d'); x.drawImage(img, 0, 0); return Array.from(x.getImageData(0, 0, c.width, c.height).data); }, shot.toString('base64'));
  await p.close();
  const W = 450; const at = (x, y) => { const k = (Math.floor(y) * W + Math.floor(x)) * 4; return [png[k], png[k + 1], png[k + 2]]; };
  const mean = (pts) => { if (!pts.length) return null; const s = [0, 0, 0]; for (const [x, y] of pts) { const c = at(x, y); s[0] += c[0]; s[1] += c[1]; s[2] += c[2]; } return s.map((v) => Math.round(v / pts.length)); };
  let L = 0, n = 0; for (let y = 2; y < 800; y += 6) for (let x = 2; x < 450; x += 6) { const c = at(x, y); L += 0.299 * c[0] + 0.587 * c[1] + 0.114 * c[2]; n++; }
  // mosque white = the brightest 10% of mosque pixels (its sunlit white facets / minarets)
  const mz = cls.mosque.map(([x, y]) => at(x, y)).map((c) => Math.min(...c)).sort((a, b2) => b2 - a);
  return { lum: +(L / n).toFixed(1), road: mean(cls.road), ridge: mean(cls.ridge), mosqueWhite: mz.length >= 5 ? mz[Math.floor(mz.length * 0.1)] : null, shot };
}
const rows = []; let fail = 0;
for (const d of dists) {
  const a = await measure(d, true), g = await measure(d, false);
  if (process.env.SHOTS) { writeFileSync(`${process.env.SHOTS}_d${d}_nograde.png`, a.shot); writeFileSync(`${process.env.SHOTS}_d${d}_grade.png`, g.shot); }
  const dl = +(g.lum - a.lum).toFixed(1);
  // mosque: the grade must not grey it -- no more than 6 below the ungraded white (which can itself be
  // < 225 when only a fogged/shaded copy is in frame)
  const bad = dl < -5 || (g.mosqueWhite != null && a.mosqueWhite != null && g.mosqueWhite < Math.min(225, a.mosqueWhite - 6));
  if (bad) fail++;
  rows.push({ dist: d, lumNoGrade: a.lum, lumGrade: g.lum, dLum: dl, road: (g.road || []).join(','), roadNoGrade: (a.road || []).join(','), ridge: (g.ridge || []).join(','), mosqueWhite: g.mosqueWhite ?? '-', mosqueNoGrade: a.mosqueWhite ?? '-', ok: !bad });
}
console.table(rows);
console.log(fail ? `FAIL grade gate in ${fail} zones` : 'PASS grade gate');
await b.close();
process.exit(fail ? 1 : 0);
