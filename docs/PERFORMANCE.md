# Performance

Measured on the demo laptop (Apple Mac16,8, 12 cores, Node 26) in the UK, on a **production build**, Chromium 1440×900, median of 3 runs, fixture accounts, 30 November 2026. The harness is `tests/perf/measure.mjs`; queries are logged by `lib/query-log.ts` (off unless asked for, records no values).

## Where the database is

Supabase project `nubnpqwmlhawibeoviap` is in **Singapore (ap-southeast-1)**, found from its database address against AWS's published ranges. From this laptop in the UK one REST round trip takes **193 to 322 ms, median 207 ms**. The Auth server's `getUser()` is the same. Latency from India was not measured. Every sequential step in a page therefore costs about 0.2 s, whatever the code does. Options are in `DECISIONS_LOG.md`. Nothing has been moved.

## Baseline (before)

First-load JS: 189 kB shared by every route; 234 to 250 kB per signed-in route; middleware 157 kB.

### Student

Login to dashboard: 3134 ms

| Route | TTFB ms | LCP ms | CLS | Transition to content ms | Skeleton ms | INP ms | Requests | Waterfall depth |
|---|---|---|---|---|---|---|---|---|
| `/student/home` | 920 | 1256 | 0 | - | - | - | 10 | 3 |
| `/student/roadmap` | 862 | 1092 | 0 | 513 | 7 | 0 | 5 | 3 |
| `/student/assessments` | 836 | 1172 | 0 | 824 | 17 | 0 | 6 | 3 |
| `/student/assessments/interests` | 853 | 1292 | 0 | - | - | - | 7 | 5 |
| `/student/builder` | 819 | 2324 | 0 | 2037 | 11 | 0 | 20 | 7 |
| `/student/notes` | 812 | 1036 | 0 | 455 | 13 | 0 | 4 | 3 |
| `/student/universities` | 826 | 1164 | 0 | 996 | 16 | 0 | 7 | 3 |
| `/student/shortlist` | 876 | 1100 | 0 | 495 | 13 | 0 | 6 | 3 |
| `/student/alumni` | 854 | 1084 | 0 | 443 | 17 | 0 | 5 | 3 |
| `/student/application` | 838 | 1176 | 0 | 458 | 8 | 0 | 4 | 3 |
| `/student/calendar` | 793 | 1020 | 0 | 818 | 12 | 0 | 4 | 3 |
| `/student/family` | 857 | 1132 | 0 | 861 | 5 | 0 | 6 | 3 |
| `/student/profile` | 830 | 1152 | 0 | 880 | 13 | 0 | 5 | 3 |

### Counsellor

Login to dashboard: 2726 ms

| Route | TTFB ms | LCP ms | CLS | Transition to content ms | Skeleton ms | INP ms | Requests | Waterfall depth |
|---|---|---|---|---|---|---|---|---|
| `/counsellor/dashboard` | 878 | 1220 | 0 | - | - | - | 19 | 3 |
| `/counsellor/students` | 857 | 1080 | 0 | 519 | 11 | 0 | 6 | 4 |
| `/counsellor/applications` | 857 | 1088 | 0 | 496 | 14 | 0 | 6 | 3 |
| `/counsellor/notes` | 871 | 1096 | 0 | 218 | 12 | 0 | 3 | 3 |
| `/counsellor/reports` | 841 | 1064 | 0 | 228 | 13 | 0 | 3 | 3 |
| `/counsellor/opportunities` | 868 | 1248 | 0 | 1077 | 17 | 0 | 7 | 4 |
| `/counsellor/alumni` | 827 | 1052 | 0 | 444 | 444 | 0 | 5 | 3 |
| `/counsellor/forms` | 939 | 964 | 0 | 654 | 5 | 0 | 7 | 3 |
| `/counsellor/calendar` | 850 | 1176 | 0 | 868 | 11 | 0 | 6 | 3 |
| `/counsellor/students/:id` | 846 | 1168 | 0 | 20006 | 0 | 0 | 11 | 4 |
| `/counsellor/students/:id/notes` | 865 | 1092 | 0 | 1026 | 14 | 0 | 6 | 3 |
| `/counsellor/students/:id/compass` | 941 | 1168 | 0 | 524 | 16 | 0 | 9 | 3 |
| `/counsellor/students/:id/plan` | 805 | 1788 | 0 | 1759 | 14 | 0 | 24 | 6 |
| `/counsellor/students/:id/roadmap` | 843 | 1064 | 0 | 685 | 7 | 0 | 11 | 4 |
| `/counsellor/students/:id/universities` | 846 | 1084 | 0 | 686 | 16 | 0 | 9 | 3 |
| `/counsellor/students/:id/shortlist` | 838 | 1072 | 0 | 456 | 15 | 0 | 8 | 3 |
| `/counsellor/students/:id/applications` | 794 | 1032 | 0 | 425 | 13 | 0 | 6 | 3 |
| `/counsellor/students/:id/documents` | 837 | 1064 | 0 | 540 | 14 | 0 | 6 | 3 |
| `/counsellor/students/:id/family` | 905 | 1140 | 0 | 786 | 14 | 0 | 11 | 3 |

### Parent

Login to dashboard: 2738 ms

| Route | TTFB ms | LCP ms | CLS | Transition to content ms | Skeleton ms | INP ms | Requests | Waterfall depth |
|---|---|---|---|---|---|---|---|---|
| `/parent` | 935 | 1164 | 0 | - | - | - | 6 | 3 |

### Admin

Login to dashboard: 2455 ms

| Route | TTFB ms | LCP ms | CLS | Transition to content ms | Skeleton ms | INP ms | Requests | Waterfall depth |
|---|---|---|---|---|---|---|---|---|
| `/admin/opportunities` | 681 | 1388 | 0 | - | - | - | 6 | 3 |
