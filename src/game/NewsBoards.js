// Draws NewsCheck plates onto the roadside billboards (billboard_0/1/2 decor in Track.js).
//
// Look: Islamabad directional signs — an ARROW-shaped plate (pointed end) with an inset white rule, blue
// for the city and brown for tourist places, Urdu in Nastaliq over English in a condensed bold sans (English
// at least as large as the Urdu). Live headlines use a plain news-ticker plate (amber "ISLAMABAD NEWS /
// اسلام آباد خبریں" header, white title wrapped to 2 lines, cut with "…" only if it cannot fit).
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

const K = 1.5;                                   // canvas pixels per logical unit
const LW = 640, LH = 245.33;                     // logical plate size (aspect of the 7.8 x 3.0 m panel)
const SLOT_W = LW * K, SLOT_H = Math.round(LH * K), SLOTS = 6;
const FONT = "'Noto Sans','Segoe UI',Roboto,'Helvetica Neue',Arial,sans-serif";
const FONT_UR = "'IRNastaliq','Noto Nastaliq Urdu','Jameel Noori Nastaleeq','Noto Naskh Arabic','Noto Sans Arabic','Segoe UI',Tahoma,'DejaVu Sans',Arial,sans-serif";
const TCOND = 0.72;                              // ticker headline squeeze: bold condensed so the headline can be set BIG (cap height is what the rider reads)
const TICK = { top: 42, h: 192, w: 640 - 2 * 20 };   // ticker body area (logical): wide + tall so the headline gets the biggest cap height
const COND = 0.8;                                // horizontal squeeze = condensed bold sans, identical on every device
const FONT_URL = 'fonts/NotoNastaliqUrdu-Bold.ttf';   // bundled in public/fonts (OFL), relative to the page
// fallback plane (see header): metres, in the billboard's local space
const PANEL = { w: 7.8, h: 3.0, x: 0, y: 7.4, z: 0.02 };

