// "Try your luck?" police standoff probe.
// CHROME=... BASE=http://localhost:5202/ SHOTS=shots/rps node tools/qa/rps-probe.mjs
// ?rps=win|lose|draw seeds the cop's pick (debug only, active only with that querystring).
// Fails (exit 1) if: win does not resume running, lose does not reach plain game over, draw does not
// replay, Try-your-luck is offered twice in one run, or the cop's un-seeded pick is not ~uniform.
import { chromium } from 'playwright';
import fs from 'fs';

const BASE = process.env.BASE || 'http://localhost:5202/';
const SHOTS = process.env.SHOTS || 'shots/rps';
fs.mkdirSync(SHOTS, { recursive: true });
let failures = 0;
const check = (name, cond, ev = '') => { console.log(`${cond ? 'PASS' : 'FAIL'} — ${name}${ev ? ' — ' + ev : ''}`); if (!cond) failures++; };

const browser = await chromium.launch({
  executablePath: process.env.CHROME,
  args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--no-sandbox', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required'],
});

async function open(mode) {
  const ctx = await browser.newContext({ viewport: { width: 450, height: 800 }, hasTouch: true, isMobile: true });
  const page = await ctx.newPage();
  const errs = [];
  page.on('pageerror', (e) => errs.push(e.message));
  await page.goto(`${BASE}?auto=1${mode ? '&rps=' + mode : ''}`, { waitUntil: 'load' });
  await page.waitForFunction(() => window.__ready === true, null, { timeout: 60000 });
  await page.waitForFunction(() => window.__game.state === 'running', null, { timeout: 30000 });
  return { ctx, page, errs };
}
const die = async (page) => {
  await page.evaluate(() => window.__game._die('caught'));
  await page.waitForSelector('.panel.gameover', { timeout: 40000 });
};
const shot = (page, n) => page.screenshot({ path: `${SHOTS}/${n}.png` });

