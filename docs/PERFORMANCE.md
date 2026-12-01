# Performance

Measured on the demo laptop (Apple Mac16,8, 12 cores, Node 26) in the UK, on a **production build**, Chromium 1440×900, median of 3 runs, fixture accounts, 30 November 2026. The harness is `tests/perf/measure.mjs`; queries are logged by `lib/query-log.ts` (off unless asked for, records no values).

## Where the database is

Supabase project `nubnpqwmlhawibeoviap` is in **Singapore (ap-southeast-1)**, found from its database address against AWS's published ranges. From this laptop in the UK one REST round trip takes **193 to 322 ms, median 207 ms**. The Auth server's `getUser()` is the same. Latency from India was not measured. Every sequential step in a page therefore costs about 0.2 s, whatever the code does. Options are in `DECISIONS_LOG.md`. Nothing has been moved.

## Result

| | Before | After | Target |
|---|---|---|---|
| Login to dashboard, student | 3134 ms | **1610 ms** | 1500 |
| Login to dashboard, counsellor | 2726 ms | **1293 ms** | 1500 |
| Login to dashboard, parent | 2738 ms | **1851 ms** | 1500 |
| Login to dashboard, admin | 2455 ms | **1694 ms** | 1500 |
| First-load JS, shared | 189 kB | **105 kB** | |
| First-load JS, heaviest signed-in routes | 250 kB | **150 kB** (`/student/shortlist`) | 200 |
| Skeleton after a click, worst | 444 ms | **14 ms** | 100 |
| Profile Builder LCP | 2324 ms | **844 ms** | 1500 |
| Slowest LCP anywhere | 2324 ms | **844 ms** | 1500 |
| CLS, worst route | 0 | **0** | 0.05 |
| INP (nav clicks) | not measured | **under 16 ms** | 200 |
| Stuck production forms | 10 of 10 | **0 of 30** | 0 |

### Missed target

- login, student: 1610 ms (target 1500; was 3134)
- `/student/builder` transition: 735 ms (target 500; was 2037)
- `/student/calendar` transition: 693 ms (target 500; was 818)
- `/counsellor/calendar` transition: 711 ms (target 500; was 868)
- login, parent: 1851 ms (target 1500; was 2738)
- login, admin: 1694 ms (target 1500; was 2455)

**Why.** One database round trip is about 207 ms, because it is in Singapore and this laptop is in the UK. A login needs several in sequence (check the password, load the dashboard); a page needs two. The transitions above that miss wait for two or three. What is left is distance, not code. Login for the other roles varied by 100 to 300 ms between runs (parent 1533 to 1851), so treat anything near 1500 as a tie.

**What would fix it:** a database closer to the presenter. Not done: the brief says to ask first. If the demo and the school are in India, the trip is far shorter than from the UK, so measure there before deciding.

## How far to trust these numbers

- Median of 3 runs, one laptop, **on battery**, test accounts. Baseline and after were not run at the same hour.
- The "after" run is the `pnpm demo` build, which leaves out the browser Sentry beacon. Shared JS is the same.
- **INP was wrong in the first baseline.** The harness used scripted clicks, which browsers don't count, so it printed 0. Fixed with real clicks and checked against a control (a deliberate 300 ms block reads 304). There is no valid "before".  Only navigation clicks were measured, at normal speed and 4x CPU slowdown.
- Baseline `/counsellor/students/:id` transition (20 s) was the harness clicking a link to the page it was already on. Shown as n/a.
- `/counsellor/notes` and `/counsellor/reports` show their heading from the prefetched shell, so 21 ms is when the page appears; they have little else to load.
- Layout shift is also asserted during the demo walk, after clicks, where it caught a real 0.19 shift that page-load CLS missed.
- **Lighthouse was not run.** TTFB, LCP, CLS and INP were read directly from the browser instead.

## Stability

- **Soak: 20 of 20**, in a row, 21.9 minutes, retries off, against a server started by `pnpm demo`. Zero failures, console errors or warnings, page errors, failed requests, hydration messages, or layout shifts of 0.05. Test accounts and one browser (Chromium); it does not exercise live AI.
- An earlier 20 of 20 is not counted: the suite then exposed a bug (text typed before the page is interactive was ignored, leaving Save disabled), the code changed, and everything was run again.
- **Full Playwright suite: 47 passed, 2 failed, 1 not run.** All three need Gemini, whose free quota is used up: note clean-up, checklist extraction (serial, blocked by it), handoff snapshot. Until billing is on, those are unproven.
- 205 unit and 47 integration tests pass.
- RLS before and after migration 0032: 470 role and table views, 10,281 rows, 0 differences.
- Failure drills (database unreachable, browser offline, AI refused, wrong password): nothing typed was lost and Try again recovered. Before this, an unreachable database showed an empty roadmap as if it were real.

