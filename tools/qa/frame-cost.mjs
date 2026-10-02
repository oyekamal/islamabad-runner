// Frame-time cost of the colour grade: times 40 forced renders of the same paused frame, grade on vs off.
// CHROME=... BASE=http://localhost:5201/ node tools/qa/frame-cost.mjs
import { chromium } from 'playwright';
const b = await chromium.launch({ executablePath: process.env.CHROME, args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--no-sandbox'] });
const seed = `(() => { let s = 777; Math.random = () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; })();`;
const out = {};
for (const ng of [true, false, true, false]) {
  const p = await b.newPage({ viewport: { width: 450, height: 800 } });
  await p.addInitScript(seed);
  await p.goto((process.env.BASE || 'http://localhost:5201/') + '?auto=1&weather=clear&day=1&dist=1000' + (ng ? '&nograde=1' : ''));
  await p.waitForFunction(() => window.__ready === true);
  await p.waitForTimeout(1500);
  const ms = await p.evaluate(() => {
    const g = window.__game; g.pause(); const gl = g.renderer.getContext(); const px = new Uint8Array(4);
    for (let i = 0; i < 5; i++) { g._render(); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); }
    const t = performance.now();
    for (let i = 0; i < 40; i++) { g._render(); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); }
    return (performance.now() - t) / 40;
  });
  (out[ng ? 'noGradeMs' : 'gradeMs'] ||= []).push(+ms.toFixed(1));
  await p.close();
}
console.log(JSON.stringify(out));
await b.close();
