import { Assets } from './game/Assets.js';
import { Game } from './game/Game.js';
import { UI } from './ui/UI.js';
import { UpdateCheck } from './game/UpdateCheck.js';
import * as THREE from 'three';
import { Track } from './game/Track.js';

const canvas = document.getElementById('game');
const uiRoot = document.getElementById('ui');
const assets = new Assets();
const ui = new UI(uiRoot);
ui.showLoading(0);

assets.load((p) => ui.showLoading(p)).then(() => {
  const game = new Game(canvas, assets);
  ui.attach(game);
  window.__game = game;
  window.__ui = ui;
  window.__THREE = THREE;   // QA probes (tools/qa/board-read-probe.mjs) need Raycaster/Vector3 from the bundle's own three.js
  const updates = new UpdateCheck(ui);
  ui.updates = updates;
  window.__updates = updates;
  updates.checkOnLaunch();
  const q = new URLSearchParams(location.search);
  if (q.get('bb')) { const [x, yc, yaw, scale] = q.get('bb').split(',').map(Number); Object.assign(Track.BILLBOARD, { x, yc, yaw, scale }); }   // debug only: board layout sweep for tools/qa/board-read-probe.mjs
  if (['win', 'lose', 'draw'].includes(q.get('rps'))) game.rpsForce = q.get('rps');   // debug only: seeds the cop's pick for tools/qa/rps-probe.mjs
  if (q.get('auto')) { game.startRun({ startDistance: +(q.get('dist') || 0) }); ui.showHUD(); if (q.get('pu')) setTimeout(() => game._pickup(q.get('pu')), 1500); if (q.get('hover')) setTimeout(() => game.useHoverboard(), 1200); if (q.get('coins')) game.save.data.coins = +q.get('coins'); }
  else ui.showMenu();
  window.__ready = true;
}).catch((e) => {
  ui.showError(e);
  console.error(e);
});

// PWA service worker (only in production builds served over https)
if ('serviceWorker' in navigator && location.protocol === 'https:' && !window.Capacitor) {
  window.addEventListener('load', () => navigator.serviceWorker.register('./sw.js').catch(() => {}));
}
