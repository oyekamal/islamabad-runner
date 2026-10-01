// Draws NewsCheck plates onto the roadside billboards (billboard_0/1/2 decor in Track.js).
//
// Look: Islamabad directional-sign style (blue plate with rounded corners, inset white rule, chevron
// end, Urdu in Nastaliq over English at roughly equal weight — cf. the "Sectors F-6, F-7 / Poly Clinic /
// Blue Area" road signs) with a small yellow NEWS label.
//
// Cost model: ONE shared 960x2208 canvas atlas (6 slots of 960x368, drawn at 1.5x a 640x245 logical
// plate) -> ONE CanvasTexture -> ONE shared MeshBasicMaterial. Every pooled billboard gets exactly one
// thin plane (4 verts, its own UVs pointing at a slot). Re-placing a pooled board just moves its UVs to
// the next slot (no canvas work, no allocation); the atlas is only repainted when the plates, the
// weather or the Nastaliq font change (rare, async). Plate corners are transparent (alphaTest) so the
// board's own panel shows behind the rounded sign.
//
// Screen geometry: the asset builder will add a front-facing mesh named `billboard_screen`. If a board
// has one we skin that mesh (and keep preferring it); otherwise we add our own plane IN FRONT of the
// board's own 3D lettering. Measured from scenery.glb: the inner panel face is at z=-0.15 and the raised
// lettering reaches z=-0.05, so the plane sits at z=+0.02 — clear of every vertex of the original mesh.
import * as THREE from 'three';
import { bucketIcon } from './WeatherCheck.js';
import { wrapPlate } from './NewsCheck.js';

const K = 1.5;                                   // canvas pixels per logical unit
const LW = 640, LH = 245.33;                     // logical plate size (aspect of the 7.8 x 3.0 m panel)
const SLOT_W = LW * K, SLOT_H = Math.round(LH * K), SLOTS = 6;
const FONT = "'Noto Sans','Segoe UI',Roboto,'Helvetica Neue',Arial,sans-serif";
const FONT_UR = "'IRNastaliq','Noto Nastaliq Urdu','Jameel Noori Nastaleeq','Noto Naskh Arabic','Noto Sans Arabic','Segoe UI',Tahoma,'DejaVu Sans',Arial,sans-serif";
const FONT_URL = 'fonts/NotoNastaliqUrdu-Bold.ttf';   // bundled in public/fonts (OFL), relative to the page
// fallback plane (see header): metres, in the billboard's local space
const PANEL = { w: 7.8, h: 3.0, x: 0, y: 7.4, z: 0.02 };

function roundRectPath(c, x, y, w, h, r) {
  c.beginPath();
  c.moveTo(x + r, y); c.lineTo(x + w - r, y); c.quadraticCurveTo(x + w, y, x + w, y + r);
  c.lineTo(x + w, y + h - r); c.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  c.lineTo(x + r, y + h); c.quadraticCurveTo(x, y + h, x, y + h - r);
  c.lineTo(x, y + r); c.quadraticCurveTo(x, y, x + r, y); c.closePath();
}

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
    this.material = new THREE.MeshBasicMaterial({ map: this.texture, toneMapped: false, alphaTest: 0.45, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 });
    this._cursor = 0;
    this.boards = [];           // every board we've skinned (QA + bookkeeping)
    this.fontReady = false;
    this.paint();
    news.on(() => this.paint());
    this._loadFont();
  }

  /** Bundled Nastaliq face; repaint once it arrives (until then a system Urdu font is used). Never throws. */
  _loadFont() {
    try {
      if (typeof FontFace === 'undefined' || !document.fonts) return;
      const f = new FontFace('IRNastaliq', `url(${FONT_URL})`, { weight: '700' });
      f.load().then((ff) => { document.fonts.add(ff); this.fontReady = true; this.paint(); }).catch(() => {});
    } catch (e) { /* font is cosmetic */ }
  }

  /** Repaint all slots from the current plates + weather. Never throws. */
  paint() {
    try {
      const plates = this.news.lines();
      const w = this.getWeather();
      const temp = w && typeof w.tempC === 'number' ? `${bucketIcon(w.bucket)} ${w.tempC}°C` : '';
      this.slotText = [];
      this.slotPlates = [];
      this.ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);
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
    const c = this.ctx;
    c.save();
    c.translate(0, i * SLOT_H);
    c.scale(K, K);
    c.beginPath(); c.rect(0, 0, LW, LH); c.clip();
    c.shadowBlur = 0;
    // rounded blue road-sign plate, inset white rule
    roundRectPath(c, 0, 0, LW, LH, 30); c.fillStyle = '#0b5fb0'; c.fill();
    roundRectPath(c, 11, 11, LW - 22, LH - 22, 22); c.strokeStyle = '#ffffff'; c.lineWidth = 5; c.stroke();
    // chevron end (the arrow of a directional sign)
    c.strokeStyle = '#ffffff'; c.lineWidth = 11; c.lineCap = 'round'; c.lineJoin = 'round';
    c.beginPath(); c.moveTo(LW - 66, LH / 2 - 34); c.lineTo(LW - 38, LH / 2); c.lineTo(LW - 66, LH / 2 + 34); c.stroke();
    // small news label: yellow chip, top-left; weather (same icon + temp as the menu pill), top-right
    roundRectPath(c, 32, 26, 128, 30, 8); c.fillStyle = '#ffc20e'; c.fill();
    c.fillStyle = '#10223f'; c.textBaseline = 'middle';
    c.direction = 'ltr'; c.textAlign = 'left'; c.font = `900 21px ${FONT}`;
    c.fillText('NEWS', 41, 42);
    c.direction = 'rtl'; c.textAlign = 'right'; c.font = `700 19px ${FONT_UR}`;
    c.fillText('خبریں', 152, 42);
    if (temp) { c.direction = 'ltr'; c.textAlign = 'right'; c.fillStyle = '#d9ecff'; c.font = `800 22px ${FONT}`; c.fillText(temp, LW - 84, 42); }
    // body: Urdu (Nastaliq) over English at roughly equal weight; each row auto-fits, nothing is cut
    const area = { top: 66, bottom: LH - 22, left: 38, w: LW - 38 - 90 };
    const cx = area.left + area.w / 2;
    c.fillStyle = '#ffffff'; c.textAlign = 'center';
    const both = plate.ur && plate.en;
    const rows = [];
    if (plate.ur) rows.push({ t: plate.ur, rtl: true, max: both ? 52 : 66, lh: 1.55, share: both ? 0.55 : 1 });
    if (plate.en) rows.push({ t: plate.en, rtl: false, max: both ? 50 : 62, lh: 1.12, share: both ? 0.45 : 1 });
    rows.forEach((r, k) => {
      const top = area.top + (k === 1 ? (area.bottom - area.top) * rows[0].share : 0);
      const h = (area.bottom - area.top) * r.share;
      c.direction = r.rtl ? 'rtl' : 'ltr';
      const lines = wrapPlate(r.t) || [r.t];           // <= 2 balanced lines, never cut
      let size = lines.length > 1 ? Math.min(r.max, 46) : r.max;
      for (; size > 20; size -= 2) {
        c.font = r.rtl ? `700 ${size}px ${FONT_UR}` : `900 ${size}px ${FONT}`;
        const wide = Math.max(...lines.map((l) => c.measureText(l).width));
        if (wide <= area.w && lines.length * size * r.lh <= h) break;
      }
      const lh = size * r.lh, y = top + h / 2 - (lines.length - 1) * lh / 2 + (r.rtl ? size * 0.04 : 0);
      lines.forEach((l, j) => c.fillText(l, cx, y + j * lh));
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
