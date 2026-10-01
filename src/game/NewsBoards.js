// Draws NewsCheck plates onto the roadside billboards (billboard_0/1/2 decor in Track.js).
//
// Look: Islamabad directional-sign style (blue plate, white rule, Urdu over English — cf. the
// "Sectors F-6, F-7 / Poly Clinic / Blue Area" road signs) with a small yellow NEWS label.
//
// Cost model: ONE shared 640x1536 canvas atlas (6 slots of 640x256) -> ONE CanvasTexture -> ONE shared
// MeshBasicMaterial. Every pooled billboard gets exactly one thin plane (4 verts, its own UVs pointing at
// a slot). Re-placing a pooled board just moves its UVs to the next slot (no canvas work, no allocation);
// the atlas is only repainted when the plates or the weather change (rare, async).
//
// Screen geometry: the asset builder will add a front-facing mesh named `billboard_screen`. If a board
// has one we skin that mesh (and keep preferring it); otherwise we add our own plane IN FRONT of the
// board's own 3D lettering. Measured from scenery.glb: the inner panel face is at z=-0.15 and the raised
// lettering reaches z=-0.05, so the plane sits at z=+0.02 — clear of every vertex of the original mesh,
// which is what stops the old lettering ghosting through (round-1 bug at z=-0.12).
import * as THREE from 'three';
import { bucketIcon } from './WeatherCheck.js';
import { wrapPlate } from './NewsCheck.js';

const SLOT_W = 640, SLOT_H = 256, SLOTS = 6;
const FONT = "'Noto Sans','Segoe UI',Roboto,'Helvetica Neue',Arial,sans-serif";
const FONT_UR = "'Noto Naskh Arabic','Noto Nastaliq Urdu','Noto Sans Arabic','Jameel Noori Nastaleeq','Segoe UI',Tahoma,'DejaVu Sans',Arial,sans-serif";
// fallback plane (see header): metres, in the billboard's local space
const PANEL = { w: 7.8, h: 3.0, x: 0, y: 7.4, z: 0.02 };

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
    this.material = new THREE.MeshBasicMaterial({ map: this.texture, toneMapped: false, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 });
    this._cursor = 0;
    this.boards = [];           // every board we've skinned (QA + bookkeeping)
    this.paint();
    news.on(() => this.paint());
  }

  /** Repaint all slots from the current plates + weather. Never throws. */
  paint() {
    try {
      const plates = this.news.lines();
      const w = this.getWeather();
      const temp = w && typeof w.tempC === 'number' ? `${bucketIcon(w.bucket)} ${w.tempC}°C` : '';
      this.slotText = [];
      this.slotPlates = [];
      for (let s = 0; s < SLOTS; s++) {
        const p = plates[s % plates.length] || { ur: '', en: 'Islamabad' };
        this.slotPlates.push(p);
        this.slotText.push(p.en || p.ur);
        this._drawSlot(s, p, temp);
      }
      this.texture.needsUpdate = true;
    } catch (e) { /* a drawing failure must never break the game */ }
  }

  _drawSlot(i, plate, temp) {
    const c = this.ctx, y0 = i * SLOT_H;
    c.save();
    c.beginPath(); c.rect(0, y0, SLOT_W, SLOT_H); c.clip();
    c.translate(0, y0);
    c.shadowBlur = 0;
    // blue road-sign plate with a white rule
    c.fillStyle = '#0b5fb0'; c.fillRect(0, 0, SLOT_W, SLOT_H);
    c.strokeStyle = '#ffffff'; c.lineWidth = 7; c.lineJoin = 'round';
    c.strokeRect(14, 14, SLOT_W - 28, SLOT_H - 28);
    // small news label: yellow chip, top-left; weather (same icon + temp as the menu pill), top-right
    c.fillStyle = '#ffc20e'; c.fillRect(30, 28, 150, 36);
    c.fillStyle = '#10223f'; c.textBaseline = 'middle';
    c.direction = 'ltr'; c.textAlign = 'left'; c.font = `900 24px ${FONT}`;
    c.fillText('NEWS', 40, 47);
    c.direction = 'rtl'; c.textAlign = 'right'; c.font = `700 24px ${FONT_UR}`;
    c.fillText('خبریں', 172, 46);
    if (temp) { c.direction = 'ltr'; c.textAlign = 'right'; c.fillStyle = '#d9ecff'; c.font = `800 26px ${FONT}`; c.fillText(temp, SLOT_W - 34, 47); }
    // body: Urdu over English, each auto-fit to ONE line (plates are short by construction; nothing is cut)
    const area = { top: 72, bottom: SLOT_H - 26, w: SLOT_W - 80 };
    c.fillStyle = '#ffffff'; c.textAlign = 'center';
    const both = plate.ur && plate.en;
    const rows = [];
    if (plate.ur) rows.push({ t: plate.ur, rtl: true, max: both ? 70 : 92 });
    if (plate.en) rows.push({ t: plate.en, rtl: false, max: both ? 54 : 84 });
    const slotH = (area.bottom - area.top) / rows.length;
    rows.forEach((r, k) => {
      c.direction = r.rtl ? 'rtl' : 'ltr';
      const lines = wrapPlate(r.t) || [r.t];           // <= 2 balanced lines, never cut
      let size = lines.length > 1 ? Math.min(r.max, 58) : r.max;
      for (; size > 22; size -= 2) {
        c.font = r.rtl ? `700 ${size}px ${FONT_UR}` : `900 ${size}px ${FONT}`;
        const wide = Math.max(...lines.map((l) => c.measureText(l).width));
        if (wide <= area.w && lines.length * size * 1.15 <= slotH) break;
      }
      const lh = size * 1.15, y = area.top + slotH * (k + 0.5) - (lines.length - 1) * lh / 2 + (r.rtl ? 2 : 0);
      lines.forEach((l, j) => c.fillText(l, SLOT_W / 2, y + j * lh));
    });
    c.restore();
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
