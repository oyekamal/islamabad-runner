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
