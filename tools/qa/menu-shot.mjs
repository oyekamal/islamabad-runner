#!/usr/bin/env node
// Home-screen screenshots at several viewports, weather badge forced to a real-looking reading.
// CHROME=... BASE=http://localhost:5199/ node tools/qa/menu-shot.mjs <outDir> [sizes WxH,WxH]
import { chromium } from 'playwright';
const CHROME = process.env.CHROME || '/home/oye/.cache/ms-playwright/chromium-1217/chrome-linux64/chrome';
const BASE = process.env.BASE || 'http://localhost:5199/';
const out = process.argv[2] || 'shots/menu';
const sizes = (process.argv[3] || '360x640,412x892,450x800,768x1024,1280x720').split(',');
const browser = await chromium.launch({ executablePath: CHROME, args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--no-sandbox'] });
for (const sz of sizes) {
  const [w, h] = sz.split('x').map(Number);
  const page = await browser.newPage({ viewport: { width: w, height: h }, hasTouch: true, isMobile: w < 800 });
  page.on('pageerror', (e) => console.log('PAGEERROR', e.message));
  await page.addInitScript(() => { try { localStorage.setItem('islamabad-runner-save-v1', JSON.stringify({ playerName: 'Muhammad Kamal', totalRuns: 3, tutorialDone: true, coins: 12450, keys: 3, highScore: 48210, bestDistance: 2210 })); } catch (e) {} });
  await page.goto(BASE);
  await page.waitForFunction(() => window.__ready === true, null, { timeout: 60000 });
  await page.waitForTimeout(2500);
  await page.evaluate(() => { const g = window.__game; g.weather.state = { ...(g.weather.state || {}), bucket: 'clear', tempC: 31, is_day: true, source: 'live' }; g.weather._emit?.(); if (new URLSearchParams(location.search).has('x')) {} window.__ui.setUpdateState(window.__UPD || 'available'); });
  await page.waitForTimeout(800);
  await page.screenshot({ path: `${out}/${sz}.png` });
  // every visible control must sit fully inside the viewport (the bug: weather at x=427 and gear at x=509 on a 360 px phone)
  const off = await page.evaluate(() => [...document.querySelectorAll('#menu button, #menu .pill, #menu .nav-btn, #menu .update-strip')].map((e) => { const r = e.getBoundingClientRect(); return { n: (e.className || e.dataset.act || e.tagName) + '', r }; }).filter(({ r }) => r.width && (r.left < -0.5 || r.right > innerWidth + 0.5 || r.bottom > innerHeight + 0.5)).map(({ n, r }) => `${n}@${Math.round(r.left)}..${Math.round(r.right)}`));
  console.log(off.length ? 'FAIL' : 'PASS', sz, off.join(' '));
  console.log(sz, await page.evaluate(() => [...document.querySelectorAll('#menu .topbar > *')].map((e) => { const r = e.getBoundingClientRect(); return `${e.className.split(' ').join('.')}@${Math.round(r.x)},${Math.round(r.y)} ${Math.round(r.width)}x${Math.round(r.height)}`; }).join(' | ')));
  await page.close();
}
await browser.close();
