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
//     practice almost nothing passes the vocabulary gate below and browsers show evergreen plates.
//
// SAFETY MODEL (round 3): a CLOSED-VOCABULARY allowlist. Every token of the headline must be an allowed
// word (Islamabad places, positive nouns/verbs, function words), a number or a date word; any unknown word
// rejects it. Plus: >=1 local place, >=1 positive topic, fresh (pubDate <= 48 h), the blocklist as a second
// gate, and it must fit two plate lines after rule-based shortening (never cut). Weather is NOT news here
// (live weather exists separately). Everything runs on the ORIGINAL title; shortening comes last.

import { Capacitor, CapacitorHttp } from '@capacitor/core';

const CACHE_KEY = 'islamabad-runner-news-v3';
const CACHE_MS = 30 * 60 * 1000;
const FETCH_TIMEOUT_MS = 5000;
export const LINE_MAX = 30;            // chars per plate line
export const MAX_LEN = 60;             // two lines
export const MIN_LEN = 8;

const GNEWS_EN = 'https://news.google.com/rss/search?q=Islamabad&hl=en-PK&gl=PK&ceid=PK:en';
const GNEWS_UR = 'https://news.google.com/rss/search?q=%D8%A7%D8%B3%D9%84%D8%A7%D9%85+%D8%A2%D8%A8%D8%A7%D8%AF&hl=ur&gl=PK&ceid=PK:ur';
const WEB_FEEDS = ['https://www.dawn.com/feeds/home', 'https://www.dawn.com/feeds/sport'];

/** Evergreen plates, Islamabad-sign style: Urdu over English, the SAME meaning in both, 3-5 words,
 *  and no claim that depends on the time of day or on today's facts. */
export const FALLBACK_PLATES = [
  { ur: 'مارگلہ کی سیر', en: 'Hike the Margallas' },
  { ur: 'مارگلہ ٹریل ۳', en: 'Margalla Trail 3' },
  { ur: 'جناح سپر کی چائے', en: 'Jinnah Super chai' },
  { ur: 'فیصل مسجد کا نظارہ', en: 'Faisal Mosque view' },
  { ur: 'میٹرو بس رواں دواں', en: 'Metro Bus on the move' },
  { ur: 'فاطمہ جناح پارک', en: 'Fatima Jinnah Park' },
  { ur: 'دامنِ کوہ کا نظارہ', en: 'Daman-e-Koh view' },
  { ur: 'راول جھیل کی ٹھنڈی ہوا', en: 'Rawal Lake breeze' },
  { ur: 'سید پور گاؤں', en: 'Saidpur Village' },
  { ur: 'پاکستان مونومنٹ', en: 'Pakistan Monument' },
  { ur: 'بلیو ایریا', en: 'Blue Area' },
];
export const DEMO_PLATES = [
  { ur: 'مارگلہ ٹریل ۳', en: 'DEMO Margalla Trail 3' },
  { ur: 'فیصل مسجد کا نظارہ', en: 'DEMO Faisal Mosque view' },
  { ur: 'جناح سپر کی چائے', en: 'DEMO Jinnah Super chai' },
  { ur: 'میٹرو بس رواں دواں', en: 'DEMO Metro Bus on the move' },
  { ur: 'راول جھیل کی ٹھنڈی ہوا', en: 'DEMO Rawal Lake breeze' },
  { ur: 'پاکستان مونومنٹ', en: 'DEMO Pakistan Monument' },
];

