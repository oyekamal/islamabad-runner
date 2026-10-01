// node tools/qa/gallery-shot.mjs out.png "p=a,b&yaw=30&d=30&h=5" [w=1200] [h=700]
import { chromium } from 'playwright';
const [, , out, query = '', w = '1200', h = '700'] = process.argv;
const browser = await chromium.launch({
  executablePath: process.env.CHROME || undefined,
  args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--no-sandbox', '--ignore-gpu-blocklist'],
});
const page = await browser.newPage({ viewport: { width: +w, height: +h } });
const logs = [];
page.on('pageerror', (e) => logs.push('PAGEERROR ' + e.message));
page.on('console', (m) => { if (m.type() === 'error') logs.push(m.text()); });
await page.goto((process.env.BASE || 'http://localhost:5201/') + 'tools/qa/gallery.html?' + query);
await page.waitForFunction(() => window.__done === true, null, { timeout: 60000 }).catch(() => logs.push('timeout'));
await page.waitForTimeout(300);
await page.screenshot({ path: out });
console.log(await page.evaluate(() => document.getElementById('info').textContent));
if (logs.length) console.log(logs.join('\n'));
await browser.close();
