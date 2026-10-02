// Mean screen colour of the bare road and of the Margalla ridge band, per start distance.
// Raycasts a 45x80 grid to classify pixels (road tile carriageway / margalla_hills), screenshots the same
// frame (game paused for the two steps) and averages the screenshot pixels in each class.
// CHROME=... BASE=http://localhost:5201/ node tools/qa/colour-probe.mjs [dists]
import { chromium } from 'playwright';
const dists = (process.argv[2] || '100,500,1000,1400,1800,2200,2700').split(',');
const b = await chromium.launch({ executablePath: process.env.CHROME, args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--no-sandbox'] });
const rows = [];
for (const d of dists) {
  const p = await b.newPage({ viewport: { width: 450, height: 800 }, isMobile: true, hasTouch: true });
  await p.goto((process.env.BASE || 'http://localhost:5201/') + '?auto=1&weather=clear&day=1&dist=' + d);
  await p.waitForFunction(() => window.__ready === true);
  await p.waitForTimeout(2000);
  await p.evaluate(() => { const g = window.__game; g.save.data.keys = 99; g.pause && g.pause(); });
  await p.waitForTimeout(300);
  const cls = await p.evaluate(async () => {
    const THREE = await import('/node_modules/three/build/three.module.js');
    const g = window.__game; const rc = new THREE.Raycaster(); const out = { road: [], ridge: [], sky: [] };
    for (let i = 0; i < 45; i++) for (let j = 0; j < 80; j++) {
      const px = (i + 0.5) * 10, py = (j + 0.5) * 10;
      rc.setFromCamera(new THREE.Vector2(px / 450 * 2 - 1, -(py / 800 * 2 - 1)), g.camera);
      const h = rc.intersectObjects(g.scene.children, true).find((x) => x.object.visible);
      if (!h) continue;
      let o = h.object; let name = '';
      while (o) { name = o.userData.poolName || o.name || name; if (o.userData.poolName || /margalla/.test(o.name)) break; o = o.parent; }
      if (/^road_tile/.test(name) && Math.abs(h.point.x) < 3.6 && h.point.y < 0.05) out.road.push([px, py]);
      else if (/margalla/.test(name)) out.ridge.push([px, py]);
      else if (h.object === g.sky && h.point.y - g.camera.position.y < 0.12 * h.distance) out.skyLow = (out.skyLow || []).concat([[px, py]]);
    }
    g._render();   // read straight back from the GL buffer (pre-UI, already sRGB)
    const gl = g.renderer.getContext(); const W = gl.drawingBufferWidth, H = gl.drawingBufferHeight;
    const buf = new Uint8Array(W * H * 4); gl.readPixels(0, 0, W, H, gl.RGBA, gl.UNSIGNED_BYTE, buf);
    const mean = (pts) => { if (!pts.length) return '-'; const s = [0, 0, 0]; for (const [x, y] of pts) { const k = ((H - 1 - Math.floor(y / 800 * H)) * W + Math.floor(x / 450 * W)) * 4; s[0] += buf[k]; s[1] += buf[k + 1]; s[2] += buf[k + 2]; } return s.map((v) => Math.round(v / pts.length)).join(','); };
    return { road: mean(out.road), roadPts: out.road.length, ridge: mean(out.ridge), ridgePts: out.ridge.length, skyHorizon: mean(out.skyLow || []), skyPts: (out.skyLow || []).length };
  });
  rows.push({ dist: d, ...cls });
  await p.close();
}
console.table(rows);
await b.close();
