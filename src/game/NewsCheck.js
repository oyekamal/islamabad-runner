// Tiny Islamabad news headlines for the in-game billboards — layered on top of the game, never
// required for it. Mirrors WeatherCheck.js's contract exactly:
//   * never delays boot, never throws (every failure path = keep what we had),
//   * fire-and-forget fetch with a timeout, localStorage cache, `?news=demo` debug override,
//   * built-in evergreen bilingual Islamabad plates so the boards are NEVER empty.
//
// SOURCES (verified live 2026-10-01, see docs/news-source.md):
//   * Android WebView (Capacitor, origin https://localhost): Google News RSS search "Islamabad"
//     (+ the Urdu edition) through @capacitor/core's CapacitorHttp (native request, no CORS).
//   * Plain browser: Dawn's RSS (the only CORS-open Pakistani feeds). It is national news, so in
//     practice almost nothing passes the ALLOWLIST below and browsers show evergreen plates.
//
// SAFETY MODEL (round 2): raw news cannot be made safe by a blocklist, so this is an ALLOWLIST.
// A live headline is shown only if ALL of these hold, otherwise it is dropped (evergreen plates fill in):
//   1. it names an Islamabad place   (LOCAL_RE)
//   2. it is about a pleasant topic  (TOPIC_RE: weather, sport results, parks/festivals/openings, metro, food)
//   3. it hits NO blocklist term     (politics, security, crime, disasters, protests ... EN + Urdu + Roman Urdu)
//   4. it fits a billboard whole     (<= MAX_LEN chars). Headlines are NEVER truncated: too long = dropped.

import { Capacitor, CapacitorHttp } from '@capacitor/core';

const CACHE_KEY = 'islamabad-runner-news-v2';
const CACHE_MS = 30 * 60 * 1000;
const FETCH_TIMEOUT_MS = 5000;
export const MAX_LEN = 34;
export const MIN_LEN = 8;

const GNEWS_EN = 'https://news.google.com/rss/search?q=Islamabad&hl=en-PK&gl=PK&ceid=PK:en';
const GNEWS_UR = 'https://news.google.com/rss/search?q=%D8%A7%D8%B3%D9%84%D8%A7%D9%85+%D8%A2%D8%A8%D8%A7%D8%AF&hl=ur&gl=PK&ceid=PK:ur';
const WEB_FEEDS = ['https://www.dawn.com/feeds/home', 'https://www.dawn.com/feeds/sport'];

/** Evergreen plates, Islamabad-sign style: Urdu over English, 3-5 words. True on any day. */
export const FALLBACK_PLATES = [
  { ur: 'مارگلہ ٹریل ۳', en: 'Margalla Trail 3 packed' },
  { ur: 'جناح سپر چائے', en: 'Jinnah Super chai' },
  { ur: 'فیصل مسجد روشن', en: 'Faisal Mosque lit up' },
  { ur: 'میٹرو بس چالو', en: 'Metro Bus running' },
  { ur: 'فاطمہ جناح پارک', en: 'Fatima Jinnah Park' },
  { ur: 'دامنِ کوہ کی شام', en: 'Daman-e-Koh sunset' },
  { ur: 'راول جھیل کی ہوا', en: 'Rawal Lake breeze' },
  { ur: 'سید پور گاؤں', en: 'Saidpur Village' },
  { ur: 'مونال ویو پوائنٹ', en: 'Monal view point' },
  { ur: 'بلیو ایریا', en: 'Blue Area green signals' },
];
export const DEMO_PLATES = [
  { ur: 'مارگلہ ٹریل ۳', en: 'DEMO Margalla Trail 3' },
  { ur: 'فیصل مسجد روشن', en: 'DEMO Faisal Mosque lit' },
  { ur: 'جناح سپر چائے', en: 'DEMO Jinnah Super chai' },
  { ur: 'میٹرو بس چالو', en: 'DEMO Metro Bus running' },
  { ur: 'راول جھیل کی ہوا', en: 'DEMO Rawal Lake breeze' },
  { ur: 'پاکستان مانومنٹ', en: 'DEMO Pakistan Monument' },
];

