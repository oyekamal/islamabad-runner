/**
 * The "Try your luck?" stage: a small dedicated Three.js scene drawn on the game's own renderer.
 * Backdrop = Pakistani truck art (chamak-patti bands, phool-patti flowers, a rotating sunburst), and the
 * opponent is the real in-game ranger model, loaded by name from Assets so a model upgrade shows up here too.
 * Game._render() draws this instead of the world while `game.standoff` is set.
 */
import * as THREE from 'three';
import { mergeVertices } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

const TAU = Math.PI * 2;

/** The world's colour grade (Game.js) is compiled into every built-in material through the shared shader chunks. The standoff is
 *  its own staged scene whose contrast numbers (rps-probe) were tuned without it, so its materials get the original chunks back.
 *  Clones the material first: the ranger's materials are shared with the in-game rangers. */
function ungrade(m) {
  if (!m || m.userData.ungraded) return m;
  const c = m.clone(); c.userData.ungraded = true;
  const prev = m.onBeforeCompile;
  c.onBeforeCompile = (sh, r) => {
    if (prev) prev(sh, r);
    const C = THREE.ShaderChunk;
    if (C.__origDither) sh.fragmentShader = sh.fragmentShader.replace('#include <dithering_fragment>', C.__origDither);
    if (C.__origFog) sh.fragmentShader = sh.fragmentShader.replace('#include <fog_fragment>', C.__origFog);
  };
  c.customProgramCacheKey = () => 'ungraded' + (prev ? prev.toString().length : 0);
  c.needsUpdate = true;
  return c;
}
function ungradeScene(root) {
  root.traverse((o) => {
    if (!o.material) return;
    o.material = Array.isArray(o.material) ? o.material.map(ungrade) : ungrade(o.material);
  });
}

/** One truck-art flower: layered petals, a dot ring and a bright centre. */
function phool(ctx, x, y, r, hues) {
  const [a, b, c] = hues;
  ctx.save(); ctx.translate(x, y);
  for (let i = 0; i < 8; i++) {
    ctx.save(); ctx.rotate(i * TAU / 8);
    ctx.fillStyle = a; ctx.strokeStyle = '#1a2238'; ctx.lineWidth = Math.max(2, r * 0.07);
    ctx.beginPath(); ctx.ellipse(0, -r * 0.62, r * 0.27, r * 0.42, 0, 0, TAU); ctx.fill(); ctx.stroke();
    ctx.fillStyle = b; ctx.beginPath(); ctx.ellipse(0, -r * 0.62, r * 0.12, r * 0.24, 0, 0, TAU); ctx.fill();
    ctx.restore();
  }
  ctx.fillStyle = c; ctx.strokeStyle = '#1a2238'; ctx.lineWidth = Math.max(2, r * 0.07);
  ctx.beginPath(); ctx.arc(0, 0, r * 0.34, 0, TAU); ctx.fill(); ctx.stroke();
  ctx.fillStyle = '#fff';
  for (let i = 0; i < 8; i++) { ctx.beginPath(); ctx.arc(Math.cos(i * TAU / 8) * r * 0.2, Math.sin(i * TAU / 8) * r * 0.2, r * 0.045, 0, TAU); ctx.fill(); }
  ctx.restore();
}

/** Diagonal chamak-patti reflective tape: red/yellow/green/blue stripes with white sparkle dots. */
function chamakPatti(ctx, x, y, w, h) {
  ctx.save(); ctx.beginPath(); ctx.rect(x, y, w, h); ctx.clip();
  const cols = ['#e0382b', '#ffcc33', '#1fb2a6', '#2c3e8f', '#ff7a1a'];
  const s = h * 0.7;
  for (let i = -4, k = 0; i < w / s + 4; i++, k++) {
    ctx.fillStyle = cols[k % cols.length];
    ctx.beginPath(); ctx.moveTo(x + i * s, y + h); ctx.lineTo(x + i * s + s, y + h); ctx.lineTo(x + i * s + s + h * 0.6, y); ctx.lineTo(x + i * s + h * 0.6, y); ctx.fill();
  }
  ctx.fillStyle = 'rgba(255,255,255,.85)';
  for (let i = 0; i < w / (s * 0.5); i++) { ctx.beginPath(); ctx.arc(x + i * s * 0.5 + s * 0.3, y + h * (0.3 + 0.4 * ((i * 7) % 3) / 2), h * 0.05, 0, TAU); ctx.fill(); }
  ctx.fillStyle = '#1a2238'; ctx.fillRect(x, y, w, h * 0.06); ctx.fillRect(x, y + h * 0.94, w, h * 0.06);
  ctx.restore();
}

