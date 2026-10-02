// Fails if any visible scenery mesh renders as a big near-black area in daylight.
// Raycasts a 45x80 grid per start distance, reads the rendered pixel, groups by prop name, and flags a
// prop when >= 1.5% of the frame is that prop at value max(R,G,B) < 40 (tyres/outlines are far smaller than that).
// Also reports, for the flagged props, the mean baked vertex colour of the hit faces (root-cause hint).
// CHROME=... BASE=http://localhost:5201/ node tools/qa/dark-probe.mjs [dists]
import { chromium } from 'playwright';
const dists = (process.argv[2] || '100,500,1000,1400,1800,2200,2700').split(',');
const b = await chromium.launch({ executablePath: process.env.CHROME, args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--no-sandbox'] });
let fails = 0;
for (const d of dists) {
  const p = await b.newPage({ viewport: { width: 450, height: 800 }, isMobile: true, hasTouch: true });
  await p.goto((process.env.BASE || 'http://localhost:5201/') + '?auto=1&weather=clear&day=1&dist=' + d);
  await p.waitForFunction(() => window.__ready === true);
  await p.waitForTimeout(2000);
  const r = await p.evaluate(async () => {
    const THREE = await import('/node_modules/three/build/three.module.js');
    const g = window.__game; g.save.data.keys = 99; g.pause && g.pause();
    g._render();
    const gl = g.renderer.getContext(); const W = gl.drawingBufferWidth, H = gl.drawingBufferHeight;
    const buf = new Uint8Array(W * H * 4); gl.readPixels(0, 0, W, H, gl.RGBA, gl.UNSIGNED_BYTE, buf);
    const rc = new THREE.Raycaster(); const stats = {}; const N = 45 * 80;
    for (let i = 0; i < 45; i++) for (let j = 0; j < 80; j++) {
      const px = (i + 0.5) * 10, py = (j + 0.5) * 10;
      rc.setFromCamera(new THREE.Vector2(px / 450 * 2 - 1, -(py / 800 * 2 - 1)), g.camera);
      const h = rc.intersectObjects(g.scene.children, true).find((x) => x.object.visible);
      if (!h) continue;
      let o = h.object; while (o.parent && !o.userData.poolName) o = o.parent;
      const name = o.userData.poolName || h.object.name || '?';
      const k = ((H - 1 - Math.floor(py / 800 * H)) * W + Math.floor(px / 450 * W)) * 4;
      const lum = Math.max(buf[k], buf[k + 1], buf[k + 2]);   // HSV value: saturated reds/blues are not 'black'
      const s = stats[name] || (stats[name] = { n: 0, dark: 0, vc: [0, 0, 0], vcn: 0 });
      s.n++;
      if (lum < 40) {
        s.dark++; (window.__darkPts = window.__darkPts || []).push([px, py, name]);
        const col = h.object.geometry.attributes.color;
        if (col && h.face) { for (const vi of [h.face.a, h.face.b, h.face.c]) { s.vc[0] += col.getX(vi); s.vc[1] += col.getY(vi); s.vc[2] += col.getZ(vi); s.vcn++; } }
      }
    }
    return Object.entries(stats).filter(([, s]) => s.dark / N >= 0.015).map(([n, s]) => ({ prop: n, darkPctOfFrame: +(100 * s.dark / N).toFixed(1), meanVertexColour: s.vcn ? s.vc.map((v) => +(v / s.vcn).toFixed(2)).join(',') : '-' }));
  });
  if (r.length && process.env.MARK) { await p.addStyleTag({ content: 'body > *:not(canvas) { display: none !important; }' }); const pts = await p.evaluate(() => window.__darkPts); await p.evaluate((pts) => { for (const [x, y, n] of pts) { const e = document.createElement('div'); e.style.cssText = `position:fixed;left:${x - 3}px;top:${y - 3}px;width:6px;height:6px;background:magenta;z-index:99;display:block!important`; document.documentElement.appendChild(e); } }, pts); await p.screenshot({ path: `${process.env.MARK}_d${d}.png` }); }
  console.log('dist', d, r.length ? 'DARK: ' + JSON.stringify(r) : 'ok');
  if (r.length) fails++;
  await p.close();
}
console.log(fails ? `FAIL near-black scenery in ${fails}/${dists.length} frames` : 'PASS no near-black scenery areas');
await b.close();
process.exit(fails ? 1 : 0);
