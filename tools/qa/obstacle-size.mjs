// On-screen size + contrast of obstacles 30 m ahead of the rider, plus where the horizon sits.
// Places one visual copy of each obstacle prop in the centre lane 30 m ahead (measurement only: no
// collider is added), projects its world box through the live camera and reads back the pixels.
// CHROME=... BASE=http://localhost:5201/ node tools/qa/obstacle-size.mjs [dist=300]
import { chromium } from 'playwright';
const dist = process.argv[2] || '300';
const NAMES = ['police_barricade', 'road_closed_gantry', 'cones', 'tyre_stack', 'container_0', 'container_truck', 'army_jeep'];
const b = await chromium.launch({ executablePath: process.env.CHROME, args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--no-sandbox'] });
const p = await b.newPage({ viewport: { width: 450, height: 800 }, isMobile: true, hasTouch: true });
await p.goto((process.env.BASE || 'http://localhost:5201/') + '?auto=1&weather=clear&day=1&dist=' + dist);
await p.waitForFunction(() => window.__ready === true);
await p.waitForTimeout(1500);
const rows = await p.evaluate(async (NAMES) => {
  const THREE = await import('/node_modules/three/build/three.module.js');
  const g = window.__game; g.save.data.keys = 99;
  g.pause && g.pause();
  // clear the lane so nothing else covers the sample
  for (const o of g.track.obstacles) for (const m of o.meshes || []) m.visible = false;
  g.track.coins.mesh.visible = false;
  const out = [];
  const cam = g.camera;
  // horizon: project a far point straight ahead at y=0
  cam.updateMatrixWorld();
  const hz = new THREE.Vector3(cam.position.x, 0, g.player.z - 2000).project(cam);
  for (const name of NAMES) {
    const m = g.assets.prop(name); m.position.set(0, 0, g.player.z - 30); g.scene.add(m);
    if (name === 'army_jeep') m.rotation.y = 0;
    g._render();
    const box = new THREE.Box3().setFromObject(m);
    let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
    for (const x of [box.min.x, box.max.x]) for (const y of [box.min.y, box.max.y]) for (const z of [box.min.z, box.max.z]) {
      const v = new THREE.Vector3(x, y, z).project(cam);
      const sx = (v.x + 1) / 2 * 450, sy = (1 - v.y) / 2 * 800;
      x0 = Math.min(x0, sx); x1 = Math.max(x1, sx); y0 = Math.min(y0, sy); y1 = Math.max(y1, sy);
    }
    const gl = g.renderer.getContext(); const W = gl.drawingBufferWidth, H = gl.drawingBufferHeight;
    const buf = new Uint8Array(W * H * 4); gl.readPixels(0, 0, W, H, gl.RGBA, gl.UNSIGNED_BYTE, buf);
    const px = (sx, sy) => { const k = ((H - 1 - Math.floor(sy / 800 * H)) * W + Math.floor(sx / 450 * W)) * 4; return [buf[k], buf[k + 1], buf[k + 2]]; };
    const lum = (c) => 0.299 * c[0] + 0.587 * c[1] + 0.114 * c[2];
    let si = 0, sc = [0, 0, 0], n = 0;
    for (let yy = y0 + 1; yy < y1; yy += 1) for (let xx = x0 + 1; xx < x1; xx += 1) { const c = px(xx, yy); sc[0] += c[0]; sc[1] += c[1]; sc[2] += c[2]; n++; }
    const inner = sc.map((v) => Math.round(v / Math.max(1, n)));
    const road = px((x0 + x1) / 2, Math.min(799, y1 + 6));
    const sat = (c) => { const mx = Math.max(...c), mn = Math.min(...c); return mx ? (mx - mn) / mx : 0; };
    out.push({ name, wPx: Math.round(x1 - x0), hPx: Math.round(y1 - y0), areaPx: Math.round((x1 - x0) * (y1 - y0)), meanRGB: inner.join(','), roadRGB: road.join(','),
      lumDiff: Math.round(Math.abs(lum(inner) - lum(road))), sat: +sat(inner).toFixed(2) });
    g.scene.remove(m);
  }
  out.push({ name: 'HORIZON % down', wPx: +(((1 - hz.y) / 2) * 100).toFixed(1) });
  // line-up for the eye: three obstacles across the lanes at 30 m, one more set at 45 m
  const lineup = [['police_barricade', -2.2, 30], ['cones', 0, 30], ['tyre_stack', 2.2, 30], ['army_jeep', -2.2, 52], ['road_closed_gantry', 0, 45], ['container_truck', 2.2, 52]];
  for (const [n, x, dz] of lineup) { const m = g.assets.prop(n); m.position.set(x, 0, g.player.z - dz); g.scene.add(m); }
  g._render();
  return out;
}, NAMES);
await p.addStyleTag({ content: 'body > *:not(canvas) { display: none !important; }' });
await p.waitForTimeout(150);
await p.screenshot({ path: process.env.SHOT || 'shots/obstacles30.png' });
console.table(rows);
await b.close();
