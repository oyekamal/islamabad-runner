// Draws NewsCheck headlines onto the roadside billboards (billboard_0/1/2 decor in Track.js).
//
// Cost model: ONE shared 640x1536 canvas atlas (6 slots of 640x256) -> ONE CanvasTexture -> ONE shared
// MeshBasicMaterial. Every pooled billboard gets exactly one thin plane (4 verts, its own UVs pointing at
// a slot). Re-placing a pooled board just moves its UVs to the next slot (no canvas work, no allocation);
// the atlas is only repainted when the headlines or the weather change (rare, async).
//
// Screen geometry: the asset builder is adding a front-facing mesh named `billboard_screen`. If a board
// has one we skin that mesh; otherwise we add our own plane flush in front of the largest flat +Z face
// (measured from scenery.glb: inner panel 7.9 x 3.1 m, centred x=0, y=7.4, face at z=-0.15).
import * as THREE from 'three';
import { bucketIcon } from './WeatherCheck.js';

const SLOT_W = 640, SLOT_H = 256, SLOTS = 6;
const HEAD_H = 62, FOOT_H = 34;
const FONT = "'Noto Sans','Segoe UI',Roboto,'Helvetica Neue',Arial,sans-serif";
const FONT_UR = "'Noto Nastaliq Urdu','Noto Naskh Arabic','Jameel Noori Nastaleeq','Segoe UI',Tahoma,Arial,sans-serif";
const RTL_RE = /[؀-ۿ]/;
// fallback plane (see header): metres, in the billboard's local space
const PANEL = { w: 7.8, h: 3.0, x: 0, y: 7.4, z: -0.12 };