### Stage 15 (1 December 2026)

- **Soak: 20 of 20**, in a row, 30.2 minutes, retries off, against a server started by `pnpm demo`. The walk is longer: attempt review, browse and search, the PDF, the toast, Reports, Graduates, the custom item dialog, a roadmap refusal and draft, and all four parent pages. Zero console errors or warnings, page errors, failed requests, hydration messages, or layout shifts of 0.05. Test accounts, Chromium, Gemini quota spent.
- Full suite 67 passed, 2 failed, 1 not run (Gemini quota, as before). Unit 362, integration 48.
- Shared JS 105 kB, unchanged. Heaviest route `/counsellor/students/[id]/plan`, 154 kB.
- **Not re-measured:** TTFB, LCP, transitions and INP for the new screens. The table below is Stage 14's.

## Before and after, per route and role

Before → **after**.

### Student

Login to dashboard: 3134 → **1610** ms

| Route | TTFB ms | LCP ms | CLS | Transition to content ms | Skeleton ms | INP ms | Requests | Waterfall depth |
|---|---|---|---|---|---|---|---|---|
| `/student/home` | 920 → **203** | 1256 → **540** | 0 → **0** | - → **-** | - → **-** | - → **-** | 10 → **9** | 3 → **2** |
| `/student/roadmap` | 862 → **223** | 1092 → **444** | 0 → **0** | 513 → **314** | 7 → **14** | **<16** | 5 → **4** | 3 → **2** |
| `/student/assessments` | 836 → **205** | 1172 → **540** | 0 → **0** | 824 → **428** | 17 → **12** | **<16** | 6 → **4** | 3 → **2** |
| `/student/assessments/interests` | 853 → **200** | 1292 → **524** | 0 → **0** | - → **-** | - → **-** | - → **-** | 7 → **3** | 5 → **2** |
| `/student/builder` | 819 → **208** | 2324 → **844** | 0 → **0** | 2037 → **735** | 11 → **10** | **<16** | 20 → **17** | 7 → **2** |
| `/student/notes` | 812 → **210** | 1036 → **528** | 0 → **0** | 455 → **309** | 13 → **11** | **<16** | 4 → **3** | 3 → **2** |
| `/student/universities` | 826 → **204** | 1164 → **540** | 0 → **0** | 996 → **421** | 16 → **11** | **<16** | 7 → **5** | 3 → **2** |
| `/student/shortlist` | 876 → **218** | 1100 → **544** | 0 → **0** | 495 → **320** | 13 → **13** | **<16** | 6 → **5** | 3 → **2** |
| `/student/alumni` | 854 → **221** | 1084 → **472** | 0 → **0** | 443 → **311** | 17 → **12** | **<16** | 5 → **4** | 3 → **2** |
| `/student/application` | 838 → **213** | 1176 → **432** | 0 → **0** | 458 → **313** | 8 → **13** | **<16** | 4 → **3** | 3 → **2** |
| `/student/calendar` | 793 → **201** | 1020 → **524** | 0 → **0** | 818 → **693** | 12 → **12** | **<16** | 4 → **3** | 3 → **2** |
| `/student/family` | 857 → **200** | 1132 → **524** | 0 → **0** | 861 → **472** | 5 → **14** | **<16** | 6 → **5** | 3 → **2** |
| `/student/profile` | 830 → **198** | 1152 → **524** | 0 → **0** | 880 → **396** | 13 → **12** | **<16** | 5 → **4** | 3 → **2** |

### Counsellor

Login to dashboard: 2726 → **1293** ms

