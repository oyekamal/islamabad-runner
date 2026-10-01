// Tiny Islamabad news headlines for the in-game billboards — layered on top of the game, never
// required for it. Mirrors WeatherCheck.js's contract exactly:
//   * never delays boot, never throws (every failure path = keep what we had),
//   * fire-and-forget fetch with a timeout, localStorage cache, `?news=demo` debug override,
//   * built-in evergreen Islamabad lines so the boards are NEVER empty (offline / blocked / filtered).
//
// SOURCES (all verified live 2026-10-01, see docs/news-source.md):
//   * Android WebView (Capacitor, origin https://localhost): Google News RSS search "Islamabad"
//     (+ the Urdu edition) through @capacitor/core's CapacitorHttp. That is a NATIVE request, so CORS
//     doesn't apply. Google's RSS sends no Access-Control-Allow-Origin, so a plain fetch() can't read it.
//   * Plain browser (http://localhost, desktop QA / PWA): Dawn's RSS feeds (home + sport) — the only
//     major Pakistani feeds that answer with `access-control-allow-origin: *`. They're national, not
//     Islamabad-only, so Islamabad/Rawalpindi/city items are ranked first.
//   Free RSS->JSON proxies were tested and are dead/paywalled today (rss2json 500, allorigins 500,
//   corsproxy.io 403 keyless_legacy_url), so none is used.
//
// Everything is run through a family-friendly filter: this is a fun game, so deaths, attacks,
// crime, politics and protests never reach a billboard. Headlines are cut to ~48 chars.

import { Capacitor, CapacitorHttp } from '@capacitor/core';

const CACHE_KEY = 'islamabad-runner-news-v1';
const CACHE_MS = 30 * 60 * 1000;
const FETCH_TIMEOUT_MS = 5000;
export const MAX_LEN = 48;
const MIN_LIVE = 4;            // fewer family-friendly live lines than this -> top up with evergreen ones

const GNEWS_EN = 'https://news.google.com/rss/search?q=Islamabad&hl=en-PK&gl=PK&ceid=PK:en';
const GNEWS_UR = 'https://news.google.com/rss/search?q=%D8%A7%D8%B3%D9%84%D8%A7%D9%85+%D8%A2%D8%A8%D8%A7%D8%AF&hl=ur&gl=PK&ceid=PK:ur';
const WEB_FEEDS = ['https://www.dawn.com/feeds/home', 'https://www.dawn.com/feeds/sport'];

/** Evergreen lines: true on any day, so the boards are never empty and never wrong. */
export const FALLBACK_LINES = [
  'Margalla trail 3 packed this Sunday',
  'Jinnah Super chai rates steady',
  'Faisal Mosque lit up tonight',
  'Metro bus: next stop Faiz Ahmed Faiz',
  'Monal view point: fog clears by noon',
  'Fatima Jinnah Park: joggers only lane',
  'Saidpur Village: fresh parathas ready',
  'Rawal Lake breeze: 4 degrees cooler',
  'Daman-e-Koh sunset at 6:12 pm',
  'Blue Area: green signals all the way',
];
export const DEMO_LINES = [
  'DEMO: Margalla trail 3 packed today',
  'DEMO: Faisal Mosque lit up tonight',
  'DEMO: Jinnah Super chai rates steady',
  'DEMO: Metro bus runs every 4 minutes',
  'DEMO: Rawal Lake sunset at 6:12 pm',
  'DEMO: Pakistan Monument open till 9',
];