function backdropTexture(stops = [['0', '#7b3fe4'], ['0.45', '#e0382b'], ['1', '#ff7a1a']], mode = '') {
  const plain = mode === 'plain', dim = mode === 'dim' || (plain && false), cool = mode === 'cool', clean = mode === 'clean' || plain || mode === 'saffron';
  const W = 512, H = 910;
  const c = document.createElement('canvas'); c.width = W; c.height = H;
  const ctx = c.getContext('2d');
  const g = ctx.createLinearGradient(0, 0, 0, H);
  for (const [at, col] of stops) g.addColorStop(+at, col);
  ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  // small scattered flowers + dots in the field (drained of colour for the jail and the draw)
  const nFlowers = (cool || clean) ? 0 : dim ? 26 : 12;                 // half the density behind the group
  ctx.save(); ctx.globalAlpha = dim ? 1 : 0.55;
  for (let i = 0; i < nFlowers; i++) {
    const x = ((i * 197) % W), y = ((i * 331) % H), r = 18 + (i % 4) * 7;
    phool(ctx, x, y, r, [['#ffcc33', '#e0382b', '#1fb2a6'], ['#1fb2a6', '#ffcc33', '#e0382b'], ['#fff', '#e0382b', '#2c3e8f']][i % 3]);
  }
  ctx.restore();
  if (!clean && !cool) { ctx.save(); ctx.globalAlpha = dim ? 0.92 : 0.45; ctx.globalCompositeOperation = 'saturation'; ctx.fillStyle = '#808080'; ctx.fillRect(0, 0, W, H); ctx.restore(); }   // drain the colour (one fill, not a per-draw filter: ctx.filter stalls software canvases for seconds)
  ctx.fillStyle = dim ? 'rgba(8,8,20,.72)' : stops[0][1] === '#7b3fe4' ? 'rgba(26,34,56,.25)' : 'rgba(255,255,255,.12)'; ctx.fillRect(0, 0, W, H);
  // chamak-patti bands top and bottom, big phool-patti flowers on the corners
  if (clean) { /* clean gold field: no ribbon, no flowers */ } else if (cool) { for (const [y, h] of [[0, 70], [H - 90, 90]]) { ctx.fillStyle = '#44556e'; ctx.fillRect(0, y, W, h); ctx.fillStyle = '#566a87'; for (let x = -h; x < W; x += 46) { ctx.beginPath(); ctx.moveTo(x, y + h); ctx.lineTo(x + 22, y + h); ctx.lineTo(x + 22 + h * 0.6, y); ctx.lineTo(x + h * 0.6, y); ctx.fill(); } ctx.fillStyle = '#2b3850'; ctx.fillRect(0, y, W, 5); ctx.fillRect(0, y + h - 5, W, 5); } } else { chamakPatti(ctx, 0, 0, W, 70); chamakPatti(ctx, 0, H - 90, W, 90); }
  const hues = [['#ffcc33', '#e0382b', '#1fb2a6'], ['#fff', '#7b3fe4', '#ffcc33']];
  if (!cool && !clean) { ctx.save(); ctx.globalAlpha = dim ? 1 : 0.6; phool(ctx, 62, 118, 58, hues[0]); phool(ctx, W - 62, 118, 58, hues[1]); ctx.restore(); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}

function raysTexture() {
  const S = 512; const c = document.createElement('canvas'); c.width = c.height = S;
  const ctx = c.getContext('2d'); ctx.translate(S / 2, S / 2);
  const N = 18;
  for (let i = 0; i < N; i++) {
    ctx.fillStyle = i % 2 ? 'rgba(255,230,120,.55)' : 'rgba(255,255,255,.0)';
    ctx.beginPath(); ctx.moveTo(0, 0); ctx.arc(0, 0, S, i * TAU / N, (i + 1) * TAU / N); ctx.closePath(); ctx.fill();
  }
  const rg = ctx.createRadialGradient(0, 0, 0, 0, 0, S / 2);
  rg.addColorStop(0, 'rgba(255,255,200,.9)'); rg.addColorStop(0.5, 'rgba(255,200,60,.25)'); rg.addColorStop(1, 'rgba(255,200,60,0)');
  ctx.globalCompositeOperation = 'destination-in'; ctx.fillStyle = rg; ctx.fillRect(-S / 2, -S / 2, S, S);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}

/** Face decal: the low-poly face cannot carry an expression, so sheepish/smug get brows, eyes, moustache, mouth and extras painted on. 256x232 px = 0.44 x 0.40 m of the head front. */
function drawFace(ctx, mode) {
  const W = 256, H = 232, ink = '#1a1209', skin = '#c98b62';
  ctx.clearRect(0, 0, W, H);
  ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  const eye = (cx, cy, w, h, px, py, lid) => {      // px,py: pupil offset (-1..1); lid: 0 open .. 1 shut
    ctx.fillStyle = '#fff'; ctx.strokeStyle = ink; ctx.lineWidth = 5;
    ctx.beginPath(); ctx.roundRect(cx - w / 2, cy - h / 2, w, h, 9); ctx.fill(); ctx.stroke();
    ctx.fillStyle = ink; ctx.beginPath(); ctx.arc(cx + px * w * 0.26, cy + py * h * 0.26, h * 0.27, 0, TAU); ctx.fill();
    if (lid > 0) { ctx.fillStyle = skin; ctx.fillRect(cx - w / 2 - 2, cy - h / 2 - 3, w + 4, h * lid + 3); ctx.beginPath(); ctx.moveTo(cx - w / 2 - 3, cy - h / 2 + h * lid); ctx.lineTo(cx + w / 2 + 3, cy - h / 2 + h * lid); ctx.lineWidth = 7; ctx.stroke(); }
  };
  const brow = (x1, y1, x2, y2) => { ctx.strokeStyle = ink; ctx.lineWidth = 12; ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke(); };
  const mous = () => {
    ctx.fillStyle = '#2b1d12'; ctx.strokeStyle = ink; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(128, 152); ctx.bezierCurveTo(100, 140, 48, 144, 18, 172); ctx.bezierCurveTo(46, 190, 100, 192, 128, 176);
    ctx.bezierCurveTo(156, 192, 210, 190, 238, 172); ctx.bezierCurveTo(208, 144, 156, 140, 128, 152); ctx.fill(); ctx.stroke();
  };
  if (mode === 'sheepish') {
    eye(82, 108, 50, 50, 0.1, 1.0, 0.38); eye(174, 108, 50, 50, 0.1, 1.0, 0.38);   // eyes cast down, lids drooping
    brow(54, 78, 100, 56); brow(202, 78, 156, 56);                                    // worried brows, inner ends high
    ctx.fillStyle = 'rgba(255,90,110,.55)'; ctx.beginPath(); ctx.ellipse(56, 148, 22, 13, 0, 0, TAU); ctx.ellipse(200, 148, 22, 13, 0, 0, TAU); ctx.fill();
    mous();
    ctx.fillStyle = '#7a3324'; ctx.strokeStyle = ink; ctx.lineWidth = 5;                // small wobbly "hehe" grimace
    ctx.beginPath(); ctx.moveTo(92, 204); ctx.quadraticCurveTo(110, 192, 128, 204); ctx.quadraticCurveTo(146, 216, 164, 204); ctx.quadraticCurveTo(146, 224, 128, 222); ctx.quadraticCurveTo(110, 224, 92, 204); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#fff'; ctx.fillRect(112, 203, 32, 8);
    ctx.fillStyle = '#6ec8ff'; ctx.strokeStyle = ink; ctx.lineWidth = 4;                 // sweat drop
    ctx.beginPath(); ctx.moveTo(228, 40); ctx.quadraticCurveTo(250, 76, 228, 86); ctx.quadraticCurveTo(206, 76, 228, 40); ctx.fill(); ctx.stroke();
  } else {                                                                               // smug
    eye(82, 110, 50, 46, 0.9, 0.1, 0.42); eye(174, 110, 50, 46, 0.9, 0.1, 0.42);        // half-lidded, glancing toward the thana
    brow(52, 78, 106, 82);                                                               // one flat brow...
    brow(150, 70, 204, 46);                                                              // ...one arched
    ctx.strokeStyle = 'rgba(26,18,9,.55)'; ctx.lineWidth = 4;                            // cheek creases from the grin
    ctx.beginPath(); ctx.moveTo(30, 150); ctx.quadraticCurveTo(22, 186, 36, 214); ctx.moveTo(226, 150); ctx.quadraticCurveTo(234, 186, 220, 214); ctx.stroke();
    mous();
    ctx.fillStyle = '#7a3324'; ctx.strokeStyle = ink; ctx.lineWidth = 5;                // huge grin
    ctx.beginPath(); ctx.moveTo(60, 196); ctx.quadraticCurveTo(128, 186, 196, 196); ctx.quadraticCurveTo(190, 232, 128, 230); ctx.quadraticCurveTo(66, 232, 60, 196); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.moveTo(70, 198); ctx.quadraticCurveTo(128, 190, 186, 198); ctx.lineTo(184, 212); ctx.quadraticCurveTo(128, 218, 72, 212); ctx.fill();
    ctx.strokeStyle = 'rgba(26,18,9,.5)'; ctx.lineWidth = 2; for (let x = 90; x < 180; x += 20) { ctx.beginPath(); ctx.moveTo(x, 196); ctx.lineTo(x, 214); ctx.stroke(); }
  }
}

/** Speed lines radiating from the centre (the NAYA RECORD field). */
function linesTexture() {
  const S = 512; const c = document.createElement('canvas'); c.width = c.height = S;
  const ctx = c.getContext('2d'); ctx.translate(S / 2, S / 2);
  let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < 34; i++) {
    const a = rnd() * TAU, r0 = 50 + rnd() * 90, r1 = r0 + 130 + rnd() * 90, w = 6 + rnd() * 12;
    ctx.save(); ctx.rotate(a);
    const g = ctx.createLinearGradient(r0, 0, r1, 0); g.addColorStop(0, 'rgba(255,255,255,0)'); g.addColorStop(0.35, 'rgba(255,255,255,.9)'); g.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = g; ctx.beginPath(); ctx.moveTo(r0, -w / 2); ctx.lineTo(r1, 0); ctx.lineTo(r0, w / 2); ctx.closePath(); ctx.fill(); ctx.restore();
  }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}