// ---------------------------------------------------------------- CLOSED VOCABULARY (the safety model, round 3)
// Round 2's "pattern + blocklist" leaked 34 of 50 adversarial headlines ("Body found near Margalla
// Trail 5", "Gang rapes girl at F-9 park" ...). Blocklists can't enumerate every bad word, so the gate
// is now a CLOSED vocabulary: the title is tokenised (Unicode-aware, whole tokens only, NO substring
// matching anywhere) and EVERY token must be an allowed word, a number, or a date word. One unknown
// word (body, lynch, ablaze, نعش, چھرا ... or anything we never thought of) rejects the headline.
// Weather words are deliberately NOT in the vocabulary: live weather already exists in the game, and
// a forecast with a time word stripped off is misleading. The blocklist below stays as a 2nd gate.
const W = (s) => s.split(/\s+/).filter(Boolean);
// places / entities that make a headline "Islamabad" (any ONE is required)
const LOCAL_EN = W("islamabad rawalpindi pindi margalla margallas daman-e-koh saidpur rawal shakarparian murree galiyat nathiagali cda virsa monument faisal");
const LOCAL_PHRASES_UR = ['اسلام آباد', 'اسلام‌آباد'];
const LOCAL_UR = W('راولپنڈی مارگلہ سیدپور راول شکرپڑیاں مری گلیات ورثہ مونومنٹ فیصل');
// Real CDA sectors only, as WHOLE tokens ("F-9" yes, "F-16" the fighter jet no).
const SECTOR_RANGES = { e: [7, 12], f: [5, 11], g: [5, 15], h: [8, 13], i: [8, 15] };
export const isSectorToken = (t) => {
  const m = /^([efghi])-(\d{1,2})$/.exec(t);
  return !!m && +m[2] >= SECTOR_RANGES[m[1]][0] && +m[2] <= SECTOR_RANGES[m[1]][1];
};
// positive TOPIC nouns (any ONE is required)
const TOPIC_EN = W("league tournament championship cup match matches final game games festival mela fair book expo exhibition flower show shows plantation tree trees garden library museum concert marathon race cycling hockey cricket squash football badminton volleyball tennis sports sport arena arenas stadium park parks trail trails food street cafe restaurant chai bazaar convocation school schools metro bus route routes feeder service services");
const TOPIC_UR = W('لیگ ٹورنامنٹ چیمپئن شپ کپ میچ فائنل میلہ فیسٹیول نمائش کتاب کتابوں پھولوں شجرکاری باغ لائبریری میوزیم کنسرٹ میراتھن ہاکی کرکٹ اسکواش فٹبال بیڈمنٹن والی بال ٹینس کھیل کھیلوں اسٹیڈیم پارک پارکس ٹریل فوڈ اسٹریٹ کیفے ریستوران چائے بازار کانوکیشن اسکول میٹرو بس روٹ سروس');
// other allowed nouns / adjectives / names (never sufficient on their own)
const NOUN_EN = W("pakistan pakistani hills mosque lake village market blue area super station stations line stop stops authority capital development jinnah fatima family kids children students team players youth art music film theatre culture heritage tourism event events tour hike hiking walk ground complex track week weekend month year season drive new free annual international national first second third fourth fifth grand green clean open special historic upcoming united sector lok sports");
const NOUN_UR = W('اسلام آباد پاکستان ہلز مسجد جھیل گاؤں مارکیٹ بلیو ایریا سپر اسٹیشن لائن اتھارٹی کیپٹل ڈویلپمنٹ جناح فاطمہ فیملی بچوں طلبہ ٹیم کھلاڑی نوجوان فن موسیقی فلم تھیٹر ثقافت ورثہ تقریب ہفتہ ہفتے اتوار جمعہ ہفتہ نیا نئی نئے مفت سالانہ بین الاقوامی قومی پہلا پہلی گرین صاف خاص تاریخی آنے والا سی ڈی اے لوک');
// positive verbs / adverbs
const VERB_EN = W("opens opened open reopens launches launched inaugurates inaugurated wins begins begin starts started returns expands expanded adds added hosts host held holds organises organised organizes organized completes unveils steps set continues formally officially soon now");
const VERB_UR = W('کھل کھلا کھلے کھلی کھلتا کھلے گا گی شروع آغاز افتتاح ہوگا ہوگی ہوں ہوئی ہوا ہوئے جیت جیتا جیتی واپس آگیا آئی توسیع مزید رواں دواں چالو ہو ہے ہیں');
// function words, time words
const FUNC_EN = W("the a an to in at of for and with on from by as is are will be this next its their all more over into up vs v today tonight tomorrow sunday monday tuesday wednesday thursday friday saturday am pm bn");
const FUNC_UR = W('کا کی کے میں سے کو پر اور ایک آج کل رات صبح شام کی کیلئے کے لیے اب جلد');
const MONTH_WORDS = W('january february march april may june july august september october november december jan feb mar apr jun jul aug sep sept oct nov dec');
const VOCAB = new Set([...LOCAL_EN, ...LOCAL_UR, ...TOPIC_EN, ...TOPIC_UR, ...NOUN_EN, ...NOUN_UR, ...VERB_EN, ...VERB_UR, ...FUNC_EN, ...FUNC_UR, ...MONTH_WORDS]);
const LOCAL_SET = new Set([...LOCAL_EN, ...LOCAL_UR]);
const TOPIC_SET = new Set([...TOPIC_EN, ...TOPIC_UR]);