// ---------------------------------------------------------------- allowlist: place + pleasant topic
const LOCAL_RE = /islamabad|rawalpindi|margalla|twin cities|\b[efghi]-\d{1,2}\b|\bsector\b|\bcda\b|faisal mosque|blue area|rawal lake|saidpur|daman-e-koh|monal|metro bus|jinnah super|اسلام آباد|راولپنڈی|مارگلہ|جڑواں شہر|سی ڈی اے|فیصل مسجد|بلیو ایریا|راول جھیل|میٹرو/i;
const TOPIC_RE = /(^|[^a-z])(weather|rain|rains|rainfall|mausam|sunny|fog|foggy|cool|breeze|temperature|snow|won|win|wins|beat|beats|match|league|hockey|cricket|squash|football|tournament|medal|trophy|champions?|arena|arenas|stadium|park|parks|trail|festival|mela|expo|exhibition|opened|opens|reopens|inaugurat\w*|plantation|garden|library|museum|concert|fair|food|cafe|chai|restaurant|bazaar|metro bus|route|electric bus|bus service)(?![a-z])|موسم|بارش|ہاکی|کرکٹ|میچ|جیت|میلہ|پارک|ٹریل|افتتاح|شجرکاری|میٹرو|بس|نمائش|کھانا|چائے|باغ/i;

