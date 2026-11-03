import { CHARACTERS, BIKES } from '../data/characters.js';
import { Standoff } from '../game/Standoff.js';
import { handSVG, rangerFaceSVG, ME_STYLE, RANGER_STYLE } from './hands.js';
import { MISSION_SETS, MAX_MULTIPLIER, DAILY_REWARDS } from '../data/missions.js';
import { POWERUP_UPGRADE_COST, HOVERBOARD_COST, HEADSTART_COST, SCORE_BOOSTER_COST, MYSTERY_BOX_COST, BUBBLES_PER_TURBO } from '../game/constants.js';
import { ACHIEVEMENTS, rewardText } from '../data/achievements.js';
import { bucketIcon } from '../game/WeatherCheck.js';
// One line-icon set for the interface chrome (lucide paths, 24 grid, 1.75 stroke). The 3D scene and shop swatches keep their own art.
const ICON_PATHS = {"user": "<path d=\"M19 21v-2a4 4 0 0 0-4-4H9a4 4 0 0 0-4 4v2\"/><circle cx=\"12\" cy=\"7\" r=\"4\"/>", "key": "<circle cx=\"7.5\" cy=\"15.5\" r=\"5.5\"/><path d=\"m21 2-9.6 9.6\"/><path d=\"m15.5 7.5 3 3L22 7l-3-3\"/>", "settings": "<path d=\"M12.22 2h-.44a2 2 0 0 0-2 2v.18a2 2 0 0 1-1 1.73l-.43.25a2 2 0 0 1-2 0l-.15-.08a2 2 0 0 0-2.73.73l-.22.38a2 2 0 0 0 .73 2.73l.15.1a2 2 0 0 1 1 1.72v.51a2 2 0 0 1-1 1.74l-.15.09a2 2 0 0 0-.73 2.73l.22.38a2 2 0 0 0 2.73.73l.15-.08a2 2 0 0 1 2 0l.43.25a2 2 0 0 1 1 1.73V20a2 2 0 0 0 2 2h.44a2 2 0 0 0 2-2v-.18a2 2 0 0 1 1-1.73l.43-.25a2 2 0 0 1 2 0l.15.08a2 2 0 0 0 2.73-.73l.22-.39a2 2 0 0 0-.73-2.73l-.15-.08a2 2 0 0 1-1-1.74v-.5a2 2 0 0 1 1-1.74l.15-.09a2 2 0 0 0 .73-2.73l-.22-.38a2 2 0 0 0-2.73-.73l-.15.08a2 2 0 0 1-2 0l-.43-.25a2 2 0 0 1-1-1.73V4a2 2 0 0 0-2-2z\"/><circle cx=\"12\" cy=\"12\" r=\"3\"/>", "pencil": "<path d=\"M17 3a2.85 2.83 0 1 1 4 4L7.5 20.5 2 22l1.5-5.5Z\"/>", "rocket": "<path d=\"M4.5 16.5c-1.5 1.26-2 5-2 5s3.74-.5 5-2c.71-.84.7-2.13-.09-2.91a2.18 2.18 0 0 0-2.91-.09z\"/><path d=\"m12 15-3-3a22 22 0 0 1 2-3.95A12.88 12.88 0 0 1 22 2c0 2.72-.78 7.5-6 11a22.35 22.35 0 0 1-4 2z\"/><path d=\"M9 12H4s.55-3.03 2-4c1.62-1.08 5 0 5 0\"/><path d=\"M12 15v5s3.03-.55 4-2c1.08-1.62 0-5 0-5\"/>", "star": "<polygon points=\"12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2\"/>", "zap": "<polygon points=\"13 2 3 14 12 14 11 22 21 10 12 10 13 2\"/>", "bag": "<path d=\"M6 2 3 6v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6l-3-4z\"/><path d=\"M3 6h18\"/><path d=\"M16 10a4 4 0 0 1-8 0\"/>", "target": "<circle cx=\"12\" cy=\"12\" r=\"10\"/><circle cx=\"12\" cy=\"12\" r=\"6\"/><circle cx=\"12\" cy=\"12\" r=\"2\"/>", "type": "<polyline points=\"4 7 4 4 20 4 20 7\"/><line x1=\"9\" x2=\"15\" y1=\"20\" y2=\"20\"/><line x1=\"12\" x2=\"12\" y1=\"4\" y2=\"20\"/>", "users": "<path d=\"M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2\"/><circle cx=\"9\" cy=\"7\" r=\"4\"/><path d=\"M22 21v-2a4 4 0 0 0-3-3.87\"/><path d=\"M16 3.13a4 4 0 0 1 0 7.75\"/>", "trophy": "<path d=\"M6 9H4.5a2.5 2.5 0 0 1 0-5H6\"/><path d=\"M18 9h1.5a2.5 2.5 0 0 0 0-5H18\"/><path d=\"M4 22h16\"/><path d=\"M10 14.66V17c0 .55-.47.98-.97 1.21C7.85 18.75 7 20.24 7 22\"/><path d=\"M14 14.66V17c0 .55.47.98.97 1.21C16.15 18.75 17 20.24 17 22\"/><path d=\"M18 2H6v7a6 6 0 0 0 12 0V2Z\"/>", "up": "<path d=\"m5 12 7-7 7 7\"/><path d=\"M12 19V5\"/>", "down": "<path d=\"M12 5v14\"/><path d=\"m19 12-7 7-7-7\"/>", "check": "<path d=\"M20 6 9 17l-5-5\"/>", "flame": "<path d=\"M8.5 14.5A2.5 2.5 0 0 0 11 12c0-1.38-.5-2-1-3-1.07-2.14-.22-4.05 2-6 .5 2.5 2 4.9 4 6.5 2 1.6 3 3.5 3 5.5a7 7 0 1 1-14 0c0-1.15.43-2.29 1-3a2.5 2.5 0 0 0 2.5 2.5z\"/>", "medal": "<path d=\"M7.21 15 2.66 7.14a2 2 0 0 1 .13-2.2L4.4 2.8A2 2 0 0 1 6 2h12a2 2 0 0 1 1.6.8l1.6 2.14a2 2 0 0 1 .14 2.2L16.79 15\"/><path d=\"M11 12 5.12 2.2\"/><path d=\"m13 12 5.88-9.8\"/><path d=\"M8 7h8\"/><circle cx=\"12\" cy=\"17\" r=\"5\"/>"};
const ic = (n, z = 20) => `<svg class="ic" width="${z}" height="${z}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICON_PATHS[n]}</svg>`;