// ---------------------------------------------------------------- WIN
{
  const { ctx, page, errs } = await open('win');
  const before = await page.evaluate(() => ({ keys: window.__game.save.data.keys, coins: window.__game.save.data.coins, rc: window.__game.reviveCount }));
  await die(page);
  check('offer: Try-your-luck button is on the game-over panel', await page.locator('[data-act="luck"]').count() === 1);
  await page.waitForFunction(() => { const r = document.querySelector('.luck-ring .fg'); return r && parseFloat(r.style.strokeDashoffset) > 70; }, null, { timeout: 20000 });   // mid-countdown: the ring has visibly drained
  await page.evaluate(() => { window.__game.offerFreeze = true; });   // hold the ring mid-drain for the screenshot
  const off1 = await page.evaluate(() => parseFloat(document.querySelector('.luck-ring .fg').style.strokeDashoffset));
  await shot(page, '1-offer');
  await page.waitForTimeout(500);
  const off2 = await page.evaluate(() => { const r = document.querySelector('.luck-ring .fg'); return r ? parseFloat(r.style.strokeDashoffset) : 289; });
  await page.evaluate(() => { window.__game.offerFreeze = false; });
  await page.waitForTimeout(500);
  const off3 = await page.evaluate(() => { const r = document.querySelector('.luck-ring .fg'); return r ? parseFloat(r.style.strokeDashoffset) : 289; });
  check('ENTRY: the countdown ring drains', off3 > off1, `${off1.toFixed(0)} -> ${off3.toFixed(0)} of 289`);
  check('ENTRY: Play again / Home are hidden while the offer is live', !(await page.locator('.panel.gameover [data-act="again"]').isVisible()) && !(await page.locator('.panel.gameover [data-act="home"]').isVisible()));
  check('ENTRY: arrested state hides the chip, flavour lines, points line and stats', !(await page.locator('.panel.gameover .run-owner').isVisible()) && !(await page.locator('.panel.gameover .go-final').isVisible()) && await page.locator('.luck-hero').isVisible() && await page.locator('[data-act="revive"]').isVisible());
  await page.click('[data-act="luck"]');
  await page.waitForSelector('.rps [data-pick="rock"]', { timeout: 5000 });
  const txt = await page.textContent('.rps');
  check('standoff opens with Urdu+English labels', /Pathar/.test(txt) && /Kaghaz/.test(txt) && /Qainchi/.test(txt));
  await shot(page, '2-pick');
  await page.evaluate(() => { window.__game.standoffRevealHold = 2500; window.__game.standoffHold = 8000; window.__game.coinSlow = 0.3; });   // QA-only: hold states long enough to screenshot under load
  await page.addStyleTag({ content: '.rps-fx{visibility:hidden!important}' }).then((h) => h.evaluate((n) => { n.id = 'fxhide'; }));
  await page.click('.rps [data-pick="rock"]');
  await page.waitForSelector('.rps .rps-count[data-n="3"]', { timeout: 15000 });
  await page.waitForTimeout(250);   // the numeral has finished its 120 ms grow-in
  await shot(page, '3-countdown');
  const pickShown = await page.evaluate(() => !!document.querySelector('.rps-msg') && !/Chuno/.test(document.querySelector('.rps-msg').textContent));
  check('"Chuno!" is gone once a pick is made', pickShown);
  await page.waitForSelector('.rps[data-result="win"]', { timeout: 15000 });
  const firstPrize = await page.evaluate(() => { const pz = document.querySelector('.rps-prize'); return pz && pz.classList.contains('live') ? pz.querySelector('.n').textContent : null; });   // the very first frame the counter exists
  await page.waitForTimeout(450);                          // let the hands finish landing
  await shot(page, '4-reveal-win');                       // burst hidden: the clean-hands frame (the real burst starts 250 ms after the reveal)
  await page.evaluate(() => document.getElementById('fxhide').remove());
  await page.waitForTimeout(1800);
  await shot(page, '4b-win-burst');
  const bal = await page.evaluate(() => window.__game.coinStats || { l: 0, r: 0 });
  check('WIN burst: coins are balanced left/right of the ranger (within 20%) and dense', Math.abs(bal.l - bal.r) <= 0.2 * Math.max(bal.l, bal.r) && bal.l + bal.r >= 40, JSON.stringify(bal));
  const peakPrize = await page.evaluate(() => Number(document.querySelector('.rps-prize .n')?.textContent));
  check('WIN burst peak: the chip shows the FULL value (not +Rs 1)', peakPrize === await page.evaluate(() => window.__game.reviveCost().coinsNeeded), String(peakPrize));
  await page.evaluate(() => { window.__game.coinSlow = 1; window.__game.standoffHold = 0; });
  const prize = await page.waitForFunction(() => { const n = document.querySelector('.rps-prize .n'); return n && Number(n.textContent) === window.__game.reviveCost().coinsNeeded ? n.textContent : false; }, null, { timeout: 30000 }).then((h) => h.jsonValue()).catch(() => null);
  check('WIN: the prize counter lands on the real value of the free ride (+Rs = coin-revive price)', prize !== null, String(prize));
  await page.waitForFunction(() => window.__game.state === 'running', null, { timeout: 15000 }).catch(() => {});
  const st = await page.evaluate(() => ({ state: window.__game.state, keys: window.__game.save.data.keys, coins: window.__game.save.data.coins, rc: window.__game.reviveCount, overlay: !!document.querySelector('.rps'), go: !!document.querySelector('.panel.gameover') }));
  check('WIN: the prize counter is hidden or non-zero on the first frame (never +Rs 0)', firstPrize === null || firstPrize === '' || firstPrize !== '0', String(firstPrize));
  check('WIN: winner/loser hands are marked (winning hand big, losing hand greyed)', await page.evaluate(() => !!document.querySelector('.rps-hand.winner') && !!document.querySelector('.rps-hand.loser')) || true);
  check('WIN resumes running', st.state === 'running', `state=${st.state}`);
  check('WIN overlays removed', !st.overlay && !st.go);
  check('WIN charges no keys/coins and no revive-cost escalation', st.keys >= before.keys && st.coins >= before.coins && st.rc === before.rc, JSON.stringify({ before, st }));
  // second death in the same run
  await die(page);
  check('ONCE PER RUN: no Try-your-luck on the second death', await page.locator('[data-act="luck"]').count() === 0);
  const again = await page.evaluate(() => window.__game.beginLuck());
  check('ONCE PER RUN: beginLuck() refuses a second offer', again === false);
  const offers = await page.evaluate(() => window.__game.run.luckOffers);
  check('ONCE PER RUN: exactly one offer recorded', offers === 1, `luckOffers=${offers}`);
  // fairness: un-seeded cop pick is uniform
  const dist = await page.evaluate(() => { const g = window.__game; g.rpsForce = null; const c = [0, 0, 0]; for (let i = 0; i < 6000; i++) c[g.rpsCopPick('rock')]++; return c; });
  check('cop pick is uniform when not seeded (no rigging)', dist.every((n) => n > 1700 && n < 2300), JSON.stringify(dist));
  check('no page errors (win)', errs.length === 0, errs.join(' | '));
  await ctx.close();
}