// ---------------------------------------------------------------- family-friendly filter
// Whole-word English matches (so "die" doesn't kill "diesel" and "war" doesn't kill "award").
const EN_BLOCK = [
  'kill', 'kills', 'killed', 'killing', 'killer', 'dead', 'death', 'deaths', 'die', 'dies', 'died', 'dying', 'fatal', 'fatalities', 'martyr', 'martyred', 'martyrs',
  'murder', 'murdered', 'homicide', 'suicide', 'rape', 'raped', 'abduct', 'abducted', 'kidnap', 'kidnapped', 'assault', 'assaulted', 'harass', 'harassment', 'molest', 'torture',
  'attack', 'attacks', 'attacked', 'blast', 'blasts', 'bomb', 'bombs', 'bombing', 'explosion', 'explosions', 'terror', 'terrorism', 'terrorist', 'terrorists', 'militant', 'militants', 'extremist',
  'shoot', 'shot', 'shooting', 'gunfire', 'firing', 'gunmen', 'gunman', 'hostage', 'hijack', 'missile', 'drone', 'airstrike', 'strikes', 'strike',
  'accident', 'accidents', 'crash', 'crashes', 'crashed', 'collapse', 'collapses', 'collapsed', 'fire', 'fires', 'blaze', 'flood', 'floods', 'drown', 'drowned', 'injured', 'injuries', 'wounded', 'victim', 'victims', 'casualties', 'tragedy', 'tragic',
  'crime', 'crimes', 'criminal', 'robbery', 'robbed', 'theft', 'thief', 'dacoit', 'fraud', 'scam', 'smuggling', 'narcotics', 'drugs', 'arrest', 'arrested', 'arrests', 'jail', 'jailed', 'prison', 'convicted', 'convict', 'bail', 'sentenced', 'sentence', 'custody', 'police', 'raid', 'raids', 'detained',
  'protest', 'protests', 'protesters', 'protesting', 'rally', 'sit-in', 'dharna', 'riot', 'riots', 'clash', 'clashes', 'unrest', 'lockdown', 'curfew', 'tear', 'teargas', 'baton',
  'war', 'army', 'military', 'troops', 'border', 'afghanistan', 'taliban', 'kashmir', 'india', 'indian', 'delhi', 'israel', 'gaza', 'iran', 'sanctions', 'nuclear', 'ttp', 'ibo', 'isi',
  'politics', 'political', 'politician', 'govt', 'government', 'minister', 'ministry', 'pti', 'pmln', 'ppp', 'imran', 'nawaz', 'sharif', 'zardari', 'bhutto', 'bilawal', 'maryam', 'election', 'elections', 'poll', 'polls', 'parliament', 'senate', 'assembly', 'npa', 'court', 'courts', 'judge', 'judges', 'verdict', 'petition', 'ban', 'banned', 'corruption', 'scandal', 'inflation', 'imf', 'debt', 'tax', 'taxes', 'ordinance', 'amendment', 'opposition', 'coalition',
  'sco', 'un', 'summit', 'talks', 'delegation', 'diplomatic', 'envoy', 'ambassador', 'trump', 'modi', 'biden',
  'disease', 'dengue', 'covid', 'virus', 'outbreak', 'cancer', 'poison', 'poisoning', 'overdose', 'epidemic', 'polio',
];
const EN_RE = new RegExp(`(^|[^a-z])(${EN_BLOCK.map((w) => w.replace(/[-]/g, '\\-')).join('|')})(?![a-z])`, 'i');
// Urdu script + Roman Urdu: substring match (Urdu has no \b semantics worth trusting).
const UR_BLOCK = [
  'قتل', 'ہلاک', 'ہلاکت', 'جاں بحق', 'جان بحق', 'لاش', 'شہید', 'دھماکہ', 'دھماکا', 'حملہ', 'حملے', 'دہشت', 'خودکش', 'حادثہ', 'حادثے', 'زیادتی', 'اغوا', 'فائرنگ', 'زخمی', 'آتشزدگی',
  'احتجاج', 'دھرنا', 'مظاہرہ', 'ہنگامہ', 'جھڑپ', 'گرفتار', 'گرفتاری', 'جیل', 'عدالت', 'سزا', 'مقدمہ', 'چوری', 'ڈکیتی', 'جرم', 'ملزم', 'پولیس',
  'سیاسی', 'سیاست', 'حکومت', 'وزیر', 'وزیراعظم', 'پی ٹی آئی', 'عمران', 'نواز', 'انتخاب', 'الیکشن', 'اسمبلی', 'سینیٹ', 'بھارت', 'انڈیا', 'افغانستان', 'جنگ', 'فوج', 'کشمیر', 'مہنگائی', 'ٹیکس',
];
const ROMAN_BLOCK = [
  'qatl', 'qatal', 'halak', 'jaan bahaq', 'jaanbahaq', 'lash', 'shaheed', 'dhamaka', 'hamla', 'hamle', 'dehshat', 'khudkush', 'hadsa', 'hadsay', 'zyadti', 'aghwa', 'firing', 'zakhmi', 'aag lag',
  'ahtijaj', 'ehtijaj', 'dharna', 'muzahira', 'hungama', 'jharp', 'giraftar', 'jail', 'adalat', 'saza', 'muqadma', 'chori', 'dakaiti', 'jurm', 'mulzim', 'police',
  'siyasi', 'siyasat', 'hukumat', 'wazir', 'wazeer', 'imran', 'nawaz', 'election', 'bharat', 'afghanistan', 'jang', 'fauj', 'kashmir', 'mehngai', 'tax',
];

/** true when a headline is safe for a kids' game (no death/crime/politics/protest/terror keywords). */
export function isFamilyFriendly(title) {
  const t = String(title || '');
  if (!t.trim()) return false;
  if (EN_RE.test(t)) return false;
  const low = t.toLowerCase();
  for (const w of UR_BLOCK) if (t.includes(w)) return false;
  for (const w of ROMAN_BLOCK) if (low.includes(w)) return false;
  return true;
}

const LIKE_RE = /(islamabad|rawalpindi|margalla|faisal mosque|cda|metro|weather|rain|sunny|fog|temperature|traffic|festival|expo|event|concert|fair|exhibition|cricket|hockey|football|squash|volleyball|match|win|wins|medal|final|food|chai|cafe|restaurant|park|lake|trail|tourism|museum|book|art|music|marathon|cycling|tree|plantation|clean|green|opens?|launch|school|student|exam|result|wins?)/i;