/** Arrow-shaped sign silhouette: rounded left corners, pointed right end (logical plate coordinates). */
function arrowPath(c) {
  const r = 26, tip = 74;
  c.beginPath();
  c.moveTo(r, 0); c.lineTo(LW - tip, 0);
  c.lineTo(LW - 6, LH / 2 - 8); c.quadraticCurveTo(LW, LH / 2, LW - 6, LH / 2 + 8);
  c.lineTo(LW - tip, LH);
  c.lineTo(r, LH); c.quadraticCurveTo(0, LH, 0, LH - r);
  c.lineTo(0, r); c.quadraticCurveTo(0, 0, r, 0); c.closePath();
}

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
      this.slotCap = [];      // cap height of each slot's main text, in logical plate units (QA: tools/qa/board-read-probe.mjs)
      this.ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);
      for (let s = 0; s < SLOTS; s++) {
        const p = plates[s % plates.length] || { ur: '', en: 'Islamabad' };
        this.slotPlates.push(p);
        this.slotText.push(p.news ? p.text : (p.en || p.ur));
        this.slotCap.push(this._drawSlot(s, p, temp));
      }
      this.texture.needsUpdate = true;
    } catch (e) { /* a drawing failure must never break the game */ }
  }

  /** Fit a headline into <= 2 lines inside the ticker body, shrinking the font; only if it STILL doesn't fit at the
   *  minimum size is it cut at a word boundary with "…". Returns {lines,size,truncated,maxWidth,limit}. */
  layoutHeadline(text, rtl) {
    const c = this.ctx, f = rtl ? 1 : TCOND, limit = TICK.w, lhMul = rtl ? 1.6 : 1.14;
    const setFont = (s) => { c.font = rtl ? `700 ${s}px ${FONT_UR}` : `900 ${s}px ${FONT}`; };
    const meas = (s) => c.measureText(s).width * f;
    c.direction = rtl ? 'rtl' : 'ltr';
    const words = String(text).trim().split(/\s+/);
    const wrap = () => {
      const lines = []; let cur = '';
      for (const w of words) { const t = cur ? cur + ' ' + w : w; if (cur && meas(t) > limit) { lines.push(cur); cur = w; } else cur = t; }
      if (cur) lines.push(cur);
      return lines;
    };
    let size = 76, lines = [];
    for (; size >= 28; size -= 2) {
      setFont(size);
      lines = wrap();
      if (lines.length <= 2 && lines.length * size * lhMul <= TICK.h && lines.every((l) => meas(l) <= limit)) return { lines, size, truncated: false, maxWidth: Math.max(...lines.map(meas)), limit };
    }
    size = 28; setFont(size);
    lines = wrap();
    let l2 = (lines[1] || '').split(' ');
    if (lines.length > 2) l2 = lines.slice(1).join(' ').split(' ');
    let tail = l2.join(' ') + '…';
    while (l2.length > 1 && meas(tail) > limit) { l2.pop(); tail = l2.join(' ') + '…'; }
    const out = [lines[0], tail];
    return { lines: out, size, truncated: true, maxWidth: Math.max(...out.map(meas)), limit };
  }

  /** Cap height of the headline / English row in logical plate units (Latin caps ~0.72 em, Nastaliq body ~0.55 em). */
  static capOf(size, rtl) { return Math.round(size * (rtl ? 0.55 : 0.72) * 10) / 10; }

  /** Live headline: plain news-ticker plate with a small "ISLAMABAD NEWS / اسلام آباد خبریں" header. */
  _drawTicker(plate) {
    const c = this.ctx;
    roundRectPath(c, 0, 0, LW, LH, 22); c.fillStyle = '#0a1a3f'; c.fill();
    c.save(); roundRectPath(c, 0, 0, LW, LH, 22); c.clip();
    c.fillStyle = '#ffb703'; c.fillRect(0, 0, LW, 34);
    c.fillStyle = '#ffb703'; c.fillRect(0, LH - 6, LW, 6);
    c.fillStyle = '#10182b'; c.textBaseline = 'middle';
    c.direction = 'ltr'; c.textAlign = 'left'; c.font = `900 22px ${FONT}`;
    c.save(); c.translate(18, 18); c.scale(TCOND, 1); c.fillText('ISLAMABAD NEWS', 0, 0); c.restore();
    c.direction = 'rtl'; c.textAlign = 'right'; c.font = `700 19px ${FONT_UR}`;
    c.fillText('اسلام آباد خبریں', LW - 18, 19);
    const L = this.layoutHeadline(plate.text, plate.rtl);
    c.fillStyle = '#ffffff'; c.textAlign = 'center'; c.direction = plate.rtl ? 'rtl' : 'ltr';
    c.font = plate.rtl ? `700 ${L.size}px ${FONT_UR}` : `900 ${L.size}px ${FONT}`;
    const lh = L.size * (plate.rtl ? 1.6 : 1.14), cy = TICK.top + TICK.h / 2 - (L.lines.length - 1) * lh / 2 + (plate.rtl ? L.size * 0.04 : 0);
    L.lines.forEach((l, j) => {
      if (plate.rtl) c.fillText(l, LW / 2, cy + j * lh);
      else { c.save(); c.translate(LW / 2, cy + j * lh); c.scale(TCOND, 1); c.fillText(l, 0, 0); c.restore(); }
    });
    c.restore();
    return NewsBoards.capOf(L.size, plate.rtl);
  }

  _drawSlot(i, plate, temp) {
    const c = this.ctx;
    c.save();
    c.translate(0, i * SLOT_H);
    c.scale(K, K);
    c.beginPath(); c.rect(0, 0, LW, LH); c.clip();
    c.shadowBlur = 0;
    if (plate.news) { const cap = this._drawTicker(plate); c.restore(); return cap; }
    // arrow-shaped directional sign (pointed end), brown for tourist places / blue for the city,
    // with a white rule inset a constant distance from the outline (clip + double stroke)
    const fill = plate.tone === 'brown' ? '#7b4a22' : '#0b5fb0';
    arrowPath(c);
    c.fillStyle = fill; c.fill();
    c.save();
    arrowPath(c); c.clip();
    c.lineJoin = 'round';
    arrowPath(c); c.strokeStyle = '#ffffff'; c.lineWidth = 2 * 17; c.stroke();
    arrowPath(c); c.strokeStyle = fill; c.lineWidth = 2 * 11.5; c.stroke();
    c.restore();
    // weather uses the menu pill's icon + temp
    c.textBaseline = 'middle';
    if (temp) { c.direction = 'ltr'; c.textAlign = 'right'; c.fillStyle = 'rgba(255,255,255,.8)'; c.font = `800 20px ${FONT}`; c.fillText(temp, LW - 96, 33); }
    // body: Urdu (Nastaliq) over English in a CONDENSED bold sans, English >= Urdu in size; one line each, never cut
    const area = { top: 54, bottom: LH - 22, left: 40, w: LW - 40 - 92 };
    const cx = area.left + area.w / 2;
    c.fillStyle = '#ffffff'; c.textAlign = 'center';
    const rows = [];
    if (plate.ur) rows.push({ t: plate.ur, rtl: true });
    if (plate.en) rows.push({ t: plate.en, rtl: false });
    const rowH = (area.bottom - area.top) / rows.length, single = rows.length === 1;
    // size the English row first, then keep Urdu no bigger than it
    let enSize = 0;
    const fit = (r, max, cap) => {
      c.direction = r.rtl ? 'rtl' : 'ltr';
      let size = Math.min(max, cap);
      for (; size > 18; size -= 2) {
        c.font = r.rtl ? `700 ${size}px ${FONT_UR}` : `900 ${size}px ${FONT}`;
        const wdt = c.measureText(r.t).width * (r.rtl ? 1 : COND);
        if (wdt <= area.w && size * (r.rtl ? 1.55 : 1.12) <= rowH) break;
      }
      return size;
    };
    const en = rows.find((r) => !r.rtl);
    if (en) enSize = fit(en, single ? 72 : 56, 99);
    let cap = 0;
    rows.forEach((r, k) => {
      const size = r.rtl ? fit(r, single ? 72 : 52, enSize || 99) : enSize;
      const y = area.top + rowH * (k + 0.5) + (r.rtl ? size * 0.04 : 0);
      c.direction = r.rtl ? 'rtl' : 'ltr';
      c.font = r.rtl ? `700 ${size}px ${FONT_UR}` : `900 ${size}px ${FONT}`;
      if (!cap || !r.rtl) cap = NewsBoards.capOf(size, r.rtl);   // the English row is the reference text when there is one
      if (r.rtl) c.fillText(r.t, cx, y);
      else { c.save(); c.translate(cx, y); c.scale(COND, 1); c.fillText(r.t, 0, 0); c.restore(); }
    });
    c.restore();
    return cap;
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
      this._setSlot(b, (this._cursor++ >> 1) % SLOTS);   // boards come in pairs showing the SAME plate (~60 m apart): a second look at the headline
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