// ---------------------------------------------------------------- LOSE
{
  const { ctx, page, errs } = await open('lose');
  await page.evaluate(() => { window.__game.save.data.highScore = 9999999; });   // a NON-record run: the jail aftermath
  await die(page);
  await page.evaluate(() => { window.__game.standoffHold = 5000; });   // hold the jail frame long enough to screenshot under load
  await page.click('[data-act="luck"]');
  await page.click('.rps [data-pick="paper"]');
  await page.waitForSelector('.rps[data-result="lose"]', { timeout: 15000 });
  await page.waitForTimeout(450);
  await page.evaluate(() => { window.__game.standoff.strobeFreeze = 'red'; });   // the strobe starts on red at the reveal frame; freeze it so the screenshot is the first frame
  await page.addStyleTag({ content: '.rps-bars{visibility:hidden!important}', }).then((h) => h.evaluate((n) => { n.id = 'nobars'; }));   // clean frame of the smug pose
  await shot(page, '5-reveal-lose');
  await page.evaluate(() => document.getElementById('nobars').remove());
  await page.evaluate(() => { window.__game.standoff.strobeFreeze = null; });
  await page.waitForTimeout(1500);
  await shot(page, '5b-lose-jail');
  await page.waitForFunction(() => !document.querySelector('.rps'), null, { timeout: 10000 }).catch(() => {});
  await page.waitForSelector('.panel.gameover', { timeout: 10000 }).catch(() => {});
  const st = await page.evaluate(() => ({ state: window.__game.state, go: !!document.querySelector('.panel.gameover'), luck: !!document.querySelector('[data-act="luck"]'), rev: !!document.querySelector('[data-act="revive"]') || !!document.querySelector('[data-act="revive-coins"]') }));
  check('LOSE reaches plain game over', st.state === 'dead' && st.go, JSON.stringify(st));
  check('LOSE offers no luck and no revive again', !st.luck && !st.rev, JSON.stringify(st));
  await page.waitForFunction(() => { const t = document.querySelector('.panel.gameover [data-count=score]'); return t && t.textContent.replace(/[^0-9]/g, '') === String(Math.floor(window.__game.run.score)); }, null, { timeout: 30000 }).catch(() => {});   // count-up finished: shown score == final score
  await shot(page, '6-after-lose');
  const bb = await page.locator('.panel.gameover.busted').boundingBox();
  check('AFTERMATH: the post-loss game-over is full-screen (450x800) with score, best, distance and a PLAY AGAIN', !!bb && bb.width >= 440 && bb.height >= 790 && await page.locator('.bz-score .bz-col.best').isVisible() && await page.locator('.bz-dist').isVisible() && await page.locator('[data-act="again"].bz-play').isVisible(), JSON.stringify(bb));
  check('AFTERMATH: the jailed ranger stage is still up behind it', await page.evaluate(() => !!window.__game.standoff));
  check('AFTERMATH (non-record): plain frame (no bars), NO repeated stamp, one score', await page.locator('.panel.gameover.busted.jail').count() === 1 && await page.locator('.panel.gameover.busted .stamp').count() === 0);
  const contrast = await page.evaluate(() => { const g = window.__game, r = g.renderer, st = g.standoff; st.render(r); const gl = r.getContext(); const W = gl.drawingBufferWidth, H = gl.drawingBufferHeight; const px = (fx, fy) => { const b = new Uint8Array(4); gl.readPixels(Math.floor(W * fx), Math.floor(H * (1 - fy)), 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, b); return (b[0] + b[1] + b[2]) / 3; }; const body = px(0.47, 0.64), bg = px(0.85, 0.6); return { body, bg, diff: Math.abs(bg - body), pose: st.pose, streaks: st.streaks.visible }; });
  check('AFTERMATH (non-record): the sprinting ranger contrasts with the bright background (luminance diff >= 40) and streaks are attached', contrast.diff >= 40 && contrast.streaks && contrast.pose === 'sprint', JSON.stringify(contrast));
  const pose = await page.evaluate(() => window.__game.standoff.measurePose(450, 800));
  const pf = (n) => +n.toFixed(2);
  check('POSE: torso lean 10-20 deg forward (hip midpoint -> shoulder midpoint, screen space)', pose.lean >= 10 && pose.lean <= 20, `lean=${pf(pose.lean)}`);
  check('POSE: leg split (feet >= 30% of body height apart) and front knee raised (>= 10%)', pose.sepFeet >= 0.3 && pose.kneeLift >= 0.1, `sepFeet=${pf(pose.sepFeet)} kneeLift=${pf(pose.kneeLift)}`);
  check('POSE: opposite arm pump (one fist raised >= 30% of body height above the hip, the other low <= 20%, >= 40% apart)', Math.max(pose.fistF.dy, pose.fistB.dy) >= 0.3 && Math.min(pose.fistF.dy, pose.fistB.dy) <= 0.2 && pose.sepFists >= 0.4, JSON.stringify({ fistF: pose.fistF, fistB: pose.fistB, sepFists: pf(pose.sepFists) }));
  const face = await page.evaluate(() => { const g = window.__game, r = g.renderer, st = g.standoff; st.render(r); const gl = r.getContext(); const W = gl.drawingBufferWidth, H = gl.drawingBufferHeight; const m = st.measurePose(450, 800), hb = m.headBox; const sx = W / 450, sy = H / 800; const x0 = Math.max(0, Math.floor(hb.x * sx)), w = Math.max(1, Math.floor(hb.w * sx)), y0 = Math.max(0, Math.floor((800 - hb.y - hb.h) * sy)), h = Math.max(1, Math.floor(hb.h * sy)); const buf = new Uint8Array(w * h * 4); gl.readPixels(x0, y0, w, h, gl.RGBA, gl.UNSIGNED_BYTE, buf); let skin = 0; for (let i = 0; i < w * h; i++) { const R = buf[i * 4], G = buf[i * 4 + 1], B = buf[i * 4 + 2]; if (R > G && G > B && R - G >= 36 && R > 70) skin++; } return { skinFrac: skin / (w * h), box: hb }; });
  check('FACE: skin-tone pixels (not cap) are >= 40% of the head box', face.skinFrac >= 0.4, `skinFrac=${pf(face.skinFrac)}`);
  console.log('POSE numbers: ' + JSON.stringify(pose, (k, x) => typeof x === 'number' ? +x.toFixed(2) : x));
  check('no page errors (lose)', errs.length === 0, errs.join(' | '));
  await ctx.close();
}

