// Live Islamabad headlines for the in-game billboards — layered on top of the game, never required for
// it. Same contract as WeatherCheck.js: never delays boot, never throws, fire-and-forget fetch with a
// timeout, localStorage cache, `?news=demo` debug override, and built-in evergreen plates so the boards
// are NEVER empty (offline, blocked, or nothing usable).
//
// SOURCE (verified 2026-10-01): Google News RSS search "Islamabad", English (en-US — hl=en-PK returns an
// EMPTY feed) and Urdu, limited to the last 2 days with `when:2d`. Google sends no CORS header, so:
//   * Android WebView (Capacitor, origin https://localhost): @capacitor/core's CapacitorHttp (native
//     request, bypasses CORS);
//   * plain browser: a normal fetch() that CORS blocks -> silently falls back to evergreen plates.
// The TITLE is shown as-is (minus the " - Source" suffix Google appends), newest first, ~10 kept.
// A short whole-word blocklist of plainly grim words (EN / Urdu / Roman Urdu) is a quiet safety net,
// not a gate: it only drops titles; it never rewrites them.

import { Capacitor, CapacitorHttp } from '@capacitor/core';

const CACHE_KEY = 'islamabad-runner-news-v5';
const CACHE_MS = 30 * 60 * 1000;           // re-fetch at most every 30 min in one sitting
const FETCH_TIMEOUT_MS = 12000;   // slow PK mobile data can take >5 s; fetch is fire-and-forget so a long wait never blocks play
export const KEEP = 10;

const GNEWS_EN = 'https://news.google.com/rss/search?q=Islamabad+when:2d&hl=en-US&gl=US&ceid=US:en';
const GNEWS_UR = 'https://news.google.com/rss/search?q=%D8%A7%D8%B3%D9%84%D8%A7%D9%85+%D8%A2%D8%A8%D8%A7%D8%AF+when:2d&hl=ur&gl=PK&ceid=PK:ur';

/** Evergreen sign plates (Urdu over English, same meaning, true at any time, no factual claims).
 *  tone 'brown' = tourist place (Pakistani brown tourist signs), 'blue' = city. */
export const FALLBACK_PLATES = [
  { ur: 'مارگلہ کی سیر', en: 'Margalla outing', tone: 'brown' },
  { ur: 'جناح سپر کی چائے', en: 'Jinnah Super chai', tone: 'blue' },
  { ur: 'فیصل مسجد کا نظارہ', en: 'Faisal Mosque view', tone: 'brown' },
  { ur: 'میٹرو بس کا سفر', en: 'Metro Bus ride', tone: 'blue' },
  { ur: 'راول جھیل کی ٹھنڈی ہوا', en: 'Cool Rawal Lake breeze', tone: 'brown' },
  { ur: 'فاطمہ جناح پارک', en: 'Fatima Jinnah Park', tone: 'blue' },
  { ur: 'دامنِ کوہ سے شہر کا منظر', en: 'City view from Daman-e-Koh', tone: 'brown' },
  { ur: 'لوک ورثہ', en: 'Lok Virsa', tone: 'brown' },
  { ur: 'سید پور گاؤں', en: 'Saidpur Village', tone: 'brown' },
  { ur: 'پاکستان مونومنٹ', en: 'Pakistan Monument', tone: 'blue' },
  { ur: 'مارگلہ ٹریل ۳', en: 'Margalla Trail 3', tone: 'brown' },
  { ur: 'بلیو ایریا', en: 'Blue Area', tone: 'blue' },
];
const RTL_RE = /[؀-ۿ]/;
/** A live headline plate: shown as a news-ticker board (see NewsBoards). `text` is the title as-is. */
const newsPlate = (text) => ({ news: true, text, rtl: RTL_RE.test(text) });
export const DEMO_TITLES = [
  'DEMO: Margalla Trail 3 reopens for weekend hikers',
  'DEMO: Hockey League launches in Islamabad on October 14',
  'اسلام آباد میں مزید شجرکاری کا آغاز',
  'DEMO: CDA steps up plantation drive',
  'DEMO: Book fair opens at Lok Virsa this Sunday',
  'DEMO: New park opens in sector F-9',
];