/** Bold diagonal speed streaks, mirror-symmetric about the vertical centre line, full-frame. */
function streakTexture() {
  const W = 512, H = 910; const c = document.createElement('canvas'); c.width = W; c.height = H;
  const ctx = c.getContext('2d');
  const ang = 0.5;                                          // he runs toward the lower-right, so the trail streams off his back toward the upper-left
  const rows = [[0.50, 0.50, 190, 13], [0.40, 0.57, 250, 17], [0.32, 0.64, 210, 12], [0.44, 0.71, 260, 16], [0.30, 0.78, 180, 11], [0.48, 0.45, 150, 9]];
  rows.forEach(([fx, fy, len, th], i) => {
    ctx.save(); ctx.translate(fx * W, fy * H); ctx.rotate(Math.PI + ang);
    const g = ctx.createLinearGradient(0, 0, len, 0); const col = i % 2 ? '255,255,255' : '255,244,214';
    g.addColorStop(0, `rgba(${col},.9)`); g.addColorStop(1, `rgba(${col},0)`);
    ctx.fillStyle = g; ctx.beginPath(); ctx.moveTo(0, -th / 2); ctx.lineTo(len, 0); ctx.lineTo(0, th / 2); ctx.closePath(); ctx.fill();
    ctx.restore();
  });
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}

/** Explicit bone offsets stacked on the widest-stride Run frame. 'F' = front side limb, 'B' = back side limb (resolved at runtime). */
const SPRINT = { lean: 0.35, yaw: -1.0, head: [-0.3, 1.0, 0] };

