/**
 * The "Try your luck?" stage: a small dedicated Three.js scene drawn on the game's own renderer.
 * Backdrop = Pakistani truck art (chamak-patti bands, phool-patti flowers, a rotating sunburst), and the
 * opponent is the real in-game ranger model, loaded by name from Assets so a model upgrade shows up here too.
 * Game._render() draws this instead of the world while `game.standoff` is set.
 */
import * as THREE from 'three';

const TAU = Math.PI * 2;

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

function backdropTexture() {
  const W = 512, H = 910;
  const c = document.createElement('canvas'); c.width = W; c.height = H;
  const ctx = c.getContext('2d');
  const g = ctx.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, '#7b3fe4'); g.addColorStop(0.45, '#e0382b'); g.addColorStop(1, '#ff7a1a');
  ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  // small scattered flowers + dots in the field
  for (let i = 0; i < 26; i++) {
    const x = ((i * 197) % W), y = ((i * 331) % H), r = 18 + (i % 4) * 7;
    phool(ctx, x, y, r, [['#ffcc33', '#e0382b', '#1fb2a6'], ['#1fb2a6', '#ffcc33', '#e0382b'], ['#fff', '#e0382b', '#2c3e8f']][i % 3]);
  }
  ctx.fillStyle = 'rgba(26,34,56,.25)'; ctx.fillRect(0, 0, W, H);
  // chamak-patti bands top and bottom, big phool-patti flowers on the corners
  chamakPatti(ctx, 0, 0, W, 70); chamakPatti(ctx, 0, H - 90, W, 90);
  const hues = [['#ffcc33', '#e0382b', '#1fb2a6'], ['#fff', '#7b3fe4', '#ffcc33']];
  phool(ctx, 62, 118, 58, hues[0]); phool(ctx, W - 62, 118, 58, hues[1]);
  phool(ctx, 54, H - 150, 62, hues[1]); phool(ctx, W - 54, H - 150, 62, hues[0]);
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