export class NewsBoards {
  /** @param news NewsCheck  @param getWeather () => WeatherCheck.state | null */
  constructor(news, getWeather) {
    this.news = news;
    this.getWeather = getWeather || (() => null);
    this.canvas = document.createElement('canvas');
    this.canvas.width = SLOT_W;
    this.canvas.height = SLOT_H * SLOTS;
    this.ctx = this.canvas.getContext('2d');
    this.texture = new THREE.CanvasTexture(this.canvas);
    this.texture.colorSpace = THREE.SRGBColorSpace;
    this.texture.anisotropy = 4;
    this.material = new THREE.MeshBasicMaterial({ map: this.texture, toneMapped: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
    this._cursor = 0;
    this.boards = [];           // every board we've skinned (QA + repaint bookkeeping)
    this.paint();
    news.on(() => this.paint());
  }

  /** Repaint all slots from the current headlines + weather. Never throws. */
  paint() {
    try {
      const lines = this.news.lines();
      const w = this.getWeather();
      const temp = w && typeof w.tempC === 'number' ? `${bucketIcon(w.bucket)} ${w.tempC}°C` : '';
      this.slotText = [];
      for (let s = 0; s < SLOTS; s++) {
        const text = lines[s % lines.length] || 'ISLAMABAD';
        this.slotText.push(text);
        this._drawSlot(s, text, temp);
      }
      this.texture.needsUpdate = true;
    } catch (e) { /* a drawing failure must never break the game */ }
  }

  _drawSlot(i, text, temp) {
    const c = this.ctx, y0 = i * SLOT_H;
    c.save();
    c.beginPath(); c.rect(0, y0, SLOT_W, SLOT_H); c.clip();
    c.translate(0, y0);
    // body: deep night-blue LED panel
    c.fillStyle = '#08122b'; c.fillRect(0, 0, SLOT_W, SLOT_H);
    // header strip: amber, like a station ticker
    c.fillStyle = '#ffb703'; c.fillRect(0, 0, SLOT_W, HEAD_H);
    c.fillStyle = '#10182b';
    c.textBaseline = 'middle';
    c.direction = 'ltr'; c.textAlign = 'left';
    c.font = `900 38px ${FONT}`;
    c.fillText('ISLAMABAD NEWS', 18, HEAD_H / 2 + 2);
    c.direction = 'rtl'; c.textAlign = 'right';
    c.font = `700 34px ${FONT_UR}`;
    c.fillText('اسلام آباد خبریں', SLOT_W - 18, HEAD_H / 2 + 2);
    // headline: auto-fit, white on blue, soft cyan glow
    const area = { x: 22, y: HEAD_H + 8, w: SLOT_W - 44, h: SLOT_H - HEAD_H - FOOT_H - 14 };
    const rtl = RTL_RE.test(text);
    c.direction = rtl ? 'rtl' : 'ltr';
    c.textAlign = 'center';
    c.fillStyle = '#ffffff';
    c.shadowColor = 'rgba(80,220,255,.85)'; c.shadowBlur = 8;
    let size = 60, lines;
    for (; size >= 30; size -= 4) {
      c.font = rtl ? `700 ${size}px ${FONT_UR}` : `900 ${size}px ${FONT}`;
      lines = this._wrap(text, area.w);
      if (lines.length * size * 1.12 <= area.h) break;
    }
    const lh = size * 1.12, top = area.y + (area.h - lines.length * lh) / 2 + lh / 2;
    lines.forEach((ln, k) => c.fillText(ln, SLOT_W / 2, top + k * lh));
    c.shadowBlur = 0;
    // footer: LIVE dot + weather (same icon + temp as the menu's weather pill)
    c.fillStyle = '#0d1d44'; c.fillRect(0, SLOT_H - FOOT_H, SLOT_W, FOOT_H);
    c.direction = 'ltr'; c.textAlign = 'left'; c.font = `800 22px ${FONT}`;
    c.fillStyle = '#ff5d5d'; c.fillText('●', 18, SLOT_H - FOOT_H / 2 + 1);
    c.fillStyle = '#9fe8ff'; c.fillText('CITY LIVE', 44, SLOT_H - FOOT_H / 2 + 1);
    if (temp) { c.textAlign = 'right'; c.fillText(temp, SLOT_W - 18, SLOT_H - FOOT_H / 2 + 1); }
    // LED scanlines
    c.fillStyle = 'rgba(0,0,0,.22)';
    for (let y = 2; y < SLOT_H; y += 4) c.fillRect(0, y, SLOT_W, 1.5);
    c.fillStyle = '#ffb703'; c.fillRect(0, 0, 6, SLOT_H); c.fillRect(SLOT_W - 6, 0, 6, SLOT_H);
    c.restore();
  }

  _wrap(text, maxW) {
    const c = this.ctx, words = text.split(/\s+/), out = [];
    let cur = '';
    for (const w of words) {
      const t = cur ? cur + ' ' + w : w;
      if (cur && c.measureText(t).width > maxW) { out.push(cur); cur = w; } else cur = t;
    }
    if (cur) out.push(cur);
    return out;
  }

  /** Called by Track._decor each time a billboard is (re)placed. Idempotent per pooled mesh. */
  attach(root) {
    try {
      let b = root.userData.newsBoard;
      if (!b) {
        let screen = root.getObjectByName('billboard_screen');
        let fallback = false;
        if (screen && screen.isMesh) {
          screen.geometry = this._uvFromBounds(screen.geometry.clone());   // own copy: UVs are per board
        } else {
          fallback = true;
          const g = new THREE.PlaneGeometry(PANEL.w, PANEL.h);
          g.translate(PANEL.x, PANEL.y, PANEL.z);
          screen = new THREE.Mesh(g, this.material);
          screen.name = 'news_screen';
          screen.frustumCulled = true;
          screen.castShadow = false; screen.receiveShadow = false;
          root.add(screen);
        }
        screen.material = this.material;
        b = { mesh: screen, slot: -1, fallback };
        root.userData.newsBoard = b;
        this.boards.push(b);
      }
      this._setSlot(b, this._cursor++ % SLOTS);
    } catch (e) { /* never break track generation over a billboard */ }
  }

  _setSlot(b, slot) {
    b.slot = slot;
    const uv = b.mesh.geometry.attributes.uv;
    if (!uv) return;
    const v0 = 1 - (slot + 1) / SLOTS, v1 = 1 - slot / SLOTS;
    const u = b.uvU || (b.uvU = Float32Array.from({ length: uv.count }, (_, k) => uv.getX(k)));       // normalised 0..1 in-slot u
    const v = b.uvV || (b.uvV = Float32Array.from({ length: uv.count }, (_, k) => uv.getY(k)));       // normalised 0..1 in-slot v
    for (let k = 0; k < uv.count; k++) uv.setXY(k, u[k], v0 + v[k] * (v1 - v0));
    uv.needsUpdate = true;
  }

  /** Project a (screen) geometry's local XY bounds onto 0..1 UVs so any quad maps to the full slot. */
  _uvFromBounds(g) {
    g.computeBoundingBox();
    const bb = g.boundingBox, p = g.attributes.position;
    const uv = new Float32Array(p.count * 2);
    const sx = bb.max.x - bb.min.x || 1, sy = bb.max.y - bb.min.y || 1;
    for (let k = 0; k < p.count; k++) { uv[k * 2] = (p.getX(k) - bb.min.x) / sx; uv[k * 2 + 1] = (p.getY(k) - bb.min.y) / sy; }
    g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
    return g;
  }
}