export class Standoff {
  constructor(game) {
    this.game = game;
    this.t = 0;
    this.pose = 'idle'; this.poseT = 0;
    this.shake = 0;
    this.mood = 'neutral'; this.moodT = 0;
    this.focus = 0; this.f = 0; this.lower = 0; this.lw = 0;                   // 0 = wide shot, 1 = close-up on the face
    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(36, 1, 0.1, 50);

    // backdrop fills the view regardless of aspect (cover-fit, parented to the camera)
    this.bg = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: backdropTexture(), depthTest: true, depthWrite: false }));
    this.neutralTex = this.bg.material.map;
    this.bg.renderOrder = -3; this.camera.add(this.bg);
    this.streaks = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: streakTexture(), transparent: true, depthTest: true, depthWrite: false, side: THREE.DoubleSide }));
    this.streaks.renderOrder = -1; this.streaks.visible = false; this.camera.add(this.streaks);
    this.rays = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: raysTexture(), transparent: true, depthTest: true, depthWrite: false }));
    this.rays.renderOrder = -2; this.camera.add(this.rays);
    this.scene.add(this.camera);

    this.hemi = new THREE.HemisphereLight(0xfff2d0, 0x6a4a8a, 1.55); this.scene.add(this.hemi);
    this.sun = new THREE.DirectionalLight(0xffffff, 1.4); this.sun.position.set(2, 4, 5); this.scene.add(this.sun);
    this.dimTarget = 0; this.dimK = 0;
    this.rim = new THREE.DirectionalLight(0xffb27a, 0); this.rim.position.set(-3, 3, -2.5); this.scene.add(this.rim);
    this.key2 = new THREE.DirectionalLight(0xfff0d8, 0); this.key2.position.set(1, 2.5, 5); this.scene.add(this.key2);

    // the real chaser model, by name
    this.ranger = game.assets.character('ranger');
    this.holder = new THREE.Group();
    this.holder.add(this.ranger.root);
    this.ranger.root.rotation.y = Math.PI;      // chasers face -Z in the world; turn him to face the camera
    this.scene.add(this.holder);
    { const S = 256, cv = document.createElement('canvas'); cv.width = cv.height = S; const cx = cv.getContext('2d'); const gr = cx.createRadialGradient(S / 2, S / 2, 0, S / 2, S / 2, S / 2); gr.addColorStop(0, 'rgba(255,240,150,1)'); gr.addColorStop(0.45, 'rgba(255,200,60,.55)'); gr.addColorStop(1, 'rgba(255,170,0,0)'); cx.fillStyle = gr; cx.fillRect(0, 0, S, S);
      const tx = new THREE.CanvasTexture(cv); tx.colorSpace = THREE.SRGBColorSpace;
      this.glow = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: tx, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, opacity: 0.45 }));
      this.glow.position.set(0, 1.35, -1.6); this.glow.scale.set(5.2, 5.2, 1); this.glow.visible = false; this.scene.add(this.glow); }
    // the BIKER, rendered the same way, for the NAYA RECORD screen
    this.biker = game.assets.character('biker');
    let pal = {}; try { pal = { ...(game.characterDef().palette || {}), ...(game.bikeDef().palette || {}) }; } catch (e) { /* default colours */ }
    this.biker.root.traverse((o) => { if (!o.isMesh) return; const mats = Array.isArray(o.material) ? o.material : [o.material]; const out = mats.map((m) => { if (pal[m.name] === undefined) return m; const cl = m.clone(); cl.color.set(pal[m.name]); return cl; }); o.material = Array.isArray(o.material) ? out : out[0]; });
    this.biker.root.traverse((o) => { if (o.isMesh) { const nm = (Array.isArray(o.material) ? o.material[0] : o.material).name; if (nm === 'visor' || nm === 'visor_frame' || nm === 'visor_glass') o.visible = false; } });   // visor up: the face shows
    this.bikerHolder = new THREE.Group(); this.bikerHolder.add(this.biker.root); this.bikerHolder.visible = false;
    this.biker.root.rotation.order = 'YXZ';
    this.biker.root.rotation.y = Math.PI + 0.55;          // three-quarter FRONT view (model faces -Z, turn it to the camera)
    this.bikerBones = {}; this.biker.root.traverse((o) => { if (o.isBone) this.bikerBones[o.name] = o; });
    this.scene.add(this.bikerHolder);
    const bidle = this.biker.actions.Idle || this.biker.actions.Ride; if (bidle) bidle.reset().play();
    this.lines = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: linesTexture(), transparent: true, depthTest: true, depthWrite: false, opacity: 1 }));
    this.lines.renderOrder = -1; this.lines.visible = false; this.camera.add(this.lines);
    this.sideK = 0; this.sideT = 0; this.redHeavy = false;
    const idle = this.ranger.actions.Idle || this.ranger.actions.Run;
    if (idle) idle.reset().play();
    this.bones = {};
    this.ranger.root.traverse((o) => { if (o.isBone) this.bones[o.name] = o; });
    // bind-pose rotations: the pose offsets below are ADDED every frame, so bones the clip does not animate must be reset first or they accumulate (head spinning, arms drifting)
    this.baseRot = new Map();
    for (const set of [this.bones, this.bikerBones]) for (const bn of Object.values(set)) this.baseRot.set(bn, bn.rotation.clone());
    this._buildFace();
    this._place();
  }

  _buildFace() {
    // original face parts we swap out when an expression decal is on
    this.faceParts = [];
    this.ranger.root.traverse((o) => { if (o.isMesh && ['eye_white', 'eye_black', 'moustache', 'face_mouth'].includes((Array.isArray(o.material) ? o.material[0] : o.material).name)) this.faceParts.push(o); });
    this.faceCanvas = document.createElement('canvas'); this.faceCanvas.width = 256; this.faceCanvas.height = 232;
    this.faceTex = new THREE.CanvasTexture(this.faceCanvas); this.faceTex.colorSpace = THREE.SRGBColorSpace;
    this.face = new THREE.Mesh(new THREE.PlaneGeometry(0.44, 0.40), new THREE.MeshBasicMaterial({ map: this.faceTex, transparent: true, polygonOffset: true, polygonOffsetFactor: -2 }));
    this.face.rotation.y = Math.PI;               // model front is -Z
    this.face.position.set(0, 0.26, -0.312);      // head bone local: face plate spans y 1.52..1.92 (bone sits at 1.46)
    this.face.visible = false;
    if (this.bones.Head) this.bones.Head.add(this.face);
    // a thumb for the "to the thana" jerk, on the right forearm hand
    this.thumb = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.17, 0.07), new THREE.MeshLambertMaterial({ color: 0xc98b62 }));
    this.thumb.visible = false;
    if (this.bones.LowerArmR) this.bones.LowerArmR.add(this.thumb);
    this.thumb.position.set(0, 0.52, 0);
    this.expression = 'neutral';
  }

  setExpression(mode) {
    if (mode === this.expression) return;
    this.expression = mode;
    const decal = mode !== 'neutral';
    this.face.visible = decal;
    for (const m of this.faceParts) m.visible = !decal;
    if (decal) { drawFace(this.faceCanvas.getContext('2d'), mode); this.faceTex.needsUpdate = true; }
    this.thumb.visible = mode === 'smug';
  }

  _place() {
    const W = this.game.renderer.domElement.clientWidth || 450, H = this.game.renderer.domElement.clientHeight || 800;
    const aspect = W / H;
    const cam = this.camera; cam.aspect = aspect; cam.fov = 40; cam.updateProjectionMatrix();
    // wide: ranger fills the upper-middle. close: the camera pushes in on his head and shoulders for the reaction.
    const e = this.f * this.f * (3 - 2 * this.f);
    cam.position.set(0, 1.4 + 0.1 * e, 6.2 - 2.4 * e);
    cam.lookAt(0, 0.85 + 0.32 * e + 0.75 * this.lw * (1 - e), 0);
    const d = 20, hgt = 2 * d * Math.tan(THREE.MathUtils.degToRad(cam.fov / 2));
    const ta = 512 / 910, vw = hgt * aspect;       // cover-fit the backdrop art
    this.streaks.position.set(0, 0, -d + 2); { const k = (d - 2) / d; this.streaks.scale.copy(this.bg.scale).multiplyScalar(k); this.streaks.scale.x *= -1; }   // mirrored: he runs toward screen-left, the trail streams off to the right
    this.bg.position.set(0, 0, -d);
    if (aspect > ta) this.bg.scale.set(vw, vw / ta, 1); else this.bg.scale.set(hgt * ta, hgt, 1);
    this.rays.position.set(0, hgt * 0.12, -d + 1); this.raysBase = hgt * 1.7; if (this.mood !== 'win') this.rays.scale.setScalar(this.raysBase);
  }

  setPose(p) { this.pose = p; this.poseT = 0; }
  /** Muted flower field behind the jailed ranger (phool-patti, dimmed). */
  setMuted(on) {
    if (on) { if (!this.mutedTex) this.mutedTex = backdropTexture([['0', '#4a2a30'], ['0.5', '#55252a'], ['1', '#3a1a1e']], 'dim'); this.bg.material.map = this.mutedTex; this.bg.material.needsUpdate = true; }
  }
  /** Screen-space rect (px, in a W x H box) covering the projected head, for coin exclusion. */
  headRect(W, H) {
    const hd = this.bones.Head; const v = new THREE.Vector3(); this.scene.updateMatrixWorld(true);
    hd.getWorldPosition(v); v.y += 0.25; const c = v.clone().project(this.camera);
    const e = v.clone(); e.x += 0.34; e.project(this.camera);
    const r = Math.abs(e.x - c.x) * W / 2 * 1.0;
    const cx = (c.x + 1) / 2 * W, cy = (1 - c.y) / 2 * H;
    return { x0: cx - r, x1: cx + r, y0: cy - r * 1.45, y1: cy + r * 1.1 };
  }
  /** Dark back-face outline (inflated clones sharing the skeleton) + soft floor shadow, so the khaki ranger stands off a bright field. */
  setOutline(on) {
    if (on && !this.outlines) {
      this.outlines = [];
      const mat = new THREE.MeshBasicMaterial({ color: 0x2a1500, side: THREE.BackSide });
      mat.onBeforeCompile = (sh) => { sh.vertexShader = sh.vertexShader.replace('#include <begin_vertex>', 'vec3 transformed = position + normalize(normal) * 0.03;'); };
      const list = []; this.ranger.root.traverse((o) => { if (o.isSkinnedMesh) list.push(o); });
      for (const o of list) {
        // flat-shaded low-poly meshes have split normals, so an inflated hull tears at every hard edge: weld positions and smooth the normals on a COPY (skin attributes kept)
        const g0 = o.geometry, g1 = new THREE.BufferGeometry();
        g1.setAttribute('position', g0.attributes.position); g1.setAttribute('skinIndex', g0.attributes.skinIndex); g1.setAttribute('skinWeight', g0.attributes.skinWeight);
        if (g0.index) g1.setIndex(g0.index);
        const gm = mergeVertices(g1, 6e-3); gm.computeVertexNormals();
        const m = new THREE.SkinnedMesh(gm, mat); m.bind(o.skeleton, o.bindMatrix); m.frustumCulled = false; o.parent.add(m); this.outlines.push(m); }
      const S = 128, cv = document.createElement('canvas'); cv.width = cv.height = S; const cx = cv.getContext('2d'); const gr = cx.createRadialGradient(S / 2, S / 2, 0, S / 2, S / 2, S / 2); gr.addColorStop(0, 'rgba(60,25,0,.6)'); gr.addColorStop(1, 'rgba(60,25,0,0)'); cx.fillStyle = gr; cx.fillRect(0, 0, S, S);
      this.shadow = new THREE.Mesh(new THREE.PlaneGeometry(1.6, 0.7), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(cv), transparent: true, depthWrite: false }));
      this.shadow.rotation.x = -Math.PI / 2; this.shadow.position.set(0.2, 0.02, 0); this.holder.add(this.shadow);
    }
    if (this.outlines) { for (const m of this.outlines) m.visible = !!on; this.shadow.visible = !!on; }
    if (this.thumb && on) this.thumb.visible = false;   // the 'to the thana' thumb stub is a separate un-outlined mesh: not wanted on this screen
  }
  /** Project the key joints to screen px (W x H box) and return the numbers the pose targets are checked against. */
  measurePose(W, H) {
    this.update(0.0001); this.scene.updateMatrixWorld(true);
    const B = this.bones, V = THREE.Vector3, w = (n) => B[n].getWorldPosition(new V());
    const lenOf = (a, b) => w(a).distanceTo(w(b));
    const tip = (n, from, to) => { const p = w(n), d = new V(0, 1, 0).transformDirection(B[n].matrixWorld); return p.add(d.multiplyScalar(lenOf(from, to))); };
    const sc = (v) => { const q = v.clone().project(this.camera); return { x: (q.x + 1) / 2 * W, y: (1 - q.y) / 2 * H }; };
    const footLx = sc(tip('LowerLegL', 'UpperLegL', 'LowerLegL')).x, footRx = sc(tip('LowerLegR', 'UpperLegR', 'LowerLegR')).x;
    const f = footLx > footRx ? 'L' : 'R', bk = footLx > footRx ? 'R' : 'L';          // FRONT = the leg whose foot is further toward the direction of travel (screen right)
    const hipF = sc(w('UpperLeg' + f)), hipB = sc(w('UpperLeg' + bk)), kneeF = sc(w('LowerLeg' + f)), kneeB = sc(w('LowerLeg' + bk));
    const footF = sc(tip('LowerLeg' + f, 'UpperLeg' + f, 'LowerLeg' + f)), footB = sc(tip('LowerLeg' + bk, 'UpperLeg' + bk, 'LowerLeg' + bk));
    const hip = { x: (hipF.x + hipB.x) / 2, y: (hipF.y + hipB.y) / 2 };
    const head = sc(w('Head').add(new V(0, 0.45, 0))), neck = sc(w('Head'));
    const bodyH = Math.max(footF.y, footB.y) - head.y;
    const arm = (sd) => { const s0 = sc(w('UpperArm' + sd)), e = sc(w('LowerArm' + sd)), wr = sc(tip('LowerArm' + sd, 'UpperArm' + sd, 'LowerArm' + sd)); const a = Math.atan2(s0.y - e.y, s0.x - e.x), b = Math.atan2(wr.y - e.y, wr.x - e.x); let d = Math.abs(a - b) * 180 / Math.PI; if (d > 180) d = 360 - d; return { s: s0, e, wr, elbow: d }; };
    const aF = arm(f), aB = arm(bk);
    const shL = sc(w('UpperArmL')), shR = sc(w('UpperArmR')), shMid = { x: (shL.x + shR.x) / 2, y: (shL.y + shR.y) / 2 };
    const dirX = 1;                                                        // he runs toward screen-right (streaks trail off to the left)
    const mid = { y: (hip.y + footF.y) / 2 };
    const thighDeg = Math.abs(Math.atan2(kneeF.x - hipF.x, kneeF.y - hipF.y)) * 180 / Math.PI;
    return { bodyH, kneeLift: (mid.y - kneeF.y) / bodyH, backFootBehind: (hip.x - footB.x) * dirX / bodyH, thighDeg,
      lean: Math.atan2(Math.abs(shMid.x - hip.x), hip.y - shMid.y) * 180 / Math.PI, elbowF: aF.elbow, elbowB: aB.elbow,
      fistF: { dx: (aF.wr.x - hip.x) * dirX / bodyH, dy: (hip.y - aF.wr.y) / bodyH }, fistB: { dx: (aB.wr.x - hip.x) * dirX / bodyH, dy: (hip.y - aB.wr.y) / bodyH },
      headBox: (() => { const c = sc(w('Head').add(new V(0, 0.2, 0))), e = sc(w('Head').add(new V(0.3, 0.2, 0))); const r = Math.abs(e.x - c.x); return { x: c.x - r, y: c.y - r, w: 2 * r, h: 2 * r }; })(),
      torso: (hip.y - neck.y) / bodyH, sepFeet: Math.abs(footF.x - footB.x) / bodyH, sepFists: Math.abs(aF.wr.x - aB.wr.x) / bodyH };
  }
  setStreaks(on) { this.streaks.visible = !!on; }
  /** Ranger on the move (striding march) for the post-loss screen. */
  setRun(on) {
    const A = this.ranger.actions; const to = A[on ? 'Run' : 'Idle'] || A.Idle; if (!to) return;
    for (const a of Object.values(A)) if (a !== to) a.fadeOut(0.15);
    to.reset().fadeIn(0.15).play(); if (on) to.timeScale = 0.9;
  }
  setFocus(on) { this.focus = on === true ? 1 : (+on || 0); }
  /** Plain backdrop (no flowers, no burst): one hero + one number on the jail aftermath. */
  setPlain(on) {
    this.plainBg = !!on;
    if (on) { if (!this.plainTex) this.plainTex = backdropTexture([['0', '#ffc233'], ['0.5', '#ff9a1f'], ['1', '#f2700c']], 'saffron'); this.bg.material.map = this.plainTex; this.bg.material.needsUpdate = true; }
  }
  /** Sit a little lower in frame (countdown), leaving a clear band above his cap for the numeral. */
  setLower(on) { this.lower = on === true ? 1 : (+on || 0); }
  /** Dim the ranger into a backdrop (post-loss game-over). */
  setDim(on) { this.dimTarget = on === true ? 1 : (+on || 0); }
  /** Push the ranger slightly to one side and behind (countdown: leaves clear space for the numeral). */
  setSide(on) { this.sideT = on ? 1 : 0; }
  setRedHeavy(on) { this.redHeavy = !!on; }
  /** Swap the hero: the biker (NAYA RECORD) instead of the ranger. */
  showBiker(on) { this.bikerHolder.visible = !!on; this.holder.visible = !on; }
  /** Whole-frame colour flip behind him: 'win' gold sunburst + flash, 'lose' red/blue police strobe, anything else neutral. */
  setMood(m) {
    this.mood = m; this.moodT = 0;
    if (this.glow) this.glow.visible = m === 'win';
    if (m === 'win') {                                  // swap to the gold backdrop (built once)
      if (!this.goldTex) this.goldTex = backdropTexture([['0', '#fff4a8'], ['0.5', '#ffcf2e'], ['1', '#ff9a1a']]);
      this.bg.material.map = this.goldTex; this.bg.material.needsUpdate = true;
    } else if (m === 'record') {                        // clean gold field + speed lines (NAYA RECORD)
      if (!this.cleanTex) this.cleanTex = backdropTexture([['0', '#ffe27a'], ['0.5', '#ffb41f'], ['1', '#ff9300']], 'clean');
      this.bg.material.map = this.cleanTex; this.bg.material.needsUpdate = true;
    } else if (m === 'draw') {                          // neutral blue-grey, nothing that reads as win or lose
      if (!this.drawTex) this.drawTex = backdropTexture([['0', '#6f84a3'], ['0.5', '#5d7290'], ['1', '#4a5d7a']], 'cool');
      this.bg.material.map = this.drawTex; this.bg.material.needsUpdate = true;
    } else if (m === 'lose') {                          // dim, dull backdrop: a jail, not a party
      if (!this.loseTex) this.loseTex = backdropTexture([['0', '#4a4560'], ['0.5', '#4a2c38'], ['1', '#5a3328']], 'dim');
      this.bg.material.map = this.loseTex; this.bg.material.needsUpdate = true;
    } else if (this.bg.material.map !== this.neutralTex) { this.bg.material.map = this.neutralTex; this.bg.material.needsUpdate = true; }
  }
  kick(amount = 0.6) { this.shake = amount; }

  update(dt) {
    this.t += dt; this.poseT += dt;
    this.f += (this.focus - this.f) * Math.min(1, dt * 7);
    this.lw += (this.lower - this.lw) * Math.min(1, dt * 6);
    this.dimK += (this.dimTarget - this.dimK) * Math.min(1, dt * 4);
    this.hemi.intensity = 1.55 * (1 - 0.45 * this.dimK); this.sun.intensity = 1.4 * (1 - 0.4 * this.dimK);
    this.rim.intensity = 2.6 * this.dimK * (this.dimTarget >= 1 ? 1 : 0.6); this.key2.intensity = 1.4 * this.dimK;
    this._place();
    this.moodT += dt;
    const bgm = this.bg.material.color, rm = this.rays.material.color;
    this.rays.material.opacity = this.plainBg ? 0.1 : 1;
    this.lines.visible = this.mood === 'record';
    if (this.mood === 'record') {
      bgm.setRGB(1.1, 1.05, 0.9); rm.setRGB(1.3, 1.15, 0.7);
      this.rays.scale.setScalar(this.raysBase * 1.6); this.rays.material.opacity = 0.7; this.rays.rotation.z -= dt * 0.25;
      this.lines.position.copy(this.rays.position); this.lines.scale.copy(this.rays.scale); this.lines.rotation.z += dt * 0.12;
    } else if (this.mood === 'win') {
      const flash = 1 + 1.4 * Math.max(0, 1 - this.moodT * 3);           // a quick gold flash that settles
      bgm.setRGB(1 + 0.8 * (flash - 1), 1 + 0.8 * (flash - 1), 1 + 0.5 * (flash - 1)); rm.setRGB(1.6, 1.3, 0.4);
      this.rays.scale.setScalar(this.raysBase * 1.9); this.rays.material.opacity = 1;
      this.rays.rotation.z -= dt * 0.9;
    } else if (this.mood === 'lose') {
      const a = this.strobeFreeze ? this.strobeFreeze === 'red' : (this.moodT % 0.34) < (this.redHeavy ? 0.31 : 0.22);   // police strobe, starts on RED and stays red-heavy so a thumbnail reads red
      if (a) { const k = this.redHeavy ? 4.4 : 3.2; bgm.setRGB(k, 0.25, 0.25); rm.setRGB(2.2, 0.4, 0.4); } else { bgm.setRGB(1.5, 0.2, 0.2); rm.setRGB(1.4, 0.3, 0.3); }   // red <-> dark red, never blue
      this.rays.rotation.z -= dt * 1.2;
    } else if (this.mood === 'draw') {
      bgm.setRGB(1, 1, 1); rm.setRGB(0.7, 1.0, 1.9); this.rays.material.opacity = 0.55; this.rays.scale.setScalar(this.raysBase * 1.1); this.rays.rotation.z -= dt * 0.2;
    } else {
      bgm.setRGB(1, 1, 1); rm.setRGB(1, 1, 1); this.rays.rotation.z -= dt * 0.35;
    }
    for (const [bn, r0] of this.baseRot) bn.rotation.copy(r0);   // reset to bind pose, then let the clips animate what they own
    if (this.plainBg) this.rays.material.opacity = 0.1;
    if (this.pose !== 'sprint') this.ranger.mixer.update(dt);   // sprint is a pure bone pose (bind pose + offsets), no clip
    this.sideK += (this.sideT - this.sideK) * Math.min(1, dt * 6);
    if (this.bikerHolder.visible) {                       // the biker: a proud little hop
      this.biker.mixer.update(dt);
      const pitch = 0.3 + Math.sin(this.t * 2.2) * 0.05;     // wheelie: front wheel up, pivoting about the rear wheel
      this.biker.root.rotation.set(pitch, Math.PI + 1.0 + Math.sin(this.t * 1.4) * 0.1, -0.1);
      this.biker.root.position.set(0, 1.05 * Math.sin(pitch) - 0.22, 0); this.biker.root.scale.setScalar(0.9);
      this.bikerHolder.position.y = 0;
      const bb = this.bikerBones;                             // raised fist
      if (bb.UpperArmR) { bb.UpperArmR.rotation.x += -2.3; bb.UpperArmR.rotation.z += 0.5; }
      if (bb.LowerArmR) bb.LowerArmR.rotation.x += -0.9;
    }
    const t = this.t, pt = this.poseT, b = this.bones;
    const add = (name, x = 0, y = 0, z = 0) => { const o = b[name]; if (o) { o.rotation.x += x; o.rotation.y += y; o.rotation.z += z; } };
    const h = this.holder;
    let sc = 1.0, bob = 0, lean = 0, yaw = 0;
    if (this.pose === 'idle') {                         // ready, rolling his shoulders
      bob = Math.sin(t * 5) * 0.03;
    } else if (this.pose === 'sheepish') {              // eyes down, hand on the back of his neck, shrinking a little
      const k = Math.min(1, pt * 5);
      sc = 1 - 0.03 * k; lean = 0; yaw = Math.sin(t * 4) * 0.05 * k;
      add('Head', 0.05 * k, 0, Math.sin(t * 5) * 0.06 * k);
      const T = [-2.8, 0, 0.5, -2.4, 0, 0];     // elbow up and out, fist folded back to the nape
      add('UpperArmR', T[0] * k, T[1] * k, T[2] * k);
      add('LowerArmR', T[3] * k + Math.sin(t * 12) * 0.12 * k, T[4] * k, T[5] * k);
    } else if (this.pose === 'smug') {                  // chest out, laughing, thumb jerked toward the thana
      const k = Math.min(1, pt * 5);
      sc = 1 + 0.04 * k; bob = Math.abs(Math.sin(t * 9)) * 0.03 * k;
      add('Head', -0.05 * k, Math.sin(t * 9) * 0.05 * k, 0.12 * k);
      add('UpperArmL', 0, 0, 0.5 * k);
      const T = [0, 0, -1.57, -0.5, 0, 0];      // arm thrown out toward the edge of the screen, finger-thumb pointing the way
      add('UpperArmR', T[0] * k, T[1] * k, T[2] * k); add('LowerArmR', T[3] * k, T[4] * k, T[5] * k);
    } else if (this.pose === 'sprint') {                // bind pose + explicit offsets (the round-22 runner): upright-ish torso, leg split, opposite arm pump
      const P = (typeof window !== 'undefined' && window.__sp) || SPRINT;
      lean = P.lean; yaw = P.yaw; bob = 0.3; sc = 0.95;
      add('UpperLegL', -1.3, 0, 0.5); add('LowerLegL', 1.6, 0, 0);
      add('UpperLegR', 0.65, 0, 0); add('LowerLegR', 0.4, 0, 0);
      add('UpperArmR', -1.1, 0, -0.2); add('LowerArmR', -1.4, 0, 0);
      add('UpperArmL', 0.9, 0, 0.2); add('LowerArmL', -0.5, 0, 0);
      add('Head', P.head[0], P.head[1], P.head[2]);        // head yaw is independent of the body yaw: it turns back toward the camera
    } else if (this.pose === 'march') {                 // striding, leaning into it, turned a little: a triumphant march
      lean = 0.2; yaw = -0.45; bob = Math.abs(Math.sin(t * 7)) * 0.06; sc = 0.92;
      add('Head', 0.0, 0.2, -0.05);
    } else if (this.pose === 'beat') {                  // pumping a fist on each count
      const k = 0.6 + 0.4 * Math.max(0, 1 - ((t * 2.2) % 1) * 2);   // fist held up, pumping on each beat
      bob = (k - 0.6) * 0.2; lean = (k - 0.6) * 0.2;
      add('UpperArmR', -2.6 * k, 0, 0.35 * k); add('LowerArmR', -0.7 * k, 0, 0);
    }
    h.scale.setScalar(sc);
    h.position.y = bob; h.position.x = -0.4 * this.sideK; h.position.z = -0.5 * this.sideK;
    h.rotation.order = this.pose === 'sprint' ? 'YXZ' : 'XYZ';   // sprint: yaw first, then lean about his own facing axis, so the lean shows on screen   // sprint: yaw first, then lean about his own facing axis (so the lean is along his direction of travel)
    h.rotation.x = lean; h.rotation.y = yaw;

    // screen shake on the count
    this.shake = Math.max(0, this.shake - dt * 2.6);
    this.camera.position.x += (Math.random() - 0.5) * this.shake * 0.5;
    this.camera.position.y += (Math.random() - 0.5) * this.shake * 0.5;
  }

  render(renderer) { ungradeScene(this.scene); renderer.render(this.scene, this.camera); }

  dispose() {
    if (this.goldTex) this.goldTex.dispose();
    if (this.streaks) { this.streaks.material.map.dispose(); }
    if (this.mutedTex) this.mutedTex.dispose();
    if (this.plainTex) this.plainTex.dispose();
    if (this.cleanTex) this.cleanTex.dispose();
    if (this.drawTex) this.drawTex.dispose();
    if (this.loseTex) this.loseTex.dispose();
    this.faceTex.dispose(); this.face.material.dispose(); this.face.geometry.dispose(); this.thumb.geometry.dispose(); this.thumb.material.dispose();
    this.scene.traverse((o) => { if (o.material && o.material.map && (o === this.bg || o === this.rays)) { o.material.map.dispose(); o.material.dispose(); o.geometry.dispose(); } });
  }
}