// ---------------------------------------------------------------- quiet safety net (short on purpose)
// Whole-word matching only (never substrings): Urdu uses Unicode-aware boundaries so مری can never match
// inside امریکہ, and "die" never matches inside "diesel".
const EN_GRIM = ['kill', 'kills', 'killed', 'killing', 'dead', 'death', 'deaths', 'die', 'dies', 'died', 'blast', 'blasts', 'attack', 'attacks', 'attacked', 'terror', 'terrorist', 'terrorists', 'terrorism', 'rape', 'raped', 'murder', 'murdered', 'accident', 'accidents', 'injured', 'injuries', 'suicide'];
const UR_GRIM = ['قتل', 'ہلاک', 'ہلاکت', 'جاں بحق', 'لاش', 'نعش', 'دھماکہ', 'دھماکا', 'دھماکے', 'حملہ', 'حملے', 'دہشت', 'دہشتگرد', 'حادثہ', 'حادثے', 'زیادتی', 'خودکش', 'زخمی', 'قاتل'];
const ROMAN_GRIM = ['qatl', 'halak', 'dhamaka', 'hamla', 'hadsa', 'khudkush', 'zakhmi', 'lash', 'jaan bahaq', 'dehshat'];
const esc = (w) => w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const WORD = (list) => new RegExp(`(?<![\\p{L}\\p{M}\\p{N}])(?:${list.map(esc).join('|')})(?![\\p{L}\\p{M}\\p{N}])`, 'iu');
const GRIM_RE = WORD([...EN_GRIM, ...UR_GRIM, ...ROMAN_GRIM]);
/** true when a title contains none of the plainly grim words. */
export const isGrimFree = (title) => !GRIM_RE.test(String(title || '').normalize('NFKC').replace(/[ً-ٰٟ‌‍]/g, ''));