// ---------------------------------------------------------------- blocklist: politics, security, crime, disasters
const EN_BLOCK = [
  'kill', 'kills', 'killed', 'killing', 'killer', 'dead', 'death', 'deaths', 'die', 'dies', 'died', 'dying', 'fatal', 'fatalities', 'martyr', 'martyred', 'martyrs',
  'murder', 'murdered', 'homicide', 'suicide', 'rape', 'raped', 'abduct', 'abducted', 'kidnap', 'kidnapped', 'assault', 'assaulted', 'harass', 'harassment', 'molest', 'torture',
  'attack', 'attacks', 'attacked', 'blast', 'blasts', 'bomb', 'bombs', 'bombing', 'explosion', 'explosions', 'terror', 'terrorism', 'terrorist', 'terrorists', 'terrorised', 'terrorized', 'militant', 'militants', 'extremist',
  'shoot', 'shot', 'shooting', 'gunfire', 'firing', 'gunmen', 'gunman', 'hostage', 'hijack', 'missile', 'drone', 'airstrike', 'airstrikes', 'strikes', 'strike',
  'accident', 'accidents', 'crash', 'crashes', 'crashed', 'collapse', 'collapses', 'collapsed', 'fire', 'fires', 'blaze', 'flood', 'floods', 'drown', 'drowned', 'injured', 'injuries', 'wounded', 'victim', 'victims', 'casualties', 'tragedy', 'tragic',
  'earthquake', 'earthquakes', 'quake', 'tremor', 'tremors', 'landslide', 'storm', 'cyclone', 'leopard', 'leopards', 'panther', 'snake',
  'crime', 'crimes', 'criminal', 'robbery', 'robbed', 'theft', 'thief', 'dacoit', 'fraud', 'scam', 'smuggling', 'narcotics', 'drugs', 'arrest', 'arrested', 'arrests', 'jail', 'jailed', 'prison', 'convicted', 'convict', 'bail', 'sentenced', 'sentence', 'custody', 'police', 'raid', 'raids', 'detained', 'missing', 'disappeared', 'whereabouts', 'taken',
  'protest', 'protests', 'protesters', 'protesting', 'rally', 'rallies', 'sit-in', 'dharna', 'riot', 'riots', 'clash', 'clashes', 'unrest', 'lockdown', 'locked', 'curfew', 'tear', 'teargas', 'baton', 'march', 'marches', 'marching', '144',
  'security', 'tight', 'tension', 'tensions', 'tense', 'threat', 'threats', 'alert', 'warning', 'warns', 'emergency', 'restriction', 'restrictions', 'restricted', 'closed', 'closure', 'closures', 'shutdown', 'shutting', 'suspend', 'suspended', 'suspends', 'disrupt', 'disrupts', 'disrupted', 'ban', 'banned', 'encroachment', 'encroachments', 'operation', 'operations', 'crackdown', 'containers', 'shortage', 'cancel', 'cancelled', 'panic', 'fear',
  'war', 'army', 'military', 'troops', 'border', 'afghanistan', 'afghan', 'kabul', 'taliban', 'kashmir', 'india', 'indian', 'delhi', 'israel', 'gaza', 'iran', 'iranian', 'us', 'sanctions', 'nuclear', 'ttp', 'ibo', 'isi',
  'politics', 'political', 'politician', 'politicians', 'govt', 'government', 'minister', 'ministers', 'ministry', 'pm', 'dpm', 'prime', 'president', 'governor', 'naqvi', 'shehbaz', 'dar', 'tarar', 'munir', 'sanaullah',
  'pti', 'pmln', 'pml', 'pml-n', 'ppp', 'ji', 'jui', 'jui-f', 'mwm', 'tlp', 'party', 'parties', 'workers', 'imran', 'nawaz', 'sharif', 'zardari', 'bhutto', 'bilawal', 'maryam', 'khan',
  'election', 'elections', 'poll', 'polls', 'parliament', 'senate', 'assembly', 'npa', 'court', 'courts', 'judge', 'judges', 'verdict', 'petition', 'ihc', 'atc', 'nab', 'pemra', 'fia', 'corruption', 'scandal', 'inflation', 'imf', 'debt', 'tax', 'taxes', 'ordinance', 'amendment', 'opposition', 'coalition', 'levy', 'petrol',
  'sco', 'un', 'summit', 'talks', 'delegation', 'diplomatic', 'envoy', 'ambassador', 'trump', 'modi', 'biden', 'journalist', 'journalists',
  'disease', 'dengue', 'covid', 'virus', 'outbreak', 'cancer', 'poison', 'poisoning', 'overdose', 'epidemic', 'polio', 'hospital', 'newborns',
];
const EN_RE = new RegExp(`(^|[^a-z0-9])(${EN_BLOCK.map((w) => w.replace(/-/g, '\\-')).join('|')})(?![a-z0-9])`, 'i');
const UR_BLOCK = [
  'قتل', 'ہلاک', 'ہلاکت', 'جاں بحق', 'جان بحق', 'لاش', 'شہید', 'دھماکہ', 'دھماکا', 'حملہ', 'حملے', 'دہشت', 'خودکش', 'حادثہ', 'حادثے', 'زیادتی', 'اغوا', 'فائرنگ', 'زخمی', 'آتشزدگی',
  'احتجاج', 'دھرنا', 'مظاہرہ', 'ہنگامہ', 'جھڑپ', 'گرفتار', 'گرفتاری', 'جیل', 'عدالت', 'سزا', 'مقدمہ', 'چوری', 'ڈکیتی', 'جرم', 'ملزم', 'پولیس',
  'ریلی', 'مارچ', 'پیمرا', 'پابندی', 'لاپتہ', 'لاپتا', 'زلزلہ', 'زلزلے', 'تیندوا', 'سیکیورٹی', 'سکیورٹی', 'کشیدگی', 'لاک ڈاؤن', 'نیب', 'دھوا بول', 'بندش', 'ایمرجنسی', 'خطرہ', 'سیلاب',
  'سیاسی', 'سیاست', 'حکومت', 'وزیر', 'وزیراعظم', 'پی ٹی آئی', 'پی ایم', 'عمران', 'نواز', 'شہباز', 'انتخاب', 'الیکشن', 'اسمبلی', 'سینیٹ', 'بھارت', 'انڈیا', 'افغانستان', 'کابل', 'ایران', 'جنگ', 'فوج', 'کشمیر', 'مہنگائی', 'ٹیکس', 'جماعت', 'صحافی',
];
const ROMAN_BLOCK = [
  'qatl', 'qatal', 'halak', 'jaan bahaq', 'jaanbahaq', 'lash', 'shaheed', 'dhamaka', 'hamla', 'hamle', 'dehshat', 'khudkush', 'hadsa', 'hadsay', 'zyadti', 'aghwa', 'firing', 'zakhmi', 'aag lag',
  'ahtijaj', 'ehtijaj', 'dharna', 'muzahira', 'hungama', 'jharp', 'giraftar', 'jail', 'adalat', 'saza', 'muqadma', 'chori', 'dakaiti', 'jurm', 'mulzim', 'police',
  'rally', 'march', 'security', 'pemra', 'lapata', 'zalzala', 'tension', 'kasheedagi', 'pabandi', 'leopard', 'tendua',
  'siyasi', 'siyasat', 'hukumat', 'wazir', 'wazeer', 'imran', 'nawaz', 'election', 'bharat', 'afghanistan', 'jang', 'fauj', 'kashmir', 'mehngai', 'tax',
];

const RTL_RE = /[؀-ۿ]/;
const BAD_SOURCE_RE = /youtube|facebook|tiktok|instagram|twitter|reddit/i;

/** true when a headline hits NO blocklist term (politics, security, crime, disasters, protests...). */
export function isFamilyFriendly(title) {
  const t = String(title || '');
  if (!t.trim()) return false;
  if (EN_RE.test(t)) return false;
  const low = t.toLowerCase();
  for (const w of UR_BLOCK) if (t.includes(w)) return false;
  for (const w of ROMAN_BLOCK) if (low.includes(w)) return false;
  return true;
}

