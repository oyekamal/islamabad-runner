# Billboard news: source evaluation (curl-tested 2026-10-01, `Origin: http://localhost`)

| Candidate | Result | Verdict |
|---|---|---|
| Google News RSS `search?q=Islamabad&hl=en-PK&gl=PK&ceid=PK:en` | 200, fresh Islamabad items (Dawn, Express Tribune, Geo, Dunya...), **no `Access-Control-Allow-Origin`** | Unreadable by `fetch()` from a browser page. Used on Android via native `CapacitorHttp` (no CORS). |
| Same, Urdu edition (`hl=ur`, query اسلام آباد) | 302 -> 200, Urdu items, no CORS | Native only (second request, Urdu headlines). |
| Dawn `/feeds/home`, `/feeds/sport` | 200, **`access-control-allow-origin: *`** | Used in plain browsers (localhost / PWA). National not Islamabad-only; Islamabad/city/sport items ranked first. |
| Dawn `/feeds/islamabad`, `/trends/islamabad/feed` | 404 / 403 Cloudflare | No Islamabad-only Dawn feed exists. |
| Express Tribune `/feed/islamabad` | 200, no CORS | Native-only, redundant with Google News. |
| rss2json.com | 500 for Google News feed | Dead for this use. |
| allorigins.win | 500 | Dead. |
| corsproxy.io | 403 `keyless_legacy_url` | Needs an API key now. |

Chosen: **CapacitorHttp -> Google News on device, Dawn RSS in browsers**, evergreen lines when both fail.
`@capacitor/core` 7.x ships `CapacitorHttp` (native HttpURLConnection on Android), so no extra plugin and no
`CapacitorHttp.enabled` global patching is required; the module calls it explicitly only when
`Capacitor.isNativePlatform()`.

Android needs `android.permission.INTERNET` (re-added; network is optional, game works offline).

## Round 2: allowlist, no truncation

A blocklist cannot make raw news safe or local (round-1 critic leaks: missing journalists, leopard, Section 144, JI march, security, politics). Live headlines now need ALL of: an Islamabad place (LOCAL_RE) AND a pleasant topic (TOPIC_RE) AND no blocklist hit AND <= 34 chars (never truncated; too long = dropped). On 2026-10-01 none of the real Google/Dawn headlines pass (fixtures in tools/qa/fixtures/news), so boards show the bilingual evergreen plates until a short, local, pleasant item appears. Dawn national is effectively dropped by the allowlist (no Islamabad place).

## Round 3: closed vocabulary
Pattern + blocklist leaked 34/50 adversarial headlines. The gate is now a closed vocabulary (src/game/NewsCheck.js): the title is tokenised (whole tokens, Unicode-aware, no substring matching) and every token must be an allowed place/positive noun/positive verb/function word, a number or a date word; real CDA sectors only as whole tokens (F-9 yes, F-16 no). Also required: >=1 local place, >=1 topic noun, pubDate <= 48 h (undated = rejected), blocklist as a 2nd gate, fits two plate lines after shortening. Weather is not news (live weather exists). The cache stores raw items and re-runs the full filter on reload. Fixtures + the critic's 57 adversarial headlines: tools/qa/fixtures/news/.