/** Strip the " - Dawn" / " | Geo News" style source suffix Google News appends. */
export function stripSource(title) {
  let t = String(title || '').replace(/\s+/g, ' ').trim();
  t = t.replace(/\s+[-–—|]\s+[^-–—|]{2,40}$/, '');   // only the LAST segment, and only when it's short
  return t.replace(/^["'“”‘’]+|["'“”‘’]+$/g, '').trim();
}

/** Cut cleanly to <= MAX_LEN at a word boundary, with an ellipsis. */
export function truncate(title, max = MAX_LEN) {
  const t = String(title || '').trim();
  if (t.length <= max) return t;
  let cut = t.slice(0, max - 1);
  const sp = cut.lastIndexOf(' ');
  if (sp > max * 0.55) cut = cut.slice(0, sp);
  return cut.replace(/[\s,:;.\-–—]+$/, '') + '…';
}

/** raw titles -> short, family-friendly, de-duplicated, "nice" ones first. Pure + testable. */
export function filterHeadlines(rawTitles) {
  const seen = new Set();
  const good = [];
  for (const raw of rawTitles || []) {
    const clean = stripSource(raw);
    if (clean.length < 8 || !isFamilyFriendly(clean)) continue;
    const key = clean.toLowerCase().slice(0, 30);
    if (seen.has(key)) continue;
    seen.add(key);
    good.push({ text: truncate(clean), liked: LIKE_RE.test(clean) ? 1 : 0 });
  }
  good.sort((a, b) => b.liked - a.liked);   // stable: feed order otherwise
  return good.map((g) => g.text);
}

function parseRssTitles(xml) {
  const doc = new DOMParser().parseFromString(xml, 'text/xml');
  const out = [];
  doc.querySelectorAll('item > title').forEach((n) => out.push(n.textContent));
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

export class NewsCheck {
  constructor() {
    this._listeners = [];
    // state.source: 'none' (evergreen only) | 'cache' | 'live' | 'debug'. `live` = fetched, filtered lines only.
    this.state = { live: [], fetchedAt: null, source: 'none' };
    this._loadCache();
    if (!this._applyDebugOverride()) this._maybeFetch();
  }

  on(fn) { this._listeners.push(fn); }
  _emit() { for (const f of this._listeners) { try { f(this.state); } catch (e) { /* a listener's bug must never break news */ } } }

  /** Board-facing lines: ALWAYS non-empty. Live/cached headlines first, topped up with evergreen ones. */
  lines() {
    if (this.state.source === 'debug') return this.state.live.slice();
    const live = this.state.live;
    if (live.length >= MIN_LIVE) return live.concat(FALLBACK_LINES.slice(0, 3));
    // spread the evergreen lines so a lone live headline isn't buried
    const out = live.slice();
    for (const l of FALLBACK_LINES) { if (out.length >= 8) break; out.push(l); }
    return out;
  }

  _loadCache() {
    try {
      const raw = localStorage.getItem(CACHE_KEY);
      if (!raw) return;
      const d = JSON.parse(raw);
      if (d && Array.isArray(d.live) && typeof d.fetchedAt === 'number') {
        // re-filter on load: the blocklist may have grown since the cache was written
        const live = d.live.filter((s) => typeof s === 'string' && isFamilyFriendly(s)).slice(0, 12);
        this.state = { live, fetchedAt: d.fetchedAt, source: 'cache' };
      }
    } catch (e) { /* corrupt/blocked storage */ }
  }

  _saveCache() {
    try { localStorage.setItem(CACHE_KEY, JSON.stringify({ live: this.state.live, fetchedAt: this.state.fetchedAt })); } catch (e) { /* ignore */ }
  }

  /** `?news=demo` forces fixed demo lines for screenshots/QA, no network involved. */
  _applyDebugOverride() {
    try {
      const n = new URLSearchParams(location.search).get('news');
      if (n !== 'demo') return false;
      this.state = { live: DEMO_LINES.slice(), fetchedAt: Date.now(), source: 'debug' };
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
      const urls = native ? [GNEWS_EN, GNEWS_UR] : WEB_FEEDS;
      const results = await Promise.allSettled(urls.map((u) => getText(u, native)));
      const raw = [];
      for (const r of results) if (r.status === 'fulfilled') { try { raw.push(...parseRssTitles(r.value)); } catch (e) { /* bad xml */ } }
      const live = filterHeadlines(raw).slice(0, 12);
      if (!live.length) return;
      this.state = { live, fetchedAt: Date.now(), source: 'live' };
      this._saveCache();
      this._emit();
    } catch (e) { /* offline, aborted, malformed — silent */ }
  }
}