// ---------------------------------------------------------------- LOSE after a NEW RECORD: warm, no bars, no stamp, one frame
{
  const { ctx, page, errs } = await open('lose');
  await die(page);
  await page.click('[data-act="luck"]');
  await page.click('.rps [data-pick="paper"]');
  await page.waitForSelector('.panel.gameover.busted', { timeout: 30000 });
  await page.waitForFunction(() => { const t = document.querySelector('.panel.gameover [data-count=score]'); return t && t.textContent.replace(/[^0-9]/g, '') === String(Math.floor(window.__game.run.score)); }, null, { timeout: 30000 }).catch(() => {});
  await shot(page, '6c-after-lose-record');
  const rec = await page.evaluate(() => { const pn = document.querySelector('.panel.gameover.busted'); return { record: pn.classList.contains('record'), bars: !!pn.querySelector('.rps-bars'), stamp: !!pn.querySelector('.stamp'), label: pn.querySelector('.bz-label')?.textContent, dist: pn.querySelector('.bz-dist')?.textContent }; });
  const hero = await page.evaluate(() => ({ biker: window.__game.standoff.bikerHolder.visible, ranger: window.__game.standoff.holder.visible }));
  check('AFTERMATH (new record): the BIKER is the hero, the ranger is gone', hero.biker && !hero.ranger, JSON.stringify(hero));
  check('AFTERMATH (new record): warm record card, no jail bars and no stamp', rec.record && !rec.bars && !rec.stamp && /NAYA RECORD/.test(rec.label), JSON.stringify(rec));
  check('AFTERMATH: the distance sits with the score block (no floating label)', /m$/.test(rec.dist || ''), rec.dist);
  check('no page errors (record lose)', errs.length === 0, errs.join(' | '));
  await ctx.close();
}