const fmt = (n) => Math.floor(n).toLocaleString('en-US');
const ESC_MAP = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
const escHtml = (str) => String(str == null ? '' : str).replace(/[&<>"']/g, (c) => ESC_MAP[c]);
// Unicode-aware: letters (incl. Urdu/Arabic/Devanagari/etc via \p{L}), combining marks (\p{M},
// needed for diacritics on those scripts), digits (\p{N}) and spaces. Capped at 12 CODE POINTS
// (Array.from, not .length, so surrogate-pair/combining-mark names aren't truncated mid-glyph).
const NAME_ALLOWED_CHAR = /[\p{L}\p{M}\p{N} ]/u;
const NAME_DISALLOWED = /[^\p{L}\p{M}\p{N} ]/u;
const codePointLen = (str) => Array.from(String(str || '')).length;
const cleanName = (raw) => {
  const collapsed = String(raw || '').trim().replace(/\s+/g, ' ');
  const filtered = Array.from(collapsed).filter((ch) => NAME_ALLOWED_CHAR.test(ch)).join('');
  return Array.from(filtered).slice(0, 12).join('');
};
/** Validate a name-editor input value. Returns {valid, error} — error is the exact string to show inline. */
const validateName = (raw) => {
  const trimmed = String(raw || '').trim();
  if (!trimmed) return { valid: false, error: "Name can't be empty" };
  if (NAME_DISALLOWED.test(raw)) return { valid: false, error: 'Letters and numbers only' };
  return { valid: true, error: '' };
};
// Satirical protest-day death lines. Generic pool rotates; cause-keyed lines fire ~half the time.
const DEATH_LINES = [
  '954 others join you today. Section 144 is still in effect.',
  'Mobile internet is down in the twin cities. Your run was not uploaded anyway.',
  'Route diverted via Srinagar Highway. Estimated delay: forever.',
  'The biryani at the thana is reportedly decent.',
  'Containers on every exit. Even the Metro bus gave up.',
  'Your FIR has been drafted. Spelling of your name: creative.',
  'Islamabad Traffic Police thanks you for your cooperation.',
  'Schools closed tomorrow. Not for you — you are in the lockup.',
  'Section 144: no gatherings of more than one motorcycle.',
  'Red Zone sealed. Blue Area confused. You: arrested.',
];
const DEATH_LINES_BY_CAUSE = {
  container: 'That container was placed there for exactly this purpose.',
  jeep: 'The jeep had right of way. The jeep always has right of way.',
  teargas: 'Onions in the pocket next time. Ask any regular.',
  caught: 'Rangers say you "looked suspicious". It was the helmet.',
  police_barricade: 'Barricade 1, motorcycle 0.',
  road_closed_gantry: 'ROAD CLOSED means the road is closed. Even for you.',
  pillar: 'Overpass pillars: undefeated since 2009.',
  barrier_mid: 'Police tape: the most effective weapon in Islamabad.',
};
const TUTORIAL_STEPS = [
  { text: 'SWIPE ⬅ ➡ TO CHANGE LANES', acts: ['left', 'right'] },
  { text: 'SWIPE ⬆ TO JUMP', acts: ['up'] },
  { text: 'SWIPE ⬇ TO DUCK', acts: ['down'] },
  { text: 'RIDE UP RAMPS ONTO CONTAINERS', acts: [], ms: 3500 },
  { text: 'DOUBLE TAP FOR TURBO ⚡', acts: ['doubletap'] },
];
const TUTORIAL_CAP_MS = 6000;
/** Count a number up from 0 to `to` inside `el` over `ms` (eased). */
const countUp = (el, to, ms = 800, suffix = '') => {
  const t0 = performance.now();
  const step = (now) => {
    const k = Math.min(1, (now - t0) / ms);
    const e = 1 - Math.pow(1 - k, 3);
    el.textContent = fmt(to * e) + suffix;
    if (k < 1 && el.isConnected) requestAnimationFrame(step);
  };
  requestAnimationFrame(step);
};
const h = (html) => { const t = document.createElement('template'); t.innerHTML = html.trim(); return t.content.firstElementChild; };
const PU_LABEL = { jetpack: 'J', sneakers: 'N', magnet: 'M', multiplier: '2X', hover: 'T' };
const PU_NAME = { jetpack: 'Jetpack', sneakers: 'Nitro Springs', magnet: 'Coin Magnet', multiplier: '2X Multiplier' };
const SHOP_TAB_LABEL = { items: 'Items', characters: 'Riders', bikes: 'Bikes', upgrades: 'Power-ups' };
const hexLuminance = (hex) => {
  const m = /^#?([0-9a-f]{6})$/i.exec(hex || '');
  if (!m) return 0.5;
  const n = parseInt(m[1], 16);
  const r = (n >> 16) & 255, g = (n >> 8) & 255, b = n & 255;
  return (0.299 * r + 0.587 * g + 0.114 * b) / 255;
};
/** Small tinted bike silhouette (no image assets) so bike cards read distinctly at a glance.
 * The swatch background is the bike's own body colour, so the frame stroke can't reuse bike_body
 * (invisible on itself) — it uses a fixed light/dark ink chosen for contrast against that swatch,
 * while the wheel rims carry each bike's own rim/dark accent colour for per-card distinction. */
// GAP B fix: one shared geometry made every bike card look identical (only colour differed).
// Each `shape` below draws its own hand-written frame/wheel/accent path so the silhouette itself
// reads as a different bike, matching its perk description — upright classic, classic + tall
// decorated rear panel, knobbly higher trail bike, low faired speed profile, long slammed
// lowrider, tall-suspension bouncer.
const BIKE_SHAPES = {
  // Seventy Classic — upright commuter frame, straight fork, small seat.
  classic: (frame, rim, dark) => `
    <circle cx="14" cy="30" r="9" fill="none" stroke="${rim}" stroke-width="4"/>
    <circle cx="50" cy="30" r="9" fill="none" stroke="${rim}" stroke-width="4"/>
    <path d="M14 30 L26 14 L42 14 L50 30 M26 14 L20 30 M42 14 L34 30 M42 14 L50 8" fill="none" stroke="${frame}" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/>
    <path d="M17 8 h11" stroke="${frame}" stroke-width="4" stroke-linecap="round"/>`,
  // Truck Art — same upright frame, plus a tall decorated rear panel + pennant flag.
  truckart: (frame, rim, dark) => `
    <circle cx="14" cy="30" r="9" fill="none" stroke="${rim}" stroke-width="4"/>
    <circle cx="50" cy="30" r="9" fill="none" stroke="${rim}" stroke-width="4"/>
    <path d="M14 30 L26 14 L42 14 L50 30 M26 14 L20 30 M42 14 L34 30" fill="none" stroke="${frame}" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/>
    <rect x="44" y="4" width="9" height="12" rx="1.5" fill="${dark}" stroke="${frame}" stroke-width="2"/>
    <path d="M53 5 L60 8 L53 11 Z" fill="${frame}"/>
    <path d="M17 8 h11" stroke="${frame}" stroke-width="4" stroke-linecap="round"/>`,
  // Margalla Green — knobbly trail bike, higher stance: bigger wheels, dashed knobbly tread, tall frame.
  trail: (frame, rim, dark) => `
    <circle cx="13" cy="28" r="10.5" fill="none" stroke="${rim}" stroke-width="4.5" stroke-dasharray="2.5 3"/>
    <circle cx="51" cy="28" r="10.5" fill="none" stroke="${rim}" stroke-width="4.5" stroke-dasharray="2.5 3"/>
    <circle cx="13" cy="28" r="10.5" fill="none" stroke="${frame}" stroke-width="1"/>
    <circle cx="51" cy="28" r="10.5" fill="none" stroke="${frame}" stroke-width="1"/>
    <path d="M13 28 L24 10 L40 10 L51 28 M24 10 L19 28 M40 10 L36 28 M40 10 L48 4" fill="none" stroke="${frame}" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/>
    <path d="M15 4 h10" stroke="${frame}" stroke-width="4" stroke-linecap="round"/>`,
  // Metro Express — low faired speed profile: long low belly fairing, laid-back stance.
  sport: (frame, rim, dark) => `
    <circle cx="12" cy="32" r="7.5" fill="none" stroke="${rim}" stroke-width="3.5"/>
    <circle cx="52" cy="32" r="7.5" fill="none" stroke="${rim}" stroke-width="3.5"/>
    <path d="M4 32 Q10 20 22 20 L46 20 Q58 20 60 32 Q40 27 32 27 Q20 27 4 32 Z" fill="${dark}" stroke="${frame}" stroke-width="2" stroke-linejoin="round"/>
    <path d="M46 20 L54 10" fill="none" stroke="${frame}" stroke-width="4" stroke-linecap="round"/>
    <path d="M48 9 h9" stroke="${frame}" stroke-width="4" stroke-linecap="round"/>`,
  // Lowrider — long, stretched wheelbase, slammed frame that sits almost on the axles.
  lowrider: (frame, rim, dark) => `
    <circle cx="8" cy="30" r="8" fill="none" stroke="${rim}" stroke-width="4"/>
    <circle cx="56" cy="30" r="8" fill="none" stroke="${rim}" stroke-width="4"/>
    <path d="M8 26 L20 24 L44 24 L56 26 M20 24 L26 30 M44 24 L38 30 M44 24 L52 20" fill="none" stroke="${frame}" stroke-width="3.5" stroke-linecap="round" stroke-linejoin="round"/>
    <path d="M23 22 h9" stroke="${frame}" stroke-width="3.5" stroke-linecap="round"/>
    <circle cx="32" cy="18" r="2" fill="${dark}"/>`,
  // Bouncer — tall raised suspension: frame sits well above the axles on visible zig-zag springs.
  bouncer: (frame, rim, dark) => `
    <circle cx="14" cy="32" r="8" fill="none" stroke="${rim}" stroke-width="4"/>
    <circle cx="50" cy="32" r="8" fill="none" stroke="${rim}" stroke-width="4"/>
    <path d="M14 32 L16 24 L12 18 L16 12 L12 6" fill="none" stroke="${dark}" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"/>
    <path d="M50 32 L48 24 L52 18 L48 12 L52 6" fill="none" stroke="${dark}" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"/>
    <path d="M12 6 L44 6 L50 32" fill="none" stroke="${frame}" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/>
    <path d="M18 2 h11" stroke="${frame}" stroke-width="4" stroke-linecap="round"/>`,
};
const bikeSVG = (b) => {
  const bg = b.swatch || (b.palette && b.palette.bike_body) || '#e0382b';
  const rim = (b.palette && b.palette.rim) || (b.palette && b.palette.bike_dark) || '#2b2b2b';
  const dark = (b.palette && b.palette.bike_dark) || (b.palette && b.palette.bike_metal) || rim;
  const frame = hexLuminance(bg) > 0.6 ? '#1a2238' : '#ffffff';
  const draw = BIKE_SHAPES[b.shape] || BIKE_SHAPES.classic;
  return `<svg viewBox="0 0 64 40" width="38" height="26" aria-hidden="true" focusable="false">${draw(frame, rim, dark)}</svg>`;
};
/** Small rider portrait so character cards read distinctly at a glance, like the bike silhouettes
 * above — built only from each character's EXISTING palette fields (jacket/helmet/skin), no new
 * data. BUG 16b fix: every card previously drew the exact same plain circle-head-on-jacket shape
 * and relied on flat colour alone to differentiate riders; each shape below adds one distinguishing
 * silhouette accent true to that character's description (courier strap, racer visor+ponytail,
 * mechanic cap+wrench, medic full-face helmet+cross, Sardar Ji's turban, Chacha's flat cap+
 * moustache, the ranger's tactical helmet+chevron) while still keying every colour off that
 * character's own palette so a re-palette elsewhere in the data file is picked up automatically. */
const RIDER_SHAPES = {
  zain: (skin, helmet, jacket) => `
    <circle cx="32" cy="38" r="15" fill="${jacket}"/>
    <circle cx="32" cy="24" r="13" fill="${skin}"/>
    <path d="M19 20 a13 13 0 0 1 26 0 v3 h-26 z" fill="${helmet}"/>
    <path d="M14 46 L26 33" stroke="${helmet}" stroke-width="3.5" stroke-linecap="round"/>`,
  noor: (skin, helmet, jacket) => `
    <circle cx="32" cy="38" r="15" fill="${jacket}"/>
    <circle cx="32" cy="24" r="13" fill="${skin}"/>
    <path d="M19 22 a13 13 0 0 1 26 0" fill="none" stroke="${helmet}" stroke-width="5" stroke-linecap="round"/>
    <path d="M45 15 q7 5 3 14" fill="none" stroke="${helmet}" stroke-width="3" stroke-linecap="round"/>`,
  guddu: (skin, helmet, jacket) => `
    <circle cx="32" cy="38" r="15" fill="${jacket}"/>
    <circle cx="32" cy="24" r="13" fill="${skin}"/>
    <path d="M19 21 a13 8 0 0 1 26 0 z" fill="${helmet}"/>
    <path d="M22 47 l4.5 -5 l4.5 5 l4.5 -5 l4.5 5" fill="none" stroke="${helmet}" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>`,
  rida: (skin, helmet, jacket) => `
    <circle cx="32" cy="38" r="15" fill="${jacket}"/>
    <circle cx="32" cy="24" r="13" fill="${skin}"/>
    <path d="M18 21 a14 14 0 0 1 28 0 v4 h-28 z" fill="${helmet}"/>
    <rect x="29" y="40" width="6" height="14" rx="2" fill="#fff"/>
    <rect x="24" y="45" width="16" height="6" rx="2" fill="#fff"/>`,
  sardar: (skin, helmet, jacket) => `
    <circle cx="32" cy="40" r="15" fill="${jacket}"/>
    <path d="M15 29 a17 15 0 0 1 34 0 q-17 9 -34 0 Z" fill="${helmet}"/>
    <circle cx="33" cy="15" r="3.5" fill="${helmet}"/>`,
  chacha: (skin, helmet, jacket, dark) => `
    <circle cx="32" cy="38" r="15" fill="${jacket}"/>
    <circle cx="32" cy="24" r="13" fill="${skin}"/>
    <path d="M17 20 a15 8 0 0 1 30 0 z" fill="${helmet}"/>
    <path d="M23 31 q9 5 18 0" fill="none" stroke="${dark}" stroke-width="3" stroke-linecap="round"/>`,
  ranger: (skin, helmet, jacket, dark) => `
    <circle cx="32" cy="38" r="15" fill="${jacket}"/>
    <circle cx="32" cy="24" r="13" fill="${skin}"/>
    <path d="M19 20 a13 13 0 0 1 26 0 v3 h-26 z" fill="${helmet}"/>
    <path d="M25 14 L32 9 L39 14 L32 18 Z" fill="${dark}"/>`,
};
const riderSVG = (c) => {
  const p = c.palette || {};
  const skin = p.skin || '#e8b58a';
  const helmet = p.helmet || '#2b2b2b';
  const jacket = p.jacket || '#1fb2a6';
  const dark = p.jacket_dark || p.pants || '#1a2238';
  const draw = RIDER_SHAPES[c.id] || RIDER_SHAPES.zain;
  return `<svg viewBox="0 0 64 64" width="34" height="34" aria-hidden="true" focusable="false">${draw(skin, helmet, jacket, dark)}</svg>`;
};
/** Card status badge for locked/owned/selected shop entries. */
const cardBadge = ({ selected, owned, locked }) => {
  if (selected) return '<span class="tag tag-selected">SELECTED</span>';
  if (owned) return '<span class="tag tag-owned">OWNED</span>';
  if (locked) return '<span class="tag tag-locked">🔒</span>';
  return '';
};

export class UI {
  constructor(root) {
    this.root = root;
    this.game = null;
    this.prerun = { headstart: false, booster: false };
    this.toastEl = null;
  }

  clear() { this.root.innerHTML = ''; this.hud = null; }

  // ------------------------------------------------------------------ boot screens
  showLoading(p) {
    if (!this.loadingEl) {
      this.loadingEl = h(`<div id="loading" class="screen ui-block">
        <div class="logo"><span class="l1">ISLAMABAD</span><span class="l2">RUNNER</span></div>
        <div style="height:24px"></div>
        <div class="progress"><i style="width:0%"></i></div>
        <div style="margin-top:12px;font-weight:900;text-shadow:0 2px 0 #1a2238">Loading the city…</div></div>`);
      this.root.appendChild(this.loadingEl);
    }
    this.loadingEl.querySelector('.progress i').style.width = Math.round(p * 100) + '%';
  }

  showError(e) {
    this.clear();
    this.root.appendChild(h(`<div class="screen dim ui-block"><div class="panel"><h2>Oops</h2><p>${String(e && e.message || e)}</p><p class="small-note">Your device needs WebGL2 to run this game.</p></div></div>`));
  }

  attach(game) {
    this.game = game;
    game.on('tapToPlay', () => this.startFromMenu());
    game.on('hud', (d) => this.updateHUD(d));
    game.on('banter', (d) => this.showBanter(d));
    game.on('banterHide', () => this.hideBanter());
    game.on('coins', () => {});
    game.on('powerup', ({ kind, duration }) => { this.toast(PU_NAME[kind].toUpperCase() + '!'); this._ensureBar(kind, duration); });
    game.on('powerupEnd', (k) => this._removeBar(k));
    game.on('dizzy', (secs) => this._setDizzy(true, secs));
    game.on('dizzyEnd', () => this._setDizzy(false));
    game.on('runStart', () => this._setDizzy(false));
    game.on('revived', () => this._setDizzy(false));
    game.on('dying', () => this._setDizzy(false));      // belt and braces: never let the haze reach a panel
    game.on('gameOver', () => this._setDizzy(false));
    game.on('menu', () => this._setDizzy(false));
    game.on('hoverboard', ({ time }) => this._ensureBar('hover', time));
    game.on('hoverboardEnd', () => this._removeBar('hover'));
    game.on('toast', (t) => this.toast(t));
    game.on('stumble', () => this.flash());
    game.on('mystery', (r) => this.toast(this._rewardText(r)));
    game.on('zone', (z) => this.zoneBanner(z));
    game.on('milestone', ({ lap, bonus }) => this.toast(`<b>YOU REACHED D-CHOWK!</b>Mobile internet still blocked. But you made it. +${bonus} coins`, 'mission'));
    game.on('bubbles', (n) => this._refreshHoverCount());
    game.on('letter', ({ letter }) => { this.toast(`LETTER ${letter}!`); this._renderLetters(); });
    game.on('missionComplete', (m) => this.toast(`<b>MISSION COMPLETE</b>${m.text}`, 'mission'));
    game.on('missionSetComplete', ({ multiplier }) => this.toast(`<b>MISSION SET DONE</b>Multiplier is now x${multiplier}!`, 'mission'));
    game.on('dying', () => { if (this.hud) { const st = h('<div class="arrest-stamp">ARRESTED</div>'); this.hud.appendChild(st); setTimeout(() => st.remove(), 2300); } });
    game.on('gameOver', (d) => this.showGameOver(d));
    game.on('paused', () => this.showPause());
    game.on('resumed', () => this.showHUD());
    game.on('revived', () => this.showHUD());
    game.on('menu', () => this.showMenu());
    game.on('runStart', () => { this._closeCallsStatAtStart = game.save.data.stats.closeCalls || 0; });
    game.on('runFinished', (r) => this._onRunFinished(r));
    document.addEventListener('visibilitychange', () => { if (document.hidden && game.state === 'running') game.pause(); });
    // Weather badge (WeatherCheck.js): fetch is async and may resolve while the menu is already
    // open, so re-render the menu topbar when a real reading lands — but only if the menu is still
    // the visible screen, so a resolve mid-run/shop doesn't yank the player back.
    game.weather.on(() => { if (this.root.querySelector('#menu') && !this.root.querySelector('.name-input')) this.showMenu(); });   // never rebuild the menu under an open modal (it wiped the first-run name editor)
  }

  /** Small topbar pill: icon + °C. Nothing rendered until a real weather reading has ever landed
   *  (live this session, or cached from a previous one) — never a fake/placeholder value. */
  _weatherBadgeHtml() {
    const w = this.game.weather.state;
    if (!w.bucket || typeof w.tempC !== 'number') return '';
    return `<span class="pill weather-pill" aria-label="Islamabad weather">${bucketIcon(w.bucket)} ${w.tempC}°C</span>`;
  }

  /** Lifetime stats Game doesn't track + badge awards. Runs on every 'runFinished'. */
  _onRunFinished(r) {
    const g = this.game, save = g.save, s = save.data;
    save.addStat('distance', Math.floor(g.distance));
    save.maxStat('bestStreak', (s.daily && s.daily.streak) || 0);
    // closeCalls: Game may or may not roll run.closeCalls into stats — only add if it hasn't moved.
    const cc = (r && r.closeCalls) || 0;
    if (cc > 0 && (s.stats.closeCalls || 0) <= (this._closeCallsStatAtStart || 0)) save.addStat('closeCalls', cc);
    s.achievementsDone = s.achievementsDone || [];
    let awarded = false;
    for (const a of ACHIEVEMENTS) {
      if (s.achievementsDone.includes(a.id)) continue;
      let v = 0;
      try { v = a.value(s) || 0; } catch (e) { continue; }
      if (v < a.target) continue;
      s.achievementsDone.push(a.id);
      if (a.reward.coins) s.coins += a.reward.coins;
      if (a.reward.keys) s.keys += a.reward.keys;
      awarded = true;
      this._queueToast(`<b>BADGE: ${a.name}</b>${rewardText(a.reward)}`, 'mission');
    }
    save.write();
    if (awarded && g.audio && g.audio.mission) g.audio.mission();
  }

  /** Toasts fired while no toast container exists (e.g. during runFinished) are replayed on the next screen. */
  _queueToast(text, cls) { (this._pendingToasts = this._pendingToasts || []).push([text, cls]); this._flushToasts(); }
  _flushToasts() {
    if (!this.toastEl || !this._pendingToasts || !this._pendingToasts.length) return;
    const q = this._pendingToasts; this._pendingToasts = [];
    q.forEach(([t, c], i) => setTimeout(() => this.toast(t, c), 350 + i * 900));
  }

  _rewardText(r) {
    const t = { coins: `+${r.amount} COINS`, keys: '+1 KEY', hoverboard: '+1 TURBO', token: '+1 CHARACTER TOKEN', headstart: '+1 HEADSTART', booster: '+1 SCORE BOOSTER' }[r.type];
    return r.unlock ? `${t} — ${r.unlock.toUpperCase()} UNLOCKED!` : `BIRYANI BOX: ${t}`;
  }

  // ------------------------------------------------------------------ menu
  showMenu() {
    this.clear();
    const s = this.game.save.data;
    this._dailyLogin(s);
    const char = this.game.characterDef();
    const missions = this.game.missionProgress();
    const missionsLeft = missions.filter((m) => !m.done).length;
    const daily = s.daily;
    const el = h(`<div id="menu" class="screen">
      <div class="topbar ui-block">
        <button class="pill name-pill" data-act="edit-name" aria-label="Edit your name">${ic('user', 18)}<span class="name-text">${escHtml(s.playerName || 'Guest')}</span><span class="edit-ico">${ic('pencil', 14)}</span></button>
        <span class="pill"><i class="ico coin">$</i>${fmt(s.coins)}</span>
        <span class="pill"><i class="ico key">${ic('key', 14)}</i>${s.keys}</span>
        <span class="spacer"></span>
        <button class="icon-btn" data-act="settings" aria-label="Settings">${ic('settings', 24)}</button>
      </div>
      ${this._updateStripHtml()}
      <div class="center" data-act="play">
        <div class="logo fade-in"><span class="l1">ISLAMABAD</span><span class="l2">RUNNER</span></div>
        <div class="high">Best: ${fmt(s.highScore)} pts · ${fmt(s.bestDistance)} m</div>
        ${this._weatherBadgeHtml()}
        <div class="spacer"></div>
        <div class="tap-to-play">TAP TO PLAY</div>
        <div class="char-name"><span class="char-label">Rider</span> ${char.name}</div>
        ${char.perkText ? `<div class="perk-line">${char.perkText}</div>` : ''}
      </div>
      <div class="toasts"></div>
      <div class="menu-bottom ui-block">
        <div class="prerun">
          <button class="toggle-item ${s.headstarts > 0 ? (this.prerun.headstart ? 'on' : '') : 'off'}" data-act="toggle-headstart">${ic('rocket', 16)} Headstart <b>×${s.headstarts}</b></button>
          <button class="toggle-item ${s.scoreBoosters > 0 ? (this.prerun.booster ? 'on' : '') : 'off'}" data-act="toggle-booster">${ic('star', 16)} Booster <b>×${s.scoreBoosters}</b></button>
          <span class="toggle-item">${ic('zap', 16)} Turbo <b>×${s.hoverboards}</b></span>
        </div>
        <div class="menu-nav">
          <button class="nav-btn" data-act="shop"><span class="em">${ic('bag', 26)}</span>Shop</button>
          <button class="nav-btn" data-act="missions"><span class="em">${ic('target', 26)}</span>Missions${missionsLeft ? `<span class="badge">${missionsLeft}</span>` : ''}</button>
          <button class="nav-btn" data-act="daily"><span class="em">${ic('type', 26)}</span>Word Hunt${!daily.done ? '<span class="badge dot"></span>' : ''}</button>
          <button class="nav-btn" data-act="chars"><span class="em">${ic('users', 26)}</span>Riders</button>
          <button class="nav-btn" data-act="records"><span class="em">${ic('trophy', 26)}</span>Top</button>
        </div>
      </div></div>`);
    el.addEventListener('click', (e) => {
      const a = e.target.closest('[data-act]');
      if (!a) return;
      this.game.audio.init(); this.game.audio.click();
      const act = a.dataset.act;
      if (act === 'play') this.startFromMenu();
      else if (act === 'shop') this.showShop('items');
      else if (act === 'chars') this.showShop('characters');
      else if (act === 'missions') this.showMissions();
      else if (act === 'daily') this.showDaily();
      else if (act === 'records') this.showRecords();
      else if (act === 'settings') this.showSettings();
      else if (act === 'edit-name') this.showNameEditor();
      else if (act === 'update-now') { this.setUpdateState('downloading'); this.updates?.startNow(); }
      else if (act === 'update-restart') this.updates?.completeInstall();
      else if (act === 'toggle-headstart') { if (s.headstarts > 0) { this.prerun.headstart = !this.prerun.headstart; this.showMenu(); } else this.showShop('items'); }
      else if (act === 'toggle-booster') { if (s.scoreBoosters > 0) { this.prerun.booster = !this.prerun.booster; this.showMenu(); } else this.showShop('items'); }
    });
    this.root.appendChild(el);
    this.toastEl = el.querySelector('.toasts');
    this._flushToasts();
    if (!this._nameModalOffered && s.totalRuns === 0 && (!s.tutorialDone || s.playerName === 'Guest')) {
      this._nameModalOffered = true;
      this.showNameEditor({ firstRun: true });
    }
  }

  // ------------------------------------------------------------------ player name
  showNameEditor({ firstRun = false } = {}) {
    const s = this.game.save.data;
    const current = s.playerName || 'Guest';
    const el = h(`<div class="overlay ui-block fade-in"><div class="panel" style="width:min(420px,100%)">
      <h2>Your Name</h2>
      <input class="name-input" type="text" value="${escHtml(current === 'Guest' ? '' : current)}" placeholder="Guest" autocomplete="off" spellcheck="false">
      <div class="name-meta"><span class="name-error"></span><span class="name-count">0/12</span></div>
      ${firstRun ? '<div class="small-note">You can change this later in the menu.</div>' : ''}
      <div class="row two-up">
        <button class="btn ghost" data-act="${firstRun ? 'skip' : 'cancel'}">${firstRun ? 'Skip' : 'Cancel'}</button>
        <button class="btn orange" data-act="save">Save</button>
      </div>
    </div></div>`);
    const input = el.querySelector('.name-input');
    const errorEl = el.querySelector('.name-error');
    const countEl = el.querySelector('.name-count');
    const saveBtn = el.querySelector('[data-act=save]');
    // NIT fix: don't show "Name can't be empty" on an untouched field the moment the modal opens.
    // `touched` flips true on the first keystroke or a Save attempt; only then does the error text
    // render. Save stays correctly disabled on the empty field the whole time either way.
    let touched = false;
    const updateValidity = () => {
      // hard cap at 12 code points as the user types, so it's never silently truncated on save
      const chars = Array.from(input.value);
      if (chars.length > 12) input.value = chars.slice(0, 12).join('');
      const { valid, error } = validateName(input.value);
      // BUG 11b (visual) fix: this used to count every raw code point typed, including characters
      // that will never actually be saved (e.g. "!!!" showed "3/12") — the cap is 12 allowed
      // characters (letters/numbers/spaces, same NAME_ALLOWED_CHAR set cleanName() uses), so
      // disallowed symbols shouldn't advance the counter toward it at all.
      const allowedLen = Array.from(input.value.trim()).filter((ch) => NAME_ALLOWED_CHAR.test(ch)).length;
      countEl.textContent = `${allowedLen}/12`;
      errorEl.textContent = touched ? error : '';
      saveBtn.disabled = !valid;
      saveBtn.classList.toggle('invalid', touched && !valid);
    };
    input.addEventListener('input', () => { touched = true; updateValidity(); });
    updateValidity();
    const commit = () => {
      touched = true;
      if (!validateName(input.value).valid) { updateValidity(); return; }
      s.playerName = cleanName(input.value) || 'Guest';
      this.game.save.write();
      this.game.audio.click();
      el.remove();
      this.showMenu();
    };
    el.addEventListener('click', (e) => {
      const a = e.target.closest('[data-act]'); if (!a) return;
      if (a.dataset.act === 'save') { commit(); return; }
      this.game.audio.click();
      el.remove();
      if (this.root.querySelector('#menu')) this.showMenu();   // pick up a weather reading that landed while the modal was open
    });
    el.addEventListener('keydown', (e) => { if (e.key === 'Enter') commit(); });
    this.root.appendChild(el);
    input.focus();
  }

  startFromMenu() {
    if (this.game.state !== 'menu') return;
    this.game.startRun({ headstart: this.prerun.headstart, booster: this.prerun.booster });
    this.prerun = { headstart: false, booster: false };
    this.showHUD();
    if (!this.game.save.data.tutorialDone) this.showTutorial();
  }

  // ------------------------------------------------------------------ HUD
  showHUD() {
    this.clear();
    const s = this.game.save.data;
    const word = this.game.dailyWord || '';
    this.hud = h(`<div id="hud">
      <div class="top">
        <div><div class="score">0</div><span class="mult">x${this.game.multiplier}</span><div class="dist"><span class="n">0</span> m</div><div class="zone"></div></div>
        <div class="right">
          <button class="icon-btn pause" aria-label="Pause">II</button>
          <div class="coins"><i class="ico coin"></i><span class="n">0</span></div>
        </div>
      </div>
      <div class="letters">${[...word].map((c, i) => `<span class="${i < this.game.dailyLettersCollected ? 'got' : ''}">${c}</span>`).join('')}</div>
      <div class="powerbars"></div>
      <button class="hover-btn"><span class="em">⚡</span><span class="n">×${s.hoverboards}</span><span class="charge">${'●'.repeat(this.game.bubbleCharge || 0)}${'○'.repeat(BUBBLES_PER_TURBO - (this.game.bubbleCharge || 0))}</span></button>
      <div class="toasts"></div>
      <div class="speed-fx"></div>
    </div>`);
    this.hud.querySelector('.pause').addEventListener('click', () => this.game.pause());
    this.hud.querySelector('.hover-btn').addEventListener('pointerdown', (e) => { e.stopPropagation(); this.game.useHoverboard(); this._refreshHoverCount(); });
    this.root.appendChild(this.hud);
    this.toastEl = this.hud.querySelector('.toasts');
    this.bars = {};
    this.barsEl = this.hud.querySelector('.powerbars');
    // re-add bars for active powerups (after revive / unpause)
    for (const k of Object.keys(this.game.powerups)) if (this.game.powerups[k] > 0) this._ensureBar(k, this.game.powerups[k]);
    if (this.game.hoverTimer > 0) this._ensureBar('hover', this.game.hoverTimer);
    this._lastScore = -1; this._lastCoins = -1; this._lastMult = -1;
    this._flushToasts();
  }

  _refreshHoverCount() {
    if (!this.hud) return;
    this.hud.querySelector('.hover-btn .n').textContent = '×' + this.game.save.data.hoverboards;
    const c = this.game.bubbleCharge || 0;
    this.hud.querySelector('.hover-btn .charge').textContent = '●'.repeat(c) + '○'.repeat(Math.max(0, BUBBLES_PER_TURBO - c));
  }

  /** Offline daily login gift: 100 coins the first time the menu is shown each local day. */
  _dailyLogin(s) {
    const d = new Date(); const today = `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`;
    if (s.lastLogin === today) return;
    s.lastLogin = today; s.coins += 100; this.game.save.write();
    (this._pendingToasts = this._pendingToasts || []).push(['<b>DAILY BONUS</b>+100 coins for showing up', 'mission']);
  }

  zoneBanner(z) {
    if (!this.hud) return;
    this.hud.querySelector('.zone').textContent = z.name;
    const b = h(`<div class="zone-banner">${z.name}</div>`);
    this.hud.appendChild(b);
    setTimeout(() => b.remove(), 2600);
  }
  _renderLetters() {
    if (!this.hud) return;
    const spans = this.hud.querySelectorAll('.letters span');
    spans.forEach((sp, i) => sp.classList.toggle('got', i < this.game.dailyLettersCollected));
  }

  _ensureBar(kind, duration) {
    if (!this.barsEl) return;
    if (!this.bars[kind]) {
      const el = h(`<div class="pbar ${kind}"><span class="ico">${PU_LABEL[kind]}</span><div class="bar"><i style="width:100%"></i></div></div>`);
      this.barsEl.appendChild(el);
      this.bars[kind] = { el, duration };
    } else this.bars[kind].duration = duration;
  }

  /** Teargas haze + a plain warning that steering is inverted, so the reversal reads as a rule, not a glitch. */
  _setDizzy(on, secs = 0) {
    let el = this.root.querySelector('.dizzy-fx');
    if (on) {
      if (!el) { el = h('<div class="dizzy-fx"><div class="dizzy-haze"></div><div class="dizzy-warn">😵‍💫 DIZZY — CONTROLS REVERSED</div></div>'); this.root.appendChild(el); }
      el.style.setProperty('--dizzy-secs', `${secs}s`);
      el.classList.remove('out');
      void el.offsetWidth;
    } else if (el) {
      el.classList.add('out');
      setTimeout(() => el && el.remove(), 400);
    }
  }

  _removeBar(kind) { if (this.bars && this.bars[kind]) { this.bars[kind].el.remove(); delete this.bars[kind]; } }

  updateHUD(d) {
    if (!this.hud) return;
    if (d.score !== this._lastScore) { this.hud.querySelector('.score').textContent = fmt(d.score); this._lastScore = d.score; }
    if (d.coins !== this._lastCoins) { this.hud.querySelector('.coins .n').textContent = fmt(d.coins); this._lastCoins = d.coins; }
    const fx = this.hud.querySelector('.speed-fx');
    const fast = !!d.fast || d.hover > 0 || (d.powerups.jetpack || 0) > 0;
    if (fast !== this._lastFast) { fx.classList.toggle('on', fast); this._lastFast = fast; }
    const dist = Math.floor(d.distance);
    if (dist !== this._lastDist) { this.hud.querySelector('.dist .n').textContent = fmt(dist); this._lastDist = dist; }
    if (d.multiplier !== this._lastMult) { const m = this.hud.querySelector('.mult'); m.textContent = 'x' + d.multiplier; m.classList.toggle('x2', d.powerups.multiplier > 0); this._lastMult = d.multiplier; }
    for (const k of Object.keys(this.bars)) {
      const b = this.bars[k];
      const remain = k === 'hover' ? d.hover : (d.powerups[k] || 0);
      b.el.querySelector('.bar i').style.width = Math.max(0, Math.min(100, remain / b.duration * 100)) + '%';
    }
  }

  /** Persistent, dismissible banner shown once a background update has finished downloading.
   *  Deliberately not a self-dismissing toast: this should stay put until the player acts, since
   *  it can appear mid-menu-browsing and easy to miss otherwise. */
  /** Caption bubble for the ranger/rider banter (Banter.js). One bubble at a time, replaced line by line. */
  showBanter({ who, text }) {
    this.hideBanter();
    const el = h(`<div class="banter ${who}" role="status"><i>${who === 'ranger' ? 'RANGER' : 'RIDER'}</i><span>${escHtml(text)}</span></div>`);
    (this.hud || this.root).appendChild(el);
    this._banterEl = el;
  }
  hideBanter() { if (this._banterEl) { this._banterEl.remove(); this._banterEl = null; } }

  toastUpdateReady() { this.setUpdateState('ready'); }

  /** Play Store update state for the home-screen strip: 'none' | 'available' | 'downloading' | 'ready'. */
  setUpdateState(state) {
    this.updateState = state;
    if (this.root.querySelector('#menu') && !this.root.querySelector('.name-input')) this.showMenu();
  }

  _updateStripHtml() {
    switch (this.updateState) {
      case 'available': return `<button class="update-strip" data-act="update-now"><span>${ic('up', 16)} New version available</span><b>Update</b></button>`;
      case 'downloading': return `<div class="update-strip busy"><span>${ic('down', 16)} Downloading update…</span></div>`;
      case 'ready': return `<button class="update-strip ready" data-act="update-restart"><span>${ic('check', 16)} Update ready</span><b>Restart</b></button>`;
      default: return '';
    }
  }

  toast(text, cls = '') {
    if (!this.toastEl) return;
    const t = h(`<div class="toast ${cls}">${text}</div>`);
    this.toastEl.appendChild(t);
    setTimeout(() => { t.style.transition = 'opacity .3s'; t.style.opacity = '0'; setTimeout(() => t.remove(), 300); }, cls === 'mission' ? 2600 : 1400);
  }

  flash() {
    if (!this.hud) return;
    const f = h('<div class="stumble-flash"></div>');
    this.hud.appendChild(f);
    setTimeout(() => f.remove(), 500);
  }

  showTutorial() {
    if (!this.hud) return;
    // Each caption stays until the player performs that action once (capped at TUTORIAL_CAP_MS), then advances.
    // Progress is persisted per-step (Save.tutorialStep) the moment a step is displayed, so a mid-tutorial
    // death/home doesn't lose it and doesn't falsely mark tutorialDone before step 5 has actually been shown.
    const game = this.game;
    const s = game.save.data;
    let i = Math.min(Math.max(0, s.tutorialStep || 0), TUTORIAL_STEPS.length);
    if (i >= TUTORIAL_STEPS.length) {
      // Resume point is already past the last step (e.g. save repaired) — just settle tutorialDone.
      if (!s.tutorialDone) { s.tutorialDone = true; game.save.write(); }
      return;
    }
    const el = h(`<div class="tutorial">${TUTORIAL_STEPS[i].text}</div>`);
    this.hud.appendChild(el);
    let timer = null, offInput = null;
    const finish = () => {
      clearTimeout(timer); if (offInput) offInput();
      if (el.isConnected) el.remove();
    };
    const show = () => {
      if (i >= TUTORIAL_STEPS.length) {
        if (!s.tutorialDone) { s.tutorialDone = true; game.save.write(); }
        return finish();
      }
      // Interrupted (death, home, next run rebuilding the HUD) — whatever step was last shown is
      // already persisted below, so just stop quietly. tutorialDone is NOT set here.
      if (!this.hud || !el.isConnected || game.state !== 'running') return finish();
      const st = TUTORIAL_STEPS[i];
      el.textContent = st.text;
      el.style.animation = 'none'; void el.offsetWidth; el.style.animation = '';
      s.tutorialStep = i + 1;   // this step has now been shown to the player — advance the resume point
      game.save.write();
      clearTimeout(timer);
      timer = setTimeout(next, Math.min(TUTORIAL_CAP_MS, st.ms || TUTORIAL_CAP_MS));
    };
    const next = () => { i++; show(); };
    const onAct = (t) => { if (!el.isConnected) return; const st = TUTORIAL_STEPS[i]; if (st && st.acts.includes(t)) next(); };
    if (game.input && typeof game.input.on === 'function') offInput = game.input.on(onAct);   // otherwise the time cap alone advances
    // Turbo also counts if triggered via the HUD button rather than a double tap (game.on has no off; onAct no-ops once detached).
    game.on('hoverboard', () => onAct('doubletap'));
    show();
  }

  // ------------------------------------------------------------------ pause
  showPause() {
    // BUG 14 (visual) fix: this panel had no explicit width, so it fell back to the bare
    // `.overlay .panel { width: min(420px, 100%) }` default while every other panel in the game
    // (Shop/Records/Missions/Daily/Settings/Name editor) opts into the wider `min(460px, 100%)` —
    // a real, visible 40px narrower than the rest of the panel system. Its button row also used the
    // generic centered `.row` (auto-width buttons, centered as a cluster — fine for the mismatched
    // Resume/Save-me/Home/Play-again stacks elsewhere, but reads as lopsided for a plain two-choice
    // row), where every other two-choice row in the game (Skip/Save, Home/Play again) uses
    // `.row.two-up` so both buttons split the row evenly.
    const el = h(`<div class="overlay ui-block fade-in"><div class="panel" style="width:min(460px,100%)">
      <h2>Paused</h2>
      <div class="stat-grid"><div class="stat"><div class="k">Score</div><div class="v">${fmt(this.game.run.score)}</div></div><div class="stat"><div class="k">Coins</div><div class="v">${fmt(this.game.run.coins)}</div></div></div>
      <div class="row two-up"><button class="btn orange" data-act="resume">Resume</button><button class="btn ghost" data-act="quit">Quit</button></div>
    </div></div>`);
    el.addEventListener('click', (e) => {
      const a = e.target.closest('[data-act]'); if (!a) return;
      if (a.dataset.act === 'resume') { el.remove(); this.game.resume(); }
      if (a.dataset.act === 'quit') { this.game.finishRun(); this.game.goToMenu(); }
    });
    this.root.appendChild(el);
  }

  // ------------------------------------------------------------------ game over
  _deathLine(cause) {
    const keyed = DEATH_LINES_BY_CAUSE[cause];
    let line;
    if (keyed && this._lastDeathLine !== keyed && Math.random() < 0.5) line = keyed;
    else {
      const pool = DEATH_LINES.filter((l) => l !== this._lastDeathLine);
      line = pool[(this.game.save.data.totalRuns + Math.floor(Math.random() * 3)) % pool.length];
    }
    this._lastDeathLine = line;
    return line;
  }

  /** Cheapest item the player can't yet afford, across items/characters/bikes/upgrades — the "next unlock" tease. */
  _nextUnlock(s, coins) {
    const candidates = [
      { name: 'Turbo', cost: HOVERBOARD_COST },
      { name: 'Headstart', cost: HEADSTART_COST },
      { name: 'Score Booster', cost: SCORE_BOOSTER_COST },
      { name: 'Biryani Box', cost: MYSTERY_BOX_COST },
    ];
    for (const c of CHARACTERS) if (c.cost > 0 && !s.unlockedCharacters.includes(c.id)) candidates.push({ name: c.name, cost: c.cost });
    for (const b of BIKES) if (b.cost > 0 && !s.unlockedBoards.includes(b.id)) candidates.push({ name: b.name, cost: b.cost });
    for (const k of ['jetpack', 'sneakers', 'magnet', 'multiplier']) {
      const lvl = s.upgrades[k] || 0;
      if (lvl < POWERUP_UPGRADE_COST.length) candidates.push({ name: PU_NAME[k], cost: POWERUP_UPGRADE_COST[lvl] });
    }
    const unaffordable = candidates.filter((c) => c.cost > coins).sort((a, b) => a.cost - b.cost);
    return unaffordable[0] || null;
  }

  /** Tear down the standoff stage if it is still on screen (it stays up behind the post-loss game-over). */
  _endStage() { const g = this.game; if (g.standoff) { g.standoff.dispose(); g.standoff = null; } }

  showGameOver(args) {
    const { run, canRevive, keysNeeded, cause, coinsNeeded, canReviveWithCoins } = args;
    const recordRun = Math.floor(run.score) > (this.game.save.data.highScore || 0);
    if (run.luckLost && this.game.standoff) { const st = this.game.standoff; st.setFocus(false); st.setDim(false); if (recordRun) { st.showBiker(true); st.setMood('record'); st.setLower(0.7); } else { st.setMood('neutral'); st.setPlain(true); st.setLower(0.95); st.setDim(false); st.setPose('sprint'); st.setStreaks(true); st.setOutline(true); } }
    this._goArgs = args;
    const g = this.game, s = g.save.data;
    const canLuck = !run.luckOffers && !run.luckLost;     // one "Try your luck?" per run
    const luckLost = !!run.luckLost;                       // lost the standoff: plain game over, no revive
    if (this.hud) this.hud.style.display = 'none';   // don't let pause/turbo/HUD bleed through the game-over overlay
    // Defensive: if a previous game-over overlay is still in the DOM (only reachable today by a
    // harness driving Game.emit('gameOver', …) more than once without a real death between calls —
    // real play can never re-enter this state, since _update(dt) only runs while state==='running'
    // and death moves state to 'dying'/'dead' before any second collision could fire) don't stack a
    // second panel on top of it silently.
    const stalePanel = this.root.querySelector('.overlay .panel.gameover');
    if (stalePanel) stalePanel.closest('.overlay').remove();
    const isBest = Math.floor(run.score) > s.highScore;
    const dist = Math.floor(g.distance);
    const mult = g.multiplier;                       // captured at death: base + booster + 2X, not baseMultiplier
    const newBestDist = !!run.newBestDistance || dist > (s.bestDistance || 0);   // Game only flags it when a previous best exists
    const closeCalls = run.closeCalls || 0;
    const causeText = { container: 'Straight into a shipping container!', jeep: 'Flattened by an army jeep!', pillar: 'Head first into an overpass pillar!', caught: 'The rangers grabbed you!',
      police_barricade: 'Tripped over a police barricade!', road_closed_gantry: 'Should have ducked under the sign!', teargas: 'Rode straight into the teargas!', barrier_mid: 'Tangled in police tape!' }[cause] || 'Caught!';
    const missions = g.missionProgress();
    const canCoinRevive = typeof g.reviveWithCoins === 'function' && !!canReviveWithCoins;
    const perkBonus = g.characterDef().perk === 'coins' ? Math.ceil(run.coins * 0.1) : 0;
    const bankAfter = s.coins + run.coins + perkBonus;   // what the bank becomes once this run is banked (Home/Play again)
    const nextUnlock = this._nextUnlock(s, bankAfter);
    const bankLine = `<div class="small-note bank-line">Bank ${fmt(bankAfter)}${nextUnlock ? ` · ${fmt(nextUnlock.cost - bankAfter)} to ${escHtml(nextUnlock.name)}` : ''}</div>`;
    const scoreShort = !isBest && s.highScore > 0 ? `<div class="small-note score-short">${fmt(s.highScore - Math.floor(run.score))} pts short of your best</div>` : '';
    const distLine = newBestDist
      ? '<div class="newbest dist">★ NEW BEST DISTANCE ★</div>'
      : (s.bestDistance > dist ? `<div class="small-note dist-short">${fmt(s.bestDistance - dist)} m short of your best distance</div>` : '');
    const finalBlock = `<div class="go-final">
      <div class="run-owner">👤 ${escHtml(s.playerName || 'Guest')}</div>
      <div class="small-note" style="margin:0 0 4px">${causeText}</div>
      <div class="small-note death-line">${this._deathLine(cause)}</div>
      <div class="go-sum">${isBest ? '★ ' : ''}${fmt(Math.floor(run.score))} pts · ${fmt(dist)} m</div>
      <details class="go-more all"><summary>Run stats, missions &amp; coins</summary>
      ${isBest ? '<div class="newbest">★ NEW HIGH SCORE ★</div>' : ''}
      <div class="stat-grid">
        <div class="stat"><div class="k">Score</div><div class="v" data-count="score">0</div></div>
        <div class="stat"><div class="k">Coins</div><div class="v" data-count="coins">0</div>${perkBonus ? `<div class="k perk-bonus">+${perkBonus} ${g.characterDef().name} bonus</div>` : ''}</div>
        <div class="stat"><div class="k">Distance</div><div class="v">${fmt(dist)} m</div></div>
        <div class="stat"><div class="k">Multiplier</div><div class="v">x${mult}</div></div>
      </div>
      ${distLine}
      ${scoreShort}
      ${bankLine}
      ${closeCalls > 0 ? `<div class="small-note close-calls">⚡ ${closeCalls} close call${closeCalls > 1 ? 's' : ''}</div>` : ''}
      <details class="go-more inner"><summary>Missions</summary><div class="go-missions">${missions.map((m) => `<div class="mission-card mini ${m.done ? 'done' : ''}"><div class="t"><span>${m.text}</span><span class="${m.done ? 'done' : ''}">${m.done ? '✔' : `${fmt(m.value)}/${fmt(m.target)}`}</span></div><div class="bar"><i style="width:${Math.min(100, m.value / m.target * 100)}%"></i></div></div>`).join('')}</div></details>
      ${luckLost ? '' : `<button class="btn purple saveme coins-revive compact" data-act="revive-coins" ${canCoinRevive ? '' : 'disabled'}>${canCoinRevive ? `Save me for ${fmt(coinsNeeded)} coins` : `Need ${fmt(Math.max(0, coinsNeeded - s.coins))} more coins <small>· have ${fmt(s.coins)} of ${fmt(coinsNeeded)}</small>`}</button>`}
      </details>
    </div>`;
    const actions = `
      <div class="row" style="flex-direction:column">
        ${luckLost ? '<div class="small-note luck-lost">Ranger sahab ne jeet liya. No saving this time.</div>' : `<button class="btn yellow saveme compact wide" data-act="revive" ${canRevive ? '' : 'disabled'}>SAVE ME ⚷${keysNeeded} <small>· you have ${s.keys}</small><span class="timer" style="width:100%"></span></button>`}
        <div class="row go-actions"><button class="btn orange" data-act="again">Play again</button><button class="btn ghost small" data-act="home">Home</button></div>
      </div>
    `;
    const bestScore = Math.max(s.highScore || 0, Math.floor(run.score));
    const HOME_ICON = '<svg viewBox="0 0 24 24" width="30" height="30" aria-hidden="true"><path d="M12 3 2 12h3v8h5v-5h4v5h5v-8h3z" fill="#fff" stroke="#0d0f1c" stroke-width="1.6" stroke-linejoin="round"/></svg>';
    const bustedHtml = `<div class="overlay ui-block fade-in"><div class="panel gameover busted full ${isBest ? 'record' : 'jail'}">
      
      <div class="bz-card">
        <div class="bz-label ${isBest ? 'record' : ''}">${isBest ? '★ NAYA RECORD ★' : 'SCORE'}</div>
        <div class="bz-score"><div class="bz-col"><b data-count="score">0</b></div><div class="bz-col best"><small>BEST</small><b>${fmt(bestScore)}</b><span class="bz-dist">${isBest ? '' : '· '}${fmt(dist)} m</span></div></div>
        <div class="bz-coins">${run.coins > 0 ? `+<b data-count="coins">0</b>${perkBonus ? ` (+${perkBonus})` : ''} coins` : ''}</div>
      </div>
      <div class="bz-actions">
        <div class="bz-row"><button class="bz-home" data-act="home" aria-label="Home">${HOME_ICON}</button><button class="btn orange bz-play" data-act="again">PLAY AGAIN</button></div>
      </div>
    </div></div>`;
    const el = luckLost ? h(bustedHtml) : h(`<div class="overlay ui-block fade-in"><div class="panel gameover ${canLuck ? 'arrested' : 'final'} ${luckLost ? 'busted' : ''}">
      ${luckLost ? '<div class="busted-head"><i class="lights"></i><div class="stamp"><b class="nast">پکڑا گیا!</b><small>Pakra gaya</small></div></div>' : '<div class="caught-title eyebrow">ARRESTED!</div>'}
      ${canLuck ? `<button class="luck-hero" data-act="luck"><span class="luck-face"><svg class="luck-ring" viewBox="0 0 100 100"><circle class="bg" cx="50" cy="50" r="46"/><circle class="fg" cx="50" cy="50" r="46"/></svg>${rangerFaceSVG()}<em class="luck-sec">6</em></span><b>TRY YOUR LUCK?</b><i>Beat Ranger sahab — win and ride free</i><span class="luck-shine"></span></button>` : ''}
      ${canLuck ? actions : finalBlock}
      ${canLuck ? finalBlock : actions}
    </div></div>`);
    countUp(el.querySelector('[data-count=score]'), Math.floor(run.score));
    { const ce = el.querySelector('[data-count=coins]'); if (ce) countUp(ce, run.coins); }
    const timer = el.querySelector('.timer');
    const ring = el.querySelector('.luck-ring .fg');
    if (ring) { ring.style.strokeDasharray = '289'; ring.style.strokeDashoffset = '0'; }
    let t = 6.0;
    const iv = timer ? setInterval(() => {
      if (g.offerFreeze) return;   // QA-only: freeze the countdown so a screenshot can catch it mid-drain
      t -= 0.1; if (ring) { ring.style.strokeDashoffset = String(289 * (1 - Math.max(0, t) / 6)); ring.classList.toggle('late', t < 2.2); const sec = el.querySelector('.luck-sec'); if (sec) sec.textContent = String(Math.max(0, Math.ceil(t))); } timer.style.width = Math.max(0, t / 6 * 100) + '%';
      if (t <= 0) {
        clearInterval(iv);
        const b = el.querySelector('[data-act=revive]'); b.disabled = true; b.textContent = 'Too late…';
        const c = el.querySelector('[data-act=revive-coins]'); if (c) c.remove();
        const lk = el.querySelector('[data-act=luck]'); if (lk) lk.remove();
        el.querySelector('.panel').classList.add('expired');   // offer gone: the full game-over detail steps in
      }
    }, 100) : 0;
    el.addEventListener('click', (e) => {
      const a = e.target.closest('[data-act]'); if (!a || a.disabled) return;
      g.audio.click();
      const act = a.dataset.act;
      if (act === 'luck') { clearInterval(iv); if (g.beginLuck()) { el.remove(); this.showStandoff(); } }
      if (act === 'revive') { clearInterval(iv); if (g.revive()) el.remove(); }
      if (act === 'revive-coins') { clearInterval(iv); if (typeof g.reviveWithCoins === 'function' && g.reviveWithCoins()) el.remove(); }
      if (act === 'home') { clearInterval(iv); this._endStage(); g.goToMenu(); }
      // BUG B fix: this used to skip showTutorial() (unlike startFromMenu), so a death mid-tutorial
      // followed by "Play again" silently dropped the rest of the tutorial — tutorialStep froze and
      // no caption ever appeared again until the player went Home and back in through the menu.
      if (act === 'again') { clearInterval(iv); this._endStage(); g.finishRun(); g.startRun(); this.showHUD(); if (!g.save.data.tutorialDone) this.showTutorial(); }
    });
    this.root.appendChild(el);
  }

  // ------------------------------------------------------------------ "Try your luck?" ranger standoff
  showStandoff() {
    const g = this.game;
    const NAMES = ['rock', 'paper', 'scissors'];
    const NAST = { 'EK': 'ایک', 'DO': 'دو', 'TEEN': 'تین' };
    const BEAT = 450;
    g.standoff = new Standoff(g);
    g.standoff.setPose('idle');
    const hand = (kind, style) => `<span class="hflip">${handSVG(kind, style)}</span>`;
    const el = h(`<div class="rps ui-block" data-phase="pick">
      <div class="rps-flash"></div>
      <div class="rps-ribbon">TRY YOUR LUCK?</div>
      <div class="rps-sub">Ranger sahab se muqabla!</div>
      <div class="rps-plate">RANGER SAHAB</div>
      <div class="rps-stage">
        <div class="rps-side me"><div class="rps-tag you">TUM · YOU</div><div class="rps-hand me">${hand('rock', ME_STYLE)}</div></div>
        <div class="rps-vs">VS</div>
        <div class="rps-side"><div class="rps-tag cop">RANGER SAHAB</div><div class="rps-hand cop">${hand('rock', RANGER_STYLE)}</div></div>
      </div>
      <div class="rps-msg">Chuno! <small>Pick your hand</small></div>
      <div class="rps-picks">
        <button class="rps-pick" data-pick="rock"><i>${handSVG('rock', ME_STYLE)}</i><b>Pathar</b><small>Rock</small></button>
        <button class="rps-pick" data-pick="paper"><i>${handSVG('paper', ME_STYLE)}</i><b>Kaghaz</b><small>Paper</small></button>
        <button class="rps-pick" data-pick="scissors"><i>${handSVG('scissors', ME_STYLE)}</i><b>Qainchi</b><small>Scissors</small></button>
      </div>
      <div class="rps-prize"><small>FREE RIDE · SAVED</small><b>+Rs <span class="n">0</span></b></div>
      <div class="rps-countwrap"></div>
      <canvas class="rps-fx"></canvas><canvas class="rps-fx-front"></canvas>
      <div class="rps-bars">${'<i></i>'.repeat(9)}<span class="rps-bust"><b class="nast">پکڑا گیا!</b><small>Pakra gaya</small></span></div>
    </div>`);
    const msg = el.querySelector('.rps-msg'), me = el.querySelector('.rps-hand.me'), cop = el.querySelector('.rps-hand.cop');
    const countWrap = el.querySelector('.rps-countwrap'), fx = el.querySelector('.rps-fx');
    const later = (fn, ms) => setTimeout(() => { if (el.isConnected) fn(); }, ms);
    const setHands = (a, b) => {
      me.innerHTML = hand(a, ME_STYLE); cop.innerHTML = hand(b, RANGER_STYLE);
    };
    const finish = () => { el.remove(); if (g.standoff) { g.standoff.dispose(); g.standoff = null; } };
    const reset = () => {
      delete el.dataset.result; el.dataset.phase = 'pick';
      setHands('rock', 'rock'); me.className = 'rps-hand me'; cop.className = 'rps-hand cop';
      msg.innerHTML = 'Chuno! <small>Pick your hand</small>';
      g.standoff.setPose('idle'); g.standoff.setExpression('neutral'); g.standoff.setFocus(false); g.standoff.setLower(false); g.standoff.setDim(0); g.standoff.setSide(false); g.standoff.setMood('neutral');
    };
    // WIN payoff: a stream of coins flies into the "+Rs N" prize counter, passing down the screen edges (never over his face or the hands)
    const celebrate = () => {
      const W = fx.width = el.clientWidth, H = fx.height = el.clientHeight, ctx = fx.getContext('2d');
      const prize = el.querySelector('.rps-prize'), nEl = prize.querySelector('.n');
      const er = el.getBoundingClientRect(), pr = prize.getBoundingClientRect();
      const T = { x: pr.left - er.left + pr.width / 2, y: pr.top - er.top + pr.height / 2 };
      const total = g.reviveCost().coinsNeeded;               // what a coin revive would have cost: the real value of the free ride
      const N = 0;
      // coins are launched FROM the chip and fly out to the screen sides and down the edges. Real exclusion rects (projected head + the two hands) hide any coin that would cross them.
      const headR = g.standoff.headRect(er.width, er.height);
      const handRs = Array.from(el.querySelectorAll('.rps-hand')).map((h) => { const r = h.getBoundingClientRect(); return { x0: r.left - er.left, x1: r.right - er.left, y0: r.top - er.top, y1: r.bottom - er.top }; });
      const excl = [headR, ...handRs];
      const hit = (p, r) => excl.some((z) => p.x + r > z.x0 && p.x - r < z.x1 && p.y + r > z.y0 && p.y - r < z.y1);
      // a radial fan from behind the chip (and the winner's fist) that fills the upper-middle EVENLY: jittered grid of targets, always fully on screen, never inside the head/hand rects
      const fist = handRs[0] ? { x: (handRs[0].x0 + handRs[0].x1) / 2, y: (handRs[0].y0 + handRs[0].y1) / 2 } : T;
      // MIRROR-SYMMETRIC emission: an arc framing his head and shoulders, equal counts left and right of the head's centre line.
      const cxHead = (headR.x0 + headR.x1) / 2, headRad = (headR.x1 - headR.x0) / 2, cyHead = (headR.y0 + headR.y1) / 2;
      const yMin = T.y + 26, yMax = H * 0.56;
      const PER_SIDE = 48;
      const inside = (e, r) => e.x - r < 8 || e.x + r > W - 8 || e.y - r < yMin || e.y + r > yMax || hit(e, r + 3);
      const ps = [];
      for (let i = 0; i < PER_SIDE; i++) {
        for (let tries = 0; tries < 60; tries++) {
          const ang = -0.7 + (Math.PI * 0.72) * (i + Math.random()) / PER_SIDE;        // from just below the horizontal (shoulders) up and over the top, right side
          const rad = headRad * (1.25 + Math.random() * 0.75), r = 15 + Math.random() * 7;
          const ex = rad * Math.cos(ang), ey = rad * 0.9 * Math.sin(ang);
          const eR = { x: cxHead + ex, y: cyHead - ey }, eL = { x: cxHead - ex, y: cyHead - ey };
          if (inside(eR, r) || inside(eL, r)) continue;                                  // keep BOTH or neither, so the counts stay equal
          const t0 = Math.random() * 0.2, dur = 0.3 + Math.random() * 0.2, hold = 2.2 + Math.random() * 0.6, rot = Math.random() * 6, vr = 6 + Math.random() * 6;
          const from = Math.random() < 0.25 ? fist : T;
          ps.push({ p0: { x: T.x + (eR.x - cxHead) * 0.0 + (from === T ? 0 : from.x - T.x), y: from.y }, e: eR, t0, dur, hold, r, rot, vr, done: false, side: 1 });
          ps.push({ p0: { x: T.x, y: T.y }, e: eL, t0, dur, hold, r, rot: rot + 1.3, vr, done: false, side: -1 });
          break;
        }
      }
      const stars = [];
      for (let i = 0; i < 9; i++) { const ang = -0.1 + Math.random() * 1.9, rad = headRad * (1.4 + Math.random() * 2), x = rad * Math.cos(ang), y = rad * 0.9 * Math.sin(ang), s2 = 7 + Math.random() * 9, ph = Math.random() * 6; stars.push({ x: cxHead + x, y: cyHead - y, s: s2, ph }, { x: cxHead - x, y: cyHead - y, s: s2, ph }); }
      const drawStar = (st, tt) => { const k = 0.5 + 0.5 * Math.sin(tt * 9 + st.ph); const R = st.s * (0.5 + k); ctx.save(); ctx.translate(st.x, st.y); ctx.fillStyle = '#fffbe0'; ctx.strokeStyle = '#d99a00'; ctx.lineWidth = 2; ctx.beginPath(); for (let i = 0; i < 8; i++) { const rr = i % 2 ? R * 0.28 : R; const an = i * Math.PI / 4; ctx.lineTo(Math.cos(an) * rr, Math.sin(an) * rr); } ctx.closePath(); ctx.fill(); ctx.stroke(); ctx.restore(); };
      const quad = (p0, c, t2, u) => ({ x: (1 - u) * (1 - u) * p0.x + 2 * (1 - u) * u * c.x + u * u * t2.x, y: (1 - u) * (1 - u) * p0.y + 2 * (1 - u) * u * c.y + u * u * t2.y });
      const drawCoin = (q, pos) => {
        ctx.save(); ctx.translate(pos.x, pos.y); ctx.scale(Math.abs(Math.cos(q.rot)) * 0.9 + 0.1, 1);
        const g2 = ctx.createRadialGradient(-q.r * 0.3, -q.r * 0.35, q.r * 0.1, 0, 0, q.r);
        g2.addColorStop(0, '#fffbd0'); g2.addColorStop(0.5, '#ffcc33'); g2.addColorStop(1, '#c98a00');
        ctx.fillStyle = g2; ctx.strokeStyle = '#7a5200'; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(0, 0, q.r, 0, 6.3); ctx.fill(); ctx.stroke();
        ctx.fillStyle = '#8a5d00'; ctx.font = `900 ${q.r * 0.9}px sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('Rs', 0, 1);
        ctx.restore();
      };
      // the counter is front-loaded: 80% of the prize in the first 300 ms, the rest by one second, so the burst peaks on the FULL value
      const t0 = performance.now();
      let lastShown = -1;
      const step = (now) => {
        if (!el.isConnected) return;
        const real = (now - t0) / 1000, t = real * (g.coinSlow || 1);
        const frac = Math.min(1, 0.8 * Math.min(real / 0.3, 1) + 0.2 * Math.max(0, Math.min(1, (real - 0.3) / 0.7)));
        const val = Math.max(1, Math.round(total * frac));
        if (val !== lastShown) { lastShown = val; nEl.textContent = String(val); prize.classList.add('live'); }
        ctx.clearRect(0, 0, W, H);
        const stat = g.coinStats = { l: 0, r: 0 };
        let alive = 0;
        for (const q of ps) {
          if (q.done) continue;
          alive++;
          if (t < q.t0) continue;
          const life = (t - q.t0) / (q.dur + q.hold);
          q.rot += q.vr * 0.016;
          if (life >= 1) { q.done = true; continue; }
          const k = Math.min(1, (t - q.t0) / q.dur), ek = 1 - (1 - k) * (1 - k) * (1 - k);
          const pos = { x: q.p0.x + (q.e.x - q.p0.x) * ek, y: q.p0.y + (q.e.y - q.p0.y) * ek + Math.sin(t * 3 + q.rot) * 2 * ek };
          if (hit(pos, q.r)) continue;
          ctx.globalAlpha = life > 0.85 ? (1 - life) / 0.15 : 1;
          drawCoin(q, pos);
          ctx.globalAlpha = 1;
          if (pos.x < cxHead) stat.l++; else stat.r++;
        }
        if (t > 0.1) for (const st of stars) drawStar(st, t);
        if (alive > 0 && t < 8) requestAnimationFrame(step); else { nEl.textContent = String(total); prize.classList.add('live'); }
      };
      requestAnimationFrame(step);
    };
    el.addEventListener('click', (e) => {
      const b = e.target.closest('[data-pick]'); if (!b || el.dataset.phase !== 'pick') return;
      g.audio.click();
      const pick = b.dataset.pick;
      const round = g.rpsRound(pick);               // decided now, hidden until the reveal
      el.dataset.phase = 'count';
      setHands(pick, 'rock'); me.classList.add('swing'); cop.classList.add('swing');   // your chosen hand shakes with his fist
      msg.innerHTML = '';
      g.standoff.setPose('beat'); g.standoff.setDim(0.6); g.standoff.setSide(true); g.standoff.setFocus(0.12);   // ranger dims and steps aside: the numeral is the hero
      ['EK', 'DO', 'TEEN'].forEach((w, i) => later(() => {
        countWrap.innerHTML = `<div class="rps-count" data-n="${i + 1}"><b class="nast">${NAST[w]}</b><span>${w}${w === 'TEEN' ? '!' : '...'}</span></div>`;
        el.classList.remove('shake'); void el.offsetWidth; el.classList.add('shake');
        g.standoff.kick(0.5 + i * 0.25);
        g.audio.click();
      }, i * BEAT));
      later(() => {
        countWrap.innerHTML = '';
        el.dataset.phase = 'reveal'; el.dataset.result = round.result;
        me.classList.remove('swing'); cop.classList.remove('swing');
        setHands(pick, NAMES[round.cop]);
        if (round.result === 'win') { me.classList.add('winner'); cop.classList.add('loser'); } else if (round.result === 'lose') { cop.classList.add('winner'); me.classList.add('loser'); }
        me.classList.add('land'); cop.classList.add('land');
        g.standoff.kick(1); g.standoff.setFocus(true); g.standoff.setLower(false); g.standoff.setDim(0); g.standoff.setSide(false);   // every reveal uses the same close camera
        const say = { win: ['MAAN GAYA!', 'Ranger sahab gives in. You ride on!'], lose: ['CHALO THANE!', 'Ranger sahab wins. Off to the thana.'], draw: ['BARABAR!', 'Same hand. Phir se!'] }[round.result];
        msg.innerHTML = `<span class="rps-verdict">${say[0]}</span><small>${say[1]}</small>`;
        if (round.result === 'win') { g.standoff.setPose('sheepish'); g.standoff.setExpression('sheepish'); g.standoff.setMood('win'); g.audio.say('rpsWin'); later(celebrate, 250); }
        else if (round.result === 'lose') { g.standoff.setPose('smug'); g.standoff.setExpression('smug'); g.standoff.setMood('lose'); g.audio.say('rpsLose'); el.classList.add('jail'); }
        if (round.result === 'draw') { g.standoff.setMood('draw'); later(reset, 900 + (g.standoffHold || 0)); }
        else if (round.result === 'win') later(() => { if (g.luckWin()) finish(); }, 1700 + (g.standoffHold || 0));
        else later(() => { g.luckLose(); el.remove(); this.showGameOver(this._goArgs); }, 2300 + (g.standoffHold || 0));   // standoffHold: QA-only screenshot delay
      }, 3 * BEAT + 60 + (g.standoffRevealHold || 0));   // standoffRevealHold / standoffHold: QA-only delays so screenshots can catch a state
    });
    this.root.appendChild(el);
  }

  // ------------------------------------------------------------------ shop
  showShop(tab = 'items') {
    this.clear();
    const s = this.game.save.data;
    const el = h(`<div class="screen dim scroll ui-block">
      <div class="topbar"><span class="pill"><i class="ico coin">$</i>${fmt(s.coins)}</span><span class="pill"><i class="ico key">${ic('key', 14)}</i>${s.keys}</span><span class="spacer"></span><button class="icon-btn" data-act="back">✕</button></div>
      <div class="center" style="justify-content:flex-start;margin-top:12px"><div class="panel" style="width:min(460px,100%);position:relative">
        <h2>Shop</h2>
        <div class="tabs">${['items', 'characters', 'bikes', 'upgrades'].map((t) => `<button class="tab ${t === tab ? 'active' : ''}" data-tab="${t}">${SHOP_TAB_LABEL[t]}</button>`).join('')}</div>
        <div class="list"></div>
        <div class="scroll-hint" hidden>⌄ scroll for more</div>
      </div></div></div>`);
    const list = el.querySelector('.list');
    const scrollHint = el.querySelector('.scroll-hint');
    const updateScrollHint = () => {
      const overflowing = list.scrollHeight > list.clientHeight + 2;
      const atBottom = list.scrollTop + list.clientHeight >= list.scrollHeight - 4;
      scrollHint.hidden = !overflowing || atBottom;
    };
    list.addEventListener('scroll', updateScrollHint);
    const render = () => {
      list.innerHTML = '';
      if (tab === 'items') {
        const items = [
          { id: 'hoverboard', em: '⚡', name: 'Turbo', desc: `Double-tap for 30 s of Turbo. Saves you from one crash. Also earned from every ${BUBBLES_PER_TURBO} signal bubbles.`, cost: HOVERBOARD_COST, have: s.hoverboards, bg: '#c9f2ef' },
          { id: 'headstart', em: '🚀', name: 'Headstart', desc: 'Blast 300 m ahead at the start of a run.', cost: HEADSTART_COST, have: s.headstarts, bg: '#ffd9c7' },
          { id: 'booster', em: '⭐', name: 'Score Booster', desc: 'Adds +5 to +7 to your multiplier for one run.', cost: SCORE_BOOSTER_COST, have: s.scoreBoosters, bg: '#fff1b8' },
          { id: 'mystery', em: '🍛', name: 'Biryani Box', desc: 'Coins, keys, Turbos, tokens… open it now!', cost: MYSTERY_BOX_COST, have: s.mysteryBoxes, bg: '#ffe4c4' },
        ];
        for (const it of items) {
          const openBtn = it.id === 'mystery' && it.have > 0 ? `<button class="btn orange small" data-open="mystery">OPEN ×${it.have}</button>` : '';
          list.appendChild(h(`<div class="card"><div class="swatch" style="background:${it.bg}">${it.em}</div><div class="info"><div class="name">${it.name} <small style="color:#6b7280">×${it.have}</small></div><div class="desc">${it.desc}</div></div>
            <div class="card-btns"><button class="btn yellow small" data-buy="${it.id}" ${s.coins < it.cost ? 'disabled' : ''}>$ ${fmt(it.cost)}</button>${openBtn}</div></div>`));
        }
      } else if (tab === 'characters') {
        for (const c of CHARACTERS) {
          const owned = s.unlockedCharacters.includes(c.id);
          const sel = s.character === c.id;
          const locked = !owned && !sel && (c.tokens ? s.tokens < c.tokens : s.coins < c.cost);
          let btn;
          if (sel) btn = '<span class="btn small" style="background:var(--teal)">Selected</span>';
          else if (owned) btn = `<button class="btn small orange" data-select-char="${c.id}">Select</button>`;
          else if (c.tokens) btn = `<span class="btn small ghost">${locked ? '🔒 ' : ''}${s.tokens}/${c.tokens} tokens</span>`;
          else btn = `<button class="btn small yellow" data-buy-char="${c.id}" ${s.coins < c.cost ? 'disabled' : ''}>${locked ? '🔒 ' : ''}$ ${fmt(c.cost)}</button>`;
          const badge = cardBadge({ selected: sel, owned: owned && !sel, locked });
          list.appendChild(h(`<div class="card ${sel ? 'selected' : ''}"><div class="swatch rider-swatch" style="background:${c.palette.jacket}">${riderSVG(c)}</div><div class="info"><div class="name">${c.name} ${badge}</div><div class="desc">${c.desc}</div>${c.perkText ? `<div class="perk">✦ ${c.perkText}</div>` : ''}</div>${btn}</div>`));
        }
      } else if (tab === 'bikes') {
        for (const b of BIKES) {
          const owned = s.unlockedBoards.includes(b.id);
          const sel = s.board === b.id;
          const locked = !owned && !sel && s.coins < b.cost;
          let btn;
          if (sel) btn = '<span class="btn small" style="background:var(--teal)">Selected</span>';
          else if (owned) btn = `<button class="btn small orange" data-select-board="${b.id}">Select</button>`;
          else btn = `<button class="btn small yellow" data-buy-board="${b.id}" ${s.coins < b.cost ? 'disabled' : ''}>${locked ? '🔒 ' : ''}$ ${fmt(b.cost)}</button>`;
          const badge = cardBadge({ selected: sel, owned: owned && !sel, locked });
          list.appendChild(h(`<div class="card ${sel ? 'selected' : ''}"><div class="swatch bike-swatch" style="background:${b.swatch};border-radius:14px">${bikeSVG(b)}</div><div class="info"><div class="name">${b.name} ${badge}</div><div class="desc">${b.desc}</div>${b.perkText ? `<div class="perk">✦ ${b.perkText}</div>` : ''}</div>${btn}</div>`));
        }
      } else if (tab === 'upgrades') {
        for (const k of ['jetpack', 'sneakers', 'magnet', 'multiplier']) {
          const lvl = s.upgrades[k] || 0;
          const max = POWERUP_UPGRADE_COST.length;
          const cost = lvl < max ? POWERUP_UPGRADE_COST[lvl] : null;
          const locked = cost != null && s.coins < cost;
          // BUG 16a (visual) fix: the ✖️ (heavy multiplication x) emoji renders as a flat grey glyph
          // in a lot of browser/font combinations instead of a coloured emoji, so this card was the
          // only one in the shop with a lifeless icon. Reuses the same blue "2X" badge treatment the
          // in-run HUD powerbar already uses for this exact power-up (.pbar.multiplier), which is
          // unambiguous and guaranteed on-brand regardless of emoji font support.
          const upgradeIcon = k === 'multiplier' ? '<span class="mult-badge">2X</span>' : { jetpack: '🚀', sneakers: '🔩', magnet: '🧲' }[k];
          list.appendChild(h(`<div class="card"><div class="swatch" style="background:#e3f2ff">${upgradeIcon}</div><div class="info"><div class="name">${PU_NAME[k]}</div><div class="desc">Lasts ${10 + lvl * 5} s${cost ? ` → ${15 + lvl * 5} s` : ' (max)'}</div><div class="lvl">${Array.from({ length: max }, (_, i) => `<i class="${i < lvl ? 'on' : ''}"></i>`).join('')}</div></div>
            ${cost ? `<button class="btn small yellow" data-upgrade="${k}" ${s.coins < cost ? 'disabled' : ''}>${locked ? '🔒 ' : ''}$ ${fmt(cost)}</button>` : '<span class="btn small ghost">MAX</span>'}</div>`));
        }
      }
      updateScrollHint();
    };
    render();
    requestAnimationFrame(updateScrollHint);
    el.addEventListener('click', (e) => {
      const t = e.target.closest('[data-tab]'); if (t) { this.game.audio.click(); this.showShop(t.dataset.tab); return; }
      const a = e.target.closest('[data-act]'); if (a && a.dataset.act === 'back') { this.game.audio.click(); this.showMenu(); return; }
      const b = e.target.closest('button'); if (!b || b.disabled) return;
      const g = this.game;
      const spend = (n) => { s.coins -= n; g.save.addStat('spent', n); g.audio.buy(); };
      let reveal = null;   // shown AFTER showShop(tab) below — showShop clears the root, so appending first would wipe it
      if (b.dataset.buy) {
        const id = b.dataset.buy;
        if (id === 'hoverboard') { spend(HOVERBOARD_COST); s.hoverboards++; }
        if (id === 'headstart') { spend(HEADSTART_COST); s.headstarts++; }
        if (id === 'booster') { spend(SCORE_BOOSTER_COST); s.scoreBoosters++; }
        if (id === 'mystery') { spend(MYSTERY_BOX_COST); g.save.addStat('boxesBought'); reveal = g.openMysteryBox(); }
      }
      if (b.dataset.open === 'mystery' && s.mysteryBoxes > 0) { s.mysteryBoxes--; g.audio.buy(); reveal = g.openMysteryBox(); }
      if (b.dataset.buyChar) { const c = CHARACTERS.find((x) => x.id === b.dataset.buyChar); spend(c.cost); s.unlockedCharacters.push(c.id); s.character = c.id; }
      if (b.dataset.selectChar) { s.character = b.dataset.selectChar; g.audio.click(); }
      if (b.dataset.buyBoard) { const bd = BIKES.find((x) => x.id === b.dataset.buyBoard); spend(bd.cost); s.unlockedBoards.push(bd.id); s.board = bd.id; }
      if (b.dataset.selectBoard) { s.board = b.dataset.selectBoard; g.audio.click(); }
      if (b.dataset.upgrade) { const k = b.dataset.upgrade; spend(POWERUP_UPGRADE_COST[s.upgrades[k] || 0]); s.upgrades[k] = (s.upgrades[k] || 0) + 1; }
      g.save.write(); g._checkMissions();
      if (g.state === 'menu') g.player.setCharacter(g.characterDef(), g.bikeDef());
      this.showShop(tab);
      if (reveal) this.showMysteryReveal(reveal);
    });
    this.root.appendChild(el);
  }

  showMysteryReveal(r) {
    const em = { coins: '💰', keys: '⚷', hoverboard: '⚡', token: '🎟️', headstart: '🚀', booster: '⭐' }[r.type];
    const el = h(`<div class="overlay ui-block"><div class="panel" style="width:min(320px,100%)"><div class="mystery-reveal"><span class="em">${em}</span>${this._rewardText(r).replace('BIRYANI BOX: ', '')}</div><div class="row"><button class="btn orange" data-act="ok">Nice!</button></div></div></div>`);
    el.addEventListener('click', (e) => { if (e.target.closest('[data-act]')) el.remove(); });
    this.root.appendChild(el);
  }

  // ------------------------------------------------------------------ missions / daily / records / settings
  showMissions() {
    this.clear();
    const s = this.game.save.data;
    const prog = this.game.missionProgress();
    const setNo = Math.min(s.missionSet + 1, MISSION_SETS.length);
    const el = h(`<div class="screen dim scroll ui-block">
      <div class="topbar"><span class="pill">${ic('target', 18)} Set ${setNo}/${MISSION_SETS.length}</span><span class="pill">Multiplier x${Math.min(MAX_MULTIPLIER, 1 + s.missionSet)}</span><span class="spacer"></span><button class="icon-btn" data-act="back">✕</button></div>
      <div class="center" style="justify-content:flex-start;margin-top:12px"><div class="panel" style="width:min(460px,100%)">
        <h2>Missions</h2>
        <div class="list">${prog.map((m) => `<div class="mission-card"><div class="t"><span>${m.text}</span><span class="${m.done ? 'done' : ''}">${m.done ? '✔' : ''}</span></div><div class="bar"><i style="width:${Math.min(100, m.value / m.target * 100)}%"></i></div><div class="p">${fmt(m.value)} / ${fmt(m.target)}${m.scope === 'run' ? ' · in one run' : ''}</div></div>`).join('')}</div>
        <div class="small-note">Complete all three to raise your score multiplier (max x${MAX_MULTIPLIER}).</div>
      </div></div></div>`);
    el.addEventListener('click', (e) => { if (e.target.closest('[data-act=back]')) { this.game.audio.click(); this.showMenu(); } });
    this.root.appendChild(el);
  }

  showDaily() {
    this.clear();
    const s = this.game.save.data;
    const word = this.game.dailyWord;
    const got = this.game.dailyLettersCollected;
    const el = h(`<div class="screen dim scroll ui-block">
      <div class="topbar"><span class="pill">${ic('flame', 18)} Streak ${s.daily.streak || 0}</span><span class="spacer"></span><button class="icon-btn" data-act="back">✕</button></div>
      <div class="center" style="justify-content:flex-start;margin-top:12px"><div class="panel" style="width:min(460px,100%)">
        <h2>Daily Word Hunt</h2>
        <div class="small-note" style="margin:0">Collect the floating letters during your runs to spell today's word.</div>
        <div class="word">${[...word].map((c, i) => `<span class="${i < got ? 'got' : ''}">${i < got ? c : '?'}</span>`).join('')}</div>
        <div class="small-note">${s.daily.done ? '✔ Completed today! Come back tomorrow for a new word.' : `${got}/${word.length} letters found`}</div>
        <div style="margin-top:14px;font-weight:900;color:var(--blue)">Streak rewards</div>
        <div class="list" style="max-height:none">${DAILY_REWARDS.map((r, i) => `<div class="lb-row ${i === Math.min(s.daily.streak, DAILY_REWARDS.length - 1) && !s.daily.done ? 'selected' : ''}"><span>Day ${i + 1}</span><span>${typeof r === 'number' ? `$ ${fmt(r)}` : r.keys ? `⚷ ${r.keys} keys` : '🎁 Mystery Box'}</span></div>`).join('')}</div>
      </div></div></div>`);
    el.addEventListener('click', (e) => { if (e.target.closest('[data-act=back]')) { this.game.audio.click(); this.showMenu(); } });
    this.root.appendChild(el);
  }

  showRecords(tab = 'runs') {
    this.clear();
    const s = this.game.save.data;
    const done = s.achievementsDone || [];
    let body;
    if (tab === 'badges') {
      const cards = ACHIEVEMENTS.map((a) => {
        const earned = done.includes(a.id);
        let v = 0; try { v = a.value(s) || 0; } catch (e) { /* stat missing */ }
        const shown = Math.min(a.target, earned ? a.target : v);
        return `<div class="mission-card badge ${earned ? 'earned' : ''}"><div class="t"><span>${earned ? '🏅 ' : ''}${a.name}</span><span class="${earned ? 'done' : 'rw'}">${earned ? '✔' : rewardText(a.reward)}</span></div>
          <div class="d">${a.desc}</div><div class="bar"><i style="width:${Math.min(100, shown / a.target * 100)}%"></i></div><div class="p">${fmt(shown)} / ${fmt(a.target)}</div></div>`;
      }).join('');
      body = `<div class="small-note" style="margin:0 0 8px">${done.length}/${ACHIEVEMENTS.length} badges earned</div><div class="list">${cards}</div><div class="scroll-hint" hidden>⌄ scroll for more</div>`;
    } else {
      const MEDAL = ['🥇', '🥈', '🥉'];
      const rows = s.leaderboard.length ? s.leaderboard.map((r, i) => {
        const rider = CHARACTERS.find((c) => c.id === r.character);
        const riderName = rider ? rider.name : 'Rider';
        // an entry keeps its own stored `name` only when it differs from the CURRENT playerName —
        // otherwise a renamed player would see their old name repeated on every historic row.
        const oldNameTag = r.name && r.name !== (s.playerName || 'Guest') ? ` <span class="lb-oldname">(${escHtml(r.name)})</span>` : '';
        return `<div class="lb-row run-row"><div class="lb-top"><span class="rank">${MEDAL[i] || `${i + 1}.`}</span><span class="lb-score">${fmt(r.score)}</span></div><div class="lb-sub">${fmt(r.distance)} m · ${escHtml(riderName)} · ${r.date}${oldNameTag}</div></div>`;
      }).join('') : '<div class="small-note">No runs yet. Go run!</div>';
      body = `<div class="stat-grid"><div class="stat"><div class="k">Runs</div><div class="v">${s.totalRuns}</div></div><div class="stat"><div class="k">Best distance</div><div class="v">${fmt(s.bestDistance)} m</div></div><div class="stat"><div class="k">Total coins</div><div class="v">${fmt(s.stats.coins || 0)}</div></div><div class="stat"><div class="k">Jumps</div><div class="v">${fmt(s.stats.jumps || 0)}</div></div></div>
        <div class="list">${rows}</div><div class="scroll-hint" hidden>⌄ scroll for more</div>`;
    }
    const el = h(`<div class="screen dim scroll ui-block">
      <div class="topbar"><span class="pill">${ic('trophy', 18)} ${fmt(s.highScore)}</span><span class="pill">${ic('medal', 18)} ${done.length}/${ACHIEVEMENTS.length}</span><span class="spacer"></span><button class="icon-btn" data-act="back">✕</button></div>
      <div class="center" style="justify-content:flex-start;margin-top:12px"><div class="panel" style="width:min(460px,100%)">
        <h2>${tab === 'badges' ? 'Badges' : `${escHtml(s.playerName || 'Guest')}'s Top Runs`}</h2>
        <div class="tabs"><button class="tab ${tab === 'runs' ? 'active' : ''}" data-tab="runs">Top runs</button><button class="tab ${tab === 'badges' ? 'active' : ''}" data-tab="badges">Badges</button></div>
        ${body}
      </div></div></div>`);
    el.addEventListener('click', (e) => {
      const t = e.target.closest('[data-tab]'); if (t) { this.game.audio.click(); this.showRecords(t.dataset.tab); return; }
      if (e.target.closest('[data-act=back]')) { this.game.audio.click(); this.showMenu(); }
    });
    this.root.appendChild(el);
    // BUG 10 (visual) fix: `.list` here was already a real overflow:auto scroll container (same
    // shared rule Shop uses, `max-height:min(58vh,…)`), so the last badge/run card was correctly
    // clipped mid-row by design — Shop just never left that unindicated. Records had no scroll-hint
    // element at all, so there was nothing telling the player more content exists below the fold.
    // Reuses the exact affordance + show/hide logic showShop() already has.
    const list = el.querySelector('.list');
    const scrollHint = el.querySelector('.scroll-hint');
    if (list && scrollHint) {
      const updateScrollHint = () => {
        const overflowing = list.scrollHeight > list.clientHeight + 2;
        const atBottom = list.scrollTop + list.clientHeight >= list.scrollHeight - 4;
        scrollHint.hidden = !overflowing || atBottom;
      };
      list.addEventListener('scroll', updateScrollHint);
      updateScrollHint();
      requestAnimationFrame(updateScrollHint);
    }
  }

  showSettings() {
    this.clear();
    const st = this.game.save.data.settings;
    const el = h(`<div class="screen dim scroll ui-block">
      <div class="topbar"><span class="spacer"></span><button class="icon-btn" data-act="back">✕</button></div>
      <div class="center" style="justify-content:flex-start;margin-top:12px"><div class="panel" style="width:min(420px,100%)">
        <h2>Settings</h2>
        <div class="list" style="max-height:none">
          <div class="setting">Music<button class="switch ${st.music ? 'on' : ''}" data-set="music"></button></div>
          <div class="setting">Sound effects<button class="switch ${st.sfx ? 'on' : ''}" data-set="sfx"></button></div>
          <div class="setting">Voice<button class="switch ${st.voice !== false ? 'on' : ''}" data-set="voice"></button></div>
          <div class="setting">Vibration<button class="switch ${st.haptics ? 'on' : ''}" data-set="haptics"></button></div>
          <div class="setting">Quality<div class="seg">${['low', 'auto', 'high'].map((q) => `<button class="segb ${(st.quality || 'auto') === q ? 'on' : ''}" data-quality="${q}">${q}</button>`).join('')}</div></div>
          <div class="setting" style="justify-content:center"><button class="btn sec small" data-act="check-update">Check for updates</button></div>
          <div class="setting" style="justify-content:center"><button class="btn red small" data-act="reset">Reset progress</button></div>
        </div>
        <div class="small-note" id="update-status"></div>
        <div class="small-note">Islamabad Runner 3D · v1.0 · Made with love in Islamabad.<br>No ads, no tracking, no data leaves your phone.</div>
      </div></div></div>`);
    el.addEventListener('click', (e) => {
      const sw = e.target.closest('[data-set]');
      if (sw) { st[sw.dataset.set] = !st[sw.dataset.set]; this.game.save.write(); if (sw.dataset.set === 'music' && !st.music) this.game.audio.stopMusic(); this.showSettings(); return; }
      const q = e.target.closest('[data-quality]');
      if (q) {
        this.game.audio.click();
        this.game.setQuality(q.dataset.quality);   // public: applies now and persists the choice
        this.showSettings(); return;
      }
      const a = e.target.closest('[data-act]'); if (!a) return;
      if (a.dataset.act === 'back') { this.game.audio.click(); this.showMenu(); }
      if (a.dataset.act === 'reset') { if (confirm('Reset all progress? This cannot be undone.')) { this.game.save.reset(); location.reload(); } }
      if (a.dataset.act === 'check-update') {
        this.game.audio.click();
        const status = el.querySelector('#update-status');
        if (status) status.textContent = 'Checking…';
        this.updates?.checkManually().then((r) => {
          if (!status) return;
          status.textContent = { 'up-to-date': "You're on the latest version.",
            'downloading': 'Update downloading in the background — you\'ll be asked to restart when it\'s ready.',
            'updating': 'Update starting…',
            'available-but-blocked': 'An update is available but could not start automatically. Try the Play Store.',
            'unavailable': 'Update check is only available for the Play Store version of the app.' }[r.status] || '';
        });
      }
    });
    this.root.appendChild(el);
  }
}
