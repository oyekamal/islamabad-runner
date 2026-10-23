#!/usr/bin/env node
// Banter (Banter.js): captions show ranger then rider, the ranger jogs into frame, then everything resets; the shuffled
// bag deals every exchange once before any repeat and survives a reload; nothing speaks with voice off.
// CHROME=... BASE=http://localhost:5199/ node tools/qa/banter-probe.mjs
import { chromium } from 'playwright';
const CHROME = process.env.CHROME || '/home/oye/.cache/ms-playwright/chromium-1217/chrome-linux64/chrome';
const BASE = process.env.BASE || 'http://localhost:5199/';
const browser = await chromium.launch({ executablePath: CHROME, args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--no-sandbox', '--autoplay-policy=no-user-gesture-required'] });
let failed = 0;
const verdict = (n, ok, ev) => { console.log(`${ok ? 'PASS' : 'FAIL'} — ${n}: ${ev}`); if (!ok) failed++; };
async function open(voice, extra = '') {
  const page = await browser.newPage({ viewport: { width: 450, height: 800 } });
  const errs = []; page.on('pageerror', (e) => errs.push(e.message));
  await page.addInitScript((v) => { if (!localStorage.getItem('islamabad-runner-save-v1')) localStorage.setItem('islamabad-runner-save-v1', JSON.stringify({ playerName: 'T', totalRuns: 5, tutorialDone: true, coins: 99, keys: 3, settings: { music: false, sfx: true, voice: v, haptics: false, quality: 'auto' } })); }, voice);
  await page.goto(BASE + '?auto=1' + extra);
  await page.waitForFunction(() => window.__ready === true, null, { timeout: 60000 });
  await page.evaluate(() => { const g = window.__game; g.audio.init(); g.player.invulnerable = true; });
  return { page, errs };
}
// (a) an exchange plays end to end
{
  const { page, errs } = await open(true);
  await page.evaluate(() => { window.__game.run.time = 30; window.__game.banter.next = 0.05; });
  await page.evaluate(() => { const g = window.__game; setInterval(() => { if (g.banter.step === 'idle') { g.chaser.nearTimer = 0; g.banter.next = Math.min(g.banter.next, 0.05); } }, 30); });   // the auto-run bot stumbles; keep the lane calm
  const seen = { ranger: null, rider: null, rangerVisible: false };
  for (let i = 0; i < 5000 && !(seen.ranger && seen.rider); i++) {
    await page.waitForTimeout(60);
    const s = await page.evaluate(() => ({ r: document.querySelector('.banter.ranger span')?.textContent || null, b: document.querySelector('.banter.rider span')?.textContent || null, vis: window.__game.chaser.group.visible }));
    if (s.r) { seen.ranger = s.r; seen.rangerVisible ||= s.vis; }
    if (s.b) seen.rider = s.b;
  }
  verdict('exchange plays', !!(seen.ranger && seen.rider), `ranger="${seen.ranger}" rider="${seen.rider}"`);
  verdict('ranger jogs into frame', seen.rangerVisible, `visible=${seen.rangerVisible}`);
  await page.waitForFunction(() => !document.querySelector('.banter') && window.__game.banter.step === 'idle', null, { timeout: 240000 }).then(() => verdict('captions clear after the exchange', true, 'idle'), () => verdict('captions clear after the exchange', false, 'stuck'));
  const loaded = await page.evaluate(() => ({ n: window.__game.audio.voice.buffers.size, ids: [...window.__game.audio.voice.buffers.keys()].filter((i) => /^b[xc]/.test(i)).length }));
  verdict('real banter clips decoded and played', loaded.ids >= 2, `banter buffers=${loaded.ids}`);
  verdict('no page errors', errs.length === 0, errs.join(' | '));
  await page.close();
}
// (b) no repeats until the bag is empty, and the bag survives a reload
{
  const { page } = await open(true);
  const r = await page.evaluate(async () => {
    const b = window.__game.banter, n = JSON.parse(localStorage.getItem('islamabad-runner-banter-v1') || '{"n":0}').n || b.bag.length;
    const ids = []; for (let i = 0; i < n; i++) ids.push(b._deal().id);
    for (let i = 0; i < 3; i++) b._deal();      // 3 into the next shuffle
    return { n, uniq: new Set(ids).size, saved: JSON.parse(localStorage.getItem('islamabad-runner-banter-v1')).bag.length };
  });
  verdict('every exchange dealt once before a repeat', r.uniq === r.n, `${r.uniq}/${r.n}`);
  await page.reload(); await page.waitForFunction(() => window.__ready === true, null, { timeout: 60000 });
  const after = await page.evaluate(() => window.__game.banter.bag.length);
  verdict('bag persists across reload', after === r.saved, `saved=${r.saved} after reload=${after}`);
  await page.close();
}
// (c) voice off => silent captions too
{
  const { page } = await open(false);
  await page.evaluate(() => { window.__game.run.time = 30; window.__game.banter.next = 0.05; });
  await page.waitForTimeout(3000);
  const shown = await page.evaluate(() => !!document.querySelector('.banter') || window.__game.banter.step !== 'idle');
  verdict('voice off: no banter', !shown, `shown=${shown}`);
  await page.close();
}
await browser.close();
process.exit(failed ? 1 : 0);