/** Strip the " - Source" suffix Google News appends (repeatedly: "Title - Dawn - UA.NEWS"). */
export function stripSource(raw) {
  let t = String(raw || '').replace(/\s+/g, ' ').trim();
  for (let i = 0; i < 3; i++) {
    const m = t.match(/^(.*\S)\s+[-–—|]\s+([^-–—|]{2,45})$/);
    if (!m) break;
    t = m[1];
  }
  t = t.replace(/\s*[-–—|]+\s*$/, '');                      // "Title - | Source" leaves a dangling dash
  return t.replace(/^["'“”‘’]+|["'“”‘’]+$/g, '').trim();
}

/** raw [{title,pubDate}] -> up to KEEP plates: newest first, suffix stripped, de-duplicated, grim titles dropped. */
export function processItems(items) {
  const rows = [];
  for (const it of items || []) {
    if (!it || typeof it.title !== 'string') continue;
    const title = stripSource(it.title);
    if (title.length < 6 || !isGrimFree(title)) continue;
    const ts = Date.parse(it.pubDate || '');
    rows.push({ title, ts: Number.isFinite(ts) ? ts : 0 });
  }
  rows.sort((a, b) => b.ts - a.ts);                          // newest first
  const seen = new Set(), out = [];
  for (const r of rows) {
    const k = r.title.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, '').slice(0, 36);
    if (!k || seen.has(k)) continue;
    seen.add(k); out.push(newsPlate(r.title));
    if (out.length >= KEEP) break;
  }
  return out;
}

function parseRssItems(xml) {
  const doc = new DOMParser().parseFromString(xml, 'text/xml');
  const out = [];
  doc.querySelectorAll('item').forEach((it) => {
    const t = it.querySelector('title'), d = it.querySelector('pubDate');
    if (t) out.push({ title: t.textContent, pubDate: d ? d.textContent : '' });
  });
  return out;
}

function withTimeout(promise, ms) {
  return new Promise((resolve, reject) => {
    const t = setTimeout(() => reject(new Error('timeout')), ms);
    promise.then((v) => { clearTimeout(t); resolve(v); }, (e) => { clearTimeout(t); reject(e); });
  });
}

const isNative = () => { try { return !!(Capacitor && Capacitor.isNativePlatform && Capacitor.isNativePlatform()); } catch (e) { return false; } };

async function getText(url, native) {
  if (native) {
    const res = await withTimeout(CapacitorHttp.get({ url, responseType: 'text', connectTimeout: FETCH_TIMEOUT_MS, readTimeout: FETCH_TIMEOUT_MS }), FETCH_TIMEOUT_MS + 500);
    if (!res || res.status !== 200 || typeof res.data !== 'string') throw new Error('bad native response');
    return res.data;
  }
  const ac = new AbortController();
  const timer = setTimeout(() => ac.abort(), FETCH_TIMEOUT_MS);
  try {
    const res = await fetch(url, { signal: ac.signal });
    if (!res || !res.ok) throw new Error('http ' + (res && res.status));
    return await res.text();
  } finally { clearTimeout(timer); }
}

export const plateText = (p) => (p && (p.news ? p.text : (p.en || p.ur))) || '';

export class NewsCheck {
  constructor() {
    this._listeners = [];
    // state.source: 'none' (evergreen only) | 'cache' | 'live' | 'debug'. `live` = headline plates.
    this.state = { live: [], raw: null, fetchedAt: null, source: 'none' };
    this._rot = 0;
    this._loadCache();
    if (!this._applyDebugOverride()) this._maybeFetch();
  }

  on(fn) { this._listeners.push(fn); }
  _emit() { for (const f of this._listeners) { try { f(this.state); } catch (e) { /* a listener's bug must never break news */ } } }

  /** Board-facing plates: ALWAYS non-empty. Headlines (rotated per session) interleaved 2:1 with evergreen plates. */
  lines() {
    const live = this.state.live;
    if (this.state.source === 'debug') return live.slice();
    const out = [];
    const n = live.length;
    for (let i = 0, e = 0; i < Math.max(n, FALLBACK_PLATES.length); i++) {
      if (i < n) out.push(live[(i + this._rot) % n]);
      if (i % 2 === 1 || i >= n) { if (e < FALLBACK_PLATES.length) out.push(FALLBACK_PLATES[e++]); }
    }
    return out;
  }

  /** Feed raw items through the normal pipeline (also used by QA to inject a fetched feed). */
  setItems(items, source = 'live') {
    const live = processItems(items);
    if (!live.length) return false;
    this._rot = Math.floor(Math.random() * live.length);
    this.state = { live, raw: items.map((x) => ({ title: x.title, pubDate: x.pubDate })).slice(0, 40), fetchedAt: Date.now(), source };
    return true;
  }

  _loadCache() {
    try {
      const raw = localStorage.getItem(CACHE_KEY);
      if (!raw) return;
      const d = JSON.parse(raw);
      if (!d || typeof d.fetchedAt !== 'number' || !Array.isArray(d.raw)) return;
      if (this.setItems(d.raw, 'cache')) this.state.fetchedAt = d.fetchedAt;      // blocklist re-applied on every load
    } catch (e) { /* corrupt/blocked storage */ }
  }

  _saveCache() {
    try { localStorage.setItem(CACHE_KEY, JSON.stringify({ raw: this.state.raw, fetchedAt: this.state.fetchedAt })); } catch (e) { /* ignore */ }
  }

  /** `?news=demo` forces fixed demo headlines for screenshots/QA, no network involved. */
  _applyDebugOverride() {
    try {
      if (new URLSearchParams(location.search).get('news') !== 'demo') return false;
      this.state = { live: DEMO_TITLES.map(newsPlate), raw: null, fetchedAt: Date.now(), source: 'debug' };
      return true;
    } catch (e) { return false; }
  }

  _maybeFetch() {
    if (this.state.fetchedAt && Date.now() - this.state.fetchedAt < CACHE_MS) return;
    this._fetch();
  }

  async _fetch() {
    try {
      const native = isNative();
      const urls = native ? [GNEWS_EN, GNEWS_UR] : [GNEWS_EN];     // browser: plain fetch, CORS usually blocks -> evergreen
      const results = await Promise.allSettled(urls.map((u) => getText(u, native)));
      const raw = [];
      for (const r of results) if (r.status === 'fulfilled') { try { raw.push(...parseRssItems(r.value)); } catch (e) { /* bad xml */ } }
      if (!this.setItems(raw, 'live')) return;
      this._saveCache();
      this._emit();
    } catch (e) { /* offline, aborted, malformed — silent */ }
  }
}
