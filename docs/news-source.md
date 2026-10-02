# Billboard news: source (curl-tested 2026-10-01, `Origin: http://localhost`)

Like the weather layer: the game fetches live Islamabad headlines and shows the title on the roadside billboards.

| Candidate | Result | Verdict |
|---|---|---|
| Google News RSS `search?q=Islamabad+when:2d&hl=en-US&gl=US&ceid=US:en` | 200, ~100 items with `pubDate`; **no `Access-Control-Allow-Origin`** | Used. Native `CapacitorHttp` on Android; a plain browser fetch is CORS-blocked and falls back to evergreen plates. |
| Same with `hl=en-PK&gl=PK&ceid=PK:en` | 200 but EMPTY for some queries/days | Not used. |
| Urdu edition (`hl=ur&gl=PK&ceid=PK:ur`, query اسلام آباد) | ~11 items, no CORS | Native only, merged with English, sorted by date. |
| Dawn `/feeds/home`, `/feeds/sport` | CORS `*`, but national news, almost nothing about Islamabad | Not used. |
| rss2json / allorigins / corsproxy.io | 500 / 500 / 403 (key required) | Dead. |

Pipeline (`src/game/NewsCheck.js`): fetch -> strip " - Source" suffix -> drop titles containing a plainly grim
word (short whole-word list: killed, dead, blast, attack, terror, rape, murder, accident, injured, suicide + Urdu /
Roman Urdu equivalents; a quiet net, not a gate) -> newest first -> keep 10. Boards wrap a title to 2 lines and only
cut at a word boundary with "…" if it still cannot fit. Cache 30 min in localStorage; `?news=demo` shows demo
titles; offline/blocked/empty => evergreen bilingual sign plates (brown = tourist places, blue = city).

Android needs `android.permission.INTERNET` (present; network is optional, the game works offline).
Caveat: the unfiltered Islamabad feed is dominated by politics/security stories; only the short blocklist stands
between those and the billboards (product decision, 2026-10-01).