/** Unicode-aware tokeniser: whole words / numbers / hyphenated names; Arabic diacritics and joiners removed. */
export function tokenize(text) {
  const t = String(text || '').normalize('NFKC').replace(/[ً-ٰٟۖ-ۭ‌‍]/g, '').toLowerCase();
  return (t.match(/[\p{L}\p{N}]+(?:[-'’][\p{L}\p{N}]+)*/gu) || []).map((w) => w.replace(/['’]s$/, ''));
}
const ONLY_SAFE_CHARS = /^[\p{L}\p{M}\p{N}\s,.:;'’"“”‘’\-–—()!&]*$/u;     // no ? # @ % $ ° emoji ...
/** The closed-vocabulary gate. Returns true only if EVERY token is allowed, one is local, one is a topic. */
export function inVocabulary(text) {
  if (!ONLY_SAFE_CHARS.test(text)) return false;
  const toks = tokenize(text);
  if (toks.length < 2) return false;
  let local = LOCAL_PHRASES_UR.some((p) => String(text).normalize('NFKC').replace(/[ً-ٰٟۖ-ۭ‌‍]/g, '').includes(p));
  let topic = false;
  for (const tk of toks) {
    if (VOCAB.has(tk)) { if (LOCAL_SET.has(tk)) local = true; if (TOPIC_SET.has(tk)) topic = true; continue; }
    if (/^\p{Nd}+(?:st|nd|rd|th)?$/u.test(tk)) continue;               // numbers / ordinals
    if (isSectorToken(tk)) { local = true; continue; }                  // real sectors only
    return false;                                                       // ANY unknown word rejects the headline
  }
  return local && topic;
}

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
  'motorway', 'motorways', 'highway', 'highways', 'traffic', 'hit', 'hits', 'hailstorm', 'thunderstorm', 'heavy', 'torrential', 'havoc', 'victorious', 'disease', 'dengue', 'covid', 'virus', 'outbreak', 'cancer', 'poison', 'poisoning', 'overdose', 'epidemic', 'polio', 'hospital', 'newborns',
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
  for (let i = 0; i < 3; i++) {                     // "Headline — Dawn - UA.NEWS" has two suffixes
    const m = t.match(/^(.*\S)\s+[-–—]\s+([^-–—|]{2,40})$/);
    if (!m) break;
    t = m[1]; source = (m[2].trim() + ' ' + source).trim();
  }
  t = t.split('|')[0].trim();                       // "A | B | channel" -> "A"
  t = t.replace(/^["'“”‘’]+|["'“”‘’]+$/g, '').trim();
  return { title: t, source };
}
export const stripSource = (raw) => splitSource(raw).title;

const MONTHS = 'Jan(?:uary)?|Feb(?:ruary)?|Mar(?:ch)?|Apr(?:il)?|May|June?|July?|Aug(?:ust)?|Sep(?:t(?:ember)?)?|Oct(?:ober)?|Nov(?:ember)?|Dec(?:ember)?';
const DAYS = 'Mon(?:day)?|Tue(?:s(?:day)?)?|Wed(?:nesday)?|Thu(?:r(?:s(?:day)?)?)?|Fri(?:day)?|Sat(?:urday)?|Sun(?:day)?';
const MONTH_ABBR = { jan: 'Jan', feb: 'Feb', mar: 'Mar', apr: 'Apr', may: 'May', jun: 'Jun', jul: 'Jul', aug: 'Aug', sep: 'Sep', oct: 'Oct', nov: 'Nov', dec: 'Dec' };
const cap = (w) => w.charAt(0).toUpperCase() + w.slice(1);

/**
 * Rule-based shortening. ONLY runs after the safety checks passed on the original text; it just
 * removes filler so a real headline fits two plate lines. Rules, in order:
 *   1 drop a leading "Pakistan"/"Pakistan's"
 *   2 "to be formally launched" -> "launches" (also opened/inaugurated/held), drop "set to be"
 *   3 drop "in Islamabad" / "اسلام آباد میں" (the plate is already an Islamabad plate)
 *   4 trailing date clauses: "on October 14" -> "Oct 14"; drop "today", "tonight", "this week(end)",
 *     "from Monday", "on Sunday"
 */
export function shortenHeadline(title) {
  let t = String(title || '').replace(/\s+/g, ' ').trim();
  t = t.replace(/^Pakistan(?:['’]s)?\s+(?=[A-Z0-9])/, '');                                              // rule 1
  t = t.replace(/\bset to be\s+/i, '');                                                              // rule 2
  t = t.replace(/\bto be\s+(?:formally\s+|officially\s+)?(launched|opened|inaugurated|held|organi[sz]ed)\b/i, (m, v) => ({ launched: 'launches', opened: 'opens', inaugurated: 'inaugurated', held: 'held', organised: 'organised', organized: 'organized' })[v.toLowerCase()]);
  t = t.replace(/\s+in Islamabad\b(?=\s|$)/i, '').replace(/^اسلام آباد میں\s+/, '').replace(/\s+اسلام آباد میں(?=\s|$)/, '');   // rule 3
  t = t.replace(new RegExp(`\\s+(?:on\\s+)?(${MONTHS})\\.?\\s+(\\d{1,2})$`, 'i'), (m, mo, d) => ' ' + (MONTH_ABBR[mo.slice(0, 3).toLowerCase()] || cap(mo)) + ' ' + d);   // rule 4
  t = t.replace(new RegExp(`\\s+(?:on|from|until|till)\\s+(?:${DAYS})$`, 'i'), '');
  t = t.replace(/\s+(?:today|tonight|tomorrow|this (?:week|weekend|month))$/i, '');
  return t.replace(/\s+/g, ' ').replace(/[\s,:;.\-–—]+$/, '').trim();
}

/** Word-wrap into <= 2 balanced lines of <= LINE_MAX chars; null if it can't (long word / too long). Never cuts. */
export function wrapPlate(text) {
  const t = String(text || '').trim();
  if (!t) return null;
  if (t.length <= 26) return [t];
  const words = t.split(' ');
  let best = null;
  for (let k = 1; k < words.length; k++) {
    const a = words.slice(0, k).join(' '), b = words.slice(k).join(' ');
    const worst = Math.max(a.length, b.length);
    if (worst <= LINE_MAX && (!best || worst < best.worst)) best = { lines: [a, b], worst };
  }
  if (best) return best.lines;
  return t.length <= LINE_MAX ? [t] : null;
}

export const MAX_AGE_MS = 48 * 3600 * 1000;      // FRESHNESS: older than 48 h, or no date at all = rejected

/** Safety verdict for ONE raw item {title, pubDate}: a {ur,en} plate, or null. Pure + testable.
 *  Gates, all on the ORIGINAL title: fresh -> clean chars/source -> CLOSED VOCABULARY (every token allowed,
 *  one local, one topic) -> blocklist (2nd gate). Only then is it shortened, and never cut. */
export function acceptItem(item, now = Date.now()) {
  const raw = item && item.title, pub = item && item.pubDate;
  const ts = Date.parse(pub || '');
  if (!Number.isFinite(ts) || now - ts > MAX_AGE_MS || ts - now > 6 * 3600 * 1000) return null;
  const { title, source } = splitSource(raw);
  if (BAD_SOURCE_RE.test(source)) return null;
  if (title.length < MIN_LEN) return null;
  if (!inVocabulary(title)) return null;
  if (!isFamilyFriendly(title)) return null;
  // --- shortening, then the fit check (2 lines max, nothing cut) ---
  let short = shortenHeadline(title);
  let lines = short.length >= 6 ? wrapPlate(short) : null;
  if (!lines || short.length > MAX_LEN) {            // last resort: also drop an abbreviated trailing date
    const nodate = short.replace(new RegExp(`\\s+(?:${MONTH_ABBR_LIST}) \\d{1,2}$`), '');
    if (nodate !== short && nodate.length >= 6) { short = nodate; lines = wrapPlate(short); }
  }
  if (!lines || short.length > MAX_LEN || !isFamilyFriendly(short)) return null;
  return RTL_RE.test(short) ? { ur: short, en: '' } : { ur: '', en: short };
}
const MONTH_ABBR_LIST = Object.values(MONTH_ABBR).join('|');

/** raw items [{title,pubDate}] -> accepted plates, de-duplicated, feed order. Each plate keeps its source item. */
export function filterItems(items, now = Date.now()) {
  const seen = new Set(), out = [];
  for (const it of items || []) {
    const a = acceptItem(it, now);
    if (!a) continue;
    const k = (a.en || a.ur).toLowerCase();
    if (seen.has(k)) continue;
    seen.add(k); out.push({ ...a, src: { title: it.title, pubDate: it.pubDate } });
  }
  return out;
}

/** display string of a plate (for logs/tests) */
export const plateText = (p) => (p && (p.en || p.ur)) || '';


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
        // re-run the FULL filter (freshness + closed vocabulary + blocklist) on the raw items: rules may have
        // tightened and items go stale. d.live holds raw {title,pubDate}, not plates.
        const live = filterItems(d.live.filter((x) => x && typeof x.title === 'string'), Date.now()).slice(0, 8);
        this.state = { live, fetchedAt: d.fetchedAt, source: 'cache' };
      }
    } catch (e) { /* corrupt/blocked storage */ }
  }

  _saveCache() {
    try { localStorage.setItem(CACHE_KEY, JSON.stringify({ live: this.state.live.map((p) => p.src).filter(Boolean), fetchedAt: this.state.fetchedAt })); } catch (e) { /* ignore */ }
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
      for (const r of results) if (r.status === 'fulfilled') { try { raw.push(...parseRssItems(r.value)); } catch (e) { /* bad xml */ } }
      const live = filterItems(raw, Date.now()).slice(0, 8);
      if (!live.length) return;               // nothing allowlisted today: stay on evergreen plates
      this.state = { live, fetchedAt: Date.now(), source: 'live' };
      this._saveCache();
      this._emit();
    } catch (e) { /* offline, aborted, malformed — silent */ }
  }
}