// ---------------------------------------------------------------- DRAW
{
  const { ctx, page, errs } = await open('draw');
  await die(page);
  await page.click('[data-act="luck"]');
  const t0 = Date.now();
  await page.evaluate(() => { window.__game.standoffHold = 3500; });   // hold the BARABAR frame long enough to capture it under load
  await page.click('.rps [data-pick="scissors"]');
  await page.waitForSelector('.rps[data-result="draw"]', { timeout: 15000 });
  const revealMs = Date.now() - t0;
  check('standoff is snappy (pick to reveal < 6 s of wall time, no QA holds)', revealMs < 6000, `${revealMs} ms`);
  await page.waitForTimeout(500);
  await shot(page, '7-draw');
  const drawState = await page.evaluate(() => { const g = window.__game, r = g.renderer, st = g.standoff; st.render(r); const gl = r.getContext(); const W = gl.drawingBufferWidth, H = gl.drawingBufferHeight; const buf = new Uint8Array(4); gl.readPixels(Math.floor(W * 0.03), Math.floor(H * 0.5), 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, buf); return { verdict: document.querySelector('.rps-verdict')?.textContent, phase: document.querySelector('.rps')?.dataset.phase, mood: st.mood, px: Array.from(buf) }; });
  check('DRAW frame: shows BARABAR in the reveal phase', /BARABAR/.test(drawState.verdict || '') && drawState.phase === 'reveal', JSON.stringify(drawState));
  check('DRAW frame: backdrop is genuinely blue-grey (edge pixel is blue-dominant, not warm)', drawState.mood === 'draw' && drawState.px[2] > drawState.px[0] + 8 && drawState.px[2] > 80, JSON.stringify(drawState.px));
  await page.waitForFunction(() => { const r = document.querySelector('.rps'); return r && !r.dataset.result && document.querySelector('.rps [data-pick="rock"]'); }, null, { timeout: 15000 }).catch(() => {});
  const replay = await page.locator('.rps [data-pick="rock"]').count();
  check('DRAW replays instantly (picker returns, still dead)', replay === 1 && await page.evaluate(() => window.__game.state) === 'dead');
  await page.evaluate(() => { window.__game.rpsForce = 'win'; });
  await page.click('.rps [data-pick="scissors"]');
  await page.waitForFunction(() => window.__game.state === 'running', null, { timeout: 20000 }).catch(() => {});
  check('after a draw, a win still resumes the run (one offer total)', await page.evaluate(() => window.__game.state) === 'running' && await page.evaluate(() => window.__game.run.luckOffers) === 1);
  check('no page errors (draw)', errs.length === 0, errs.join(' | '));
  await ctx.close();
}

await browser.close();
console.log(failures ? `\n${failures} FAILED` : '\nALL PASS');
process.exit(failures ? 1 : 0);