export class Standoff {
  constructor(game) {
    this.game = game;
    this.t = 0;
    this.pose = 'idle'; this.poseT = 0;
    this.shake = 0; this.beat = 0;
    this.siren = false;
    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(36, 1, 0.1, 50);

    // backdrop fills the view regardless of aspect (cover-fit, parented to the camera)
    this.bg = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: backdropTexture(), depthTest: true, depthWrite: false }));
    this.bg.renderOrder = -3; this.camera.add(this.bg);
    this.rays = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: raysTexture(), transparent: true, depthTest: true, depthWrite: false }));
    this.rays.renderOrder = -2; this.camera.add(this.rays);
    this.scene.add(this.camera);

    this.scene.add(new THREE.HemisphereLight(0xfff2d0, 0x6a4a8a, 1.55));
    const sun = new THREE.DirectionalLight(0xffffff, 1.4); sun.position.set(2, 4, 5); this.scene.add(sun);
    this.red = new THREE.PointLight(0xff2020, 0, 9); this.red.position.set(-2.4, 2.2, 2.2);
    this.blue = new THREE.PointLight(0x2a50ff, 0, 9); this.blue.position.set(2.4, 2.2, 2.2);
    this.scene.add(this.red, this.blue);

    // the real chaser model, by name
    this.ranger = game.assets.character('ranger');
    this.holder = new THREE.Group();
    this.holder.add(this.ranger.root);
    this.ranger.root.rotation.y = Math.PI;      // chasers face -Z in the world; turn him to face the camera
    this.scene.add(this.holder);
    const idle = this.ranger.actions.Idle || this.ranger.actions.Run;
    if (idle) idle.reset().play();
    this.bones = {};
    this.ranger.root.traverse((o) => { if (o.isBone) this.bones[o.name] = o; });
    this._place();
  }

  _place() {
    const W = this.game.renderer.domElement.clientWidth || 450, H = this.game.renderer.domElement.clientHeight || 800;
    const aspect = W / H;
    const cam = this.camera; cam.aspect = aspect; cam.fov = 40; cam.updateProjectionMatrix();
    // ranger fills the upper-middle; the hands and buttons live below him in the HTML layer
    cam.position.set(0, 1.4, 7.8);
    cam.lookAt(0, 0.5, 0);
    const d = 20, hgt = 2 * d * Math.tan(THREE.MathUtils.degToRad(cam.fov / 2));
    const ta = 512 / 910, vw = hgt * aspect;       // cover-fit the backdrop art
    this.bg.position.set(0, 0, -d);
    if (aspect > ta) this.bg.scale.set(vw, vw / ta, 1); else this.bg.scale.set(hgt * ta, hgt, 1);
    this.rays.position.set(0, hgt * 0.12, -d + 1); this.rays.scale.setScalar(hgt * 1.7);
  }

  setPose(p) { this.pose = p; this.poseT = 0; }
  kick(amount = 0.6) { this.shake = amount; }
  setSiren(on) { this.siren = on; }

  update(dt) {
    this.t += dt; this.poseT += dt;
    this._place();
    this.rays.rotation.z -= dt * 0.35;
    this.ranger.mixer.update(dt);
    const t = this.t, pt = this.poseT, b = this.bones;
    const add = (name, x = 0, y = 0, z = 0) => { const o = b[name]; if (o) { o.rotation.x += x; o.rotation.y += y; o.rotation.z += z; } };
    const h = this.holder;
    let sc = 1.0, bob = 0, lean = 0, yaw = 0;
    if (this.pose === 'idle') {                         // ready, rolling his shoulders
      bob = Math.sin(t * 5) * 0.03;
    } else if (this.pose === 'sheepish') {              // bows his head, scratches it, shrinks a little
      const k = Math.min(1, pt * 4);
      sc = 1 - 0.06 * k; lean = 0.12 * k; yaw = Math.sin(t * 5) * 0.18 * k;
      add('Head', 0.55 * k, 0, Math.sin(t * 6) * 0.08 * k);
      add('UpperArmR', -2.1 * k, 0, 0.35 * k);
      add('LowerArmR', -1.2 * k + Math.sin(t * 14) * 0.35 * k, 0, 0);
    } else if (this.pose === 'smug') {                  // leans back, chest out, shoulders shaking with a laugh
      const k = Math.min(1, pt * 5);
      sc = 1 + 0.07 * k; lean = -0.05 * k; bob = Math.abs(Math.sin(t * 9)) * 0.07 * k;
      add('Head', 0.05 * k, Math.sin(t * 9) * 0.12 * k, 0);
      add('UpperArmL', 0, 0, 0.9 * k); add('UpperArmR', 0, 0, -0.9 * k);
      add('LowerArmL', -1.1 * k, 0, 0); add('LowerArmR', -1.1 * k, 0, 0);
    } else if (this.pose === 'beat') {                  // pumping a fist on each count
      const k = Math.max(0, 1 - ((t * 2.2) % 1) * 2);
      bob = k * 0.08; lean = k * 0.08;
      add('UpperArmR', -1.4 * k, 0, 0);
    }
    h.scale.setScalar(sc);
    h.position.y = bob;
    h.rotation.x = lean; h.rotation.y = yaw;

    // screen shake on the count
    this.shake = Math.max(0, this.shake - dt * 2.6);
    this.camera.position.x = (Math.random() - 0.5) * this.shake * 0.5;
    this.camera.position.y = 1.4 + (Math.random() - 0.5) * this.shake * 0.5;

    // police lights
    const on = this.siren ? Math.floor(t * 7) % 2 : -1;
    this.red.intensity = on === 0 ? 90 : 0; this.blue.intensity = on === 1 ? 90 : 0;
  }

  render(renderer) { renderer.render(this.scene, this.camera); }

  dispose() {
    this.scene.traverse((o) => { if (o.material && o.material.map && (o === this.bg || o === this.rays)) { o.material.map.dispose(); o.material.dispose(); o.geometry.dispose(); } });
  }
}