| Route | TTFB ms | LCP ms | CLS | Transition to content ms | Skeleton ms | INP ms | Requests | Waterfall depth |
|---|---|---|---|---|---|---|---|---|
| `/counsellor/dashboard` | 878 → **206** | 1220 → **528** | 0 → **0** | - → **-** | - → **-** | - → **-** | 19 → **18** | 3 → **2** |
| `/counsellor/students` | 857 → **203** | 1080 → **424** | 0 → **0** | 519 → **322** | 11 → **13** | **<16** | 6 → **15** | 4 → **3** |
| `/counsellor/applications` | 857 → **207** | 1088 → **428** | 0 → **0** | 496 → **312** | 14 → **12** | **<16** | 6 → **3** | 3 → **2** |
| `/counsellor/notes` | 871 → **199** | 1096 → **428** | 0 → **0** | 218 → **21** | 12 → **13** | **<16** | 3 → **2** | 3 → **2** |
| `/counsellor/reports` | 841 → **207** | 1064 → **416** | 0 → **0** | 228 → **21** | 13 → **12** | **<16** | 3 → **2** | 3 → **2** |
| `/counsellor/opportunities` | 868 → **207** | 1248 → **544** | 0 → **0** | 1077 → **412** | 17 → **11** | **<16** | 7 → **5** | 4 → **2** |
| `/counsellor/alumni` | 827 → **216** | 1052 → **536** | 0 → **0** | 444 → **313** | 444 → **14** | **<16** | 5 → **4** | 3 → **2** |
| `/counsellor/forms` | 939 → **210** | 964 → **228** | 0 → **0** | 654 → **302** | 5 → **10** | **<16** | 7 → **5** | 3 → **2** |
| `/counsellor/calendar` | 850 → **203** | 1176 → **524** | 0 → **0** | 868 → **711** | 11 → **11** | **<16** | 6 → **5** | 3 → **2** |
| `/counsellor/students/:id` | 846 → **216** | 1168 → **540** | 0 → **0** | n/a → **398** | 0 → **12** | **<16** | 11 → **11** | 4 → **3** |
| `/counsellor/students/:id/notes` | 865 → **207** | 1092 → **432** | 0 → **0** | 1026 → **389** | 14 → **13** | **<16** | 6 → **5** | 3 → **2** |
| `/counsellor/students/:id/compass` | 941 → **211** | 1168 → **532** | 0 → **0** | 524 → **311** | 16 → **11** | **<16** | 9 → **7** | 3 → **2** |
| `/counsellor/students/:id/plan` | 805 → **254** | 1788 → **576** | 0 → **0** | 1759 → **421** | 14 → **12** | **<16** | 24 → **20** | 6 → **2** |
| `/counsellor/students/:id/roadmap` | 843 → **208** | 1064 → **528** | 0 → **0** | 685 → **313** | 7 → **13** | **<16** | 11 → **11** | 4 → **4** |
| `/counsellor/students/:id/universities` | 846 → **211** | 1084 → **544** | 0 → **0** | 686 → **314** | 16 → **13** | **<16** | 9 → **7** | 3 → **2** |
| `/counsellor/students/:id/shortlist` | 838 → **209** | 1072 → **524** | 0 → **0** | 456 → **306** | 15 → **14** | **<16** | 8 → **7** | 3 → **2** |
| `/counsellor/students/:id/applications` | 794 → **217** | 1032 → **536** | 0 → **0** | 425 → **313** | 13 → **13** | **<16** | 6 → **5** | 3 → **2** |
| `/counsellor/students/:id/documents` | 837 → **204** | 1064 → **436** | 0 → **0** | 540 → **310** | 14 → **11** | **<16** | 6 → **5** | 3 → **2** |
| `/counsellor/students/:id/family` | 905 → **212** | 1140 → **536** | 0 → **0** | 786 → **414** | 14 → **13** | **<16** | 11 → **10** | 3 → **2** |

### Parent

Login to dashboard: 2738 → **1851** ms

| Route | TTFB ms | LCP ms | CLS | Transition to content ms | Skeleton ms | INP ms | Requests | Waterfall depth |
|---|---|---|---|---|---|---|---|---|
| `/parent` | 935 → **215** | 1164 → **840** | 0 → **0** | - → **-** | - → **-** | - → **-** | 6 → **5** | 3 → **3** |

### Admin

Login to dashboard: 2455 → **1694** ms

| Route | TTFB ms | LCP ms | CLS | Transition to content ms | Skeleton ms | INP ms | Requests | Waterfall depth |
|---|---|---|---|---|---|---|---|---|
| `/admin/opportunities` | 681 → **215** | 1388 → **548** | 0 → **0** | - → **-** | - → **-** | - → **-** | 6 → **4** | 3 → **1** |