/** Split Google News "Headline - Source" into parts (source = last short " - " segment). */
export function splitSource(raw) {
  let t = String(raw || '').replace(/\s+/g, ' ').trim();
  let source = '';
  const m = t.match(/^(.*\S)\s+[-–—]\s+([^-–—|]{2,40})$/);
  if (m) { t = m[1]; source = m[2].trim(); }
  t = t.split('|')[0].trim();                       // "A | B | channel" -> "A"
  t = t.replace(/^["'“”‘’]+|["'“”‘’]+$/g, '').trim();
  return { title: t, source };
}
export const stripSource = (raw) => splitSource(raw).title;

/** Allowlist verdict for ONE raw title: a {ur,en} plate, or null. Pure + testable. Never truncates. */
export function acceptHeadline(raw) {
  const { title, source } = splitSource(raw);
  if (BAD_SOURCE_RE.test(source)) return null;
  if (title.length < MIN_LEN || title.length > MAX_LEN) return null;          // too long = dropped, never cut
  if (/[#@\u{1F000}-\u{1FFFF}]/u.test(title)) return null;                    // hashtags/emoji = social-media junk
  if (!LOCAL_RE.test(title) || !TOPIC_RE.test(title)) return null;
  if (!isFamilyFriendly(title)) return null;
  return RTL_RE.test(title) ? { ur: title, en: '' } : { ur: '', en: title };
}

/** raw titles -> accepted plates, de-duplicated, feed order. */
export function filterHeadlines(rawTitles) {
  const seen = new Set(), out = [];
  for (const raw of rawTitles || []) {
    const a = acceptHeadline(raw);
    if (!a) continue;
    const k = (a.en || a.ur).toLowerCase();
    if (seen.has(k)) continue;
    seen.add(k); out.push(a);
  }
  return out;
}

/** display string of a plate (for logs/tests) */
export const plateText = (p) => (p && (p.en || p.ur)) || '';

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
    // state.source: 'none' (evergreen only) | 'cache' | 'live' | 'debug'. `live` = accepted plates only.
    this.state = { live: [], fetchedAt: null, source: 'none' };
    this._loadCache();
    if (!this._applyDebugOverride()) this._maybeFetch();
  }

  on(fn) { this._listeners.push(fn); }
  _emit() { for (const f of this._listeners) { try { f(this.state); } catch (e) { /* a listener's bug must never break news */ } } }

  /** Board-facing plates: ALWAYS non-empty. Accepted live items are interleaved with evergreen plates. */
  lines() {
    if (this.state.source === 'debug') return this.state.live.slice();
    const out = [];
    const live = this.state.live;
    for (let i = 0; out.length < 10; i++) {
      if (i < live.length) out.push(live[i]);
      if (i < FALLBACK_PLATES.length) out.push(FALLBACK_PLATES[i]);
      if (i >= live.length && i >= FALLBACK_PLATES.length) break;
    }
    return out;
  }

  _loadCache() {
    try {
      const raw = localStorage.getItem(CACHE_KEY);
      if (!raw) return;
      const d = JSON.parse(raw);
      if (d && Array.isArray(d.live) && typeof d.fetchedAt === 'number') {
        // re-run the allowlist on load: the rules may have tightened since the cache was written
        const live = d.live.filter((p) => p && typeof p === 'object' && acceptHeadline(plateText(p))).slice(0, 8);
        this.state = { live, fetchedAt: d.fetchedAt, source: 'cache' };
      }
    } catch (e) { /* corrupt/blocked storage */ }
  }

  _saveCache() {
    try { localStorage.setItem(CACHE_KEY, JSON.stringify({ live: this.state.live, fetchedAt: this.state.fetchedAt })); } catch (e) { /* ignore */ }
  }

  /** `?news=demo` forces fixed demo plates for screenshots/QA, no network involved. */
  _applyDebugOverride() {
    try {
      const n = new URLSearchParams(location.search).get('news');
      if (n !== 'demo') return false;
      this.state = { live: DEMO_PLATES.slice(), fetchedAt: Date.now(), source: 'debug' };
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
      const live = filterHeadlines(raw).slice(0, 8);
      if (!live.length) return;               // nothing allowlisted today: stay on evergreen plates
      this.state = { live, fetchedAt: Date.now(), source: 'live' };
      this._saveCache();
      this._emit();
    } catch (e) { /* offline, aborted, malformed — silent */ }
  }
}
