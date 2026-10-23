// Screenshot of the banter bubble mid-run. CHROME=... node tools/qa/banter-shot.mjs out.png [WxH]
import { chromium } from 'playwright';
const [w, h] = (process.argv[3] || '412x892').split('x').map(Number);
const b = await chromium.launch({ executablePath: process.env.CHROME, args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--no-sandbox'] });
const p = await b.newPage({ viewport: { width: w, height: h }, hasTouch: true, isMobile: true });
await p.addInitScript(() => localStorage.setItem('islamabad-runner-save-v1', JSON.stringify({ playerName: 'T', totalRuns: 5, tutorialDone: true, coins: 99, keys: 3, settings: { music: false, sfx: true, voice: true, haptics: false, quality: 'auto' } })));
await p.goto((process.env.BASE || 'http://localhost:5199/') + '?auto=1&dist=' + (process.env.DIST || 150));
await p.waitForFunction(() => window.__ready); 
await p.evaluate(() => { const g = window.__game; g.audio.init(); g.player.invulnerable = true; g._die = () => {}; g._chaserStumble = () => false; g.run.time = 30; setInterval(() => { if (g.banter.step === 'idle') { g.chaser.nearTimer = 0; g.banter.next = 0.05; } }, 30); });
await p.waitForSelector('.banter.rider', { timeout: 120000 });
await p.waitForTimeout(400);
await p.screenshot({ path: process.argv[2] });
await b.close();
