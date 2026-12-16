# Stage 16, Agent E: university and activity data (items 10 and 11)

Branch `stage-16-e`. Migrations 0075 to 0078 (0079 unused). No UI screen was built, so no screenshots or E2E run of my own.

## What was built

- **Shared checker** `packages/db/seed/lib/source-check.mjs`: CSV parser, page-text normaliser, polite fetcher (one request at a time, a pause, 30 s timeout, honest User-Agent `EpicenterEducation-SourceCheck/1.0` naming no person, each URL fetched once), evidence and figure checks.
- **University importer** `packages/db/seed/universities/import.mjs` (logic in `lib.mjs`). Reads a CSV, fetches each official page, keeps a fact only if the page returns HTTP 200 and every evidence snippet is on it, the fact has a year, and any figure is in its own evidence. Writes idempotent SQL and a JSON report (verified vs null, with the reason, for every field). Columns and rules: `packages/db/seed/universities/README.md`. Template for the counsellors: `template.csv`.
- **School activities importer** `packages/db/seed/opportunities/school-import.mjs` (logic in `school-lib.mjs`), template `school-template.csv`, columns in `opportunities/README.md`. Rows become school-scoped opportunities (`scope = 'school'`, pilot school `5c000000-…0001`, approved). No public page is needed. A row with a `source_url` is rejected if the page is dead or the evidence is missing. A `deadline` or `event_date` is only accepted with a page whose evidence shows that date; otherwise the row is rejected. Dates are never invented.
- **Opportunities by subject:** `check.mjs` now takes `--stage 16` and uses the shared checker; `to-sql.mjs` turns a verified file into SQL (no admin login needed).

## Decisions

- **Natural keys.** Universities: `lower(name)` (new unique index, 0075; all 402 names were already distinct). Profiles: `university_id`. Opportunities: the existing `opportunities_dedupe` index. Each import is one multi-row upsert per table.
- **Idempotent and non-destructive.** An existing `universities` row is never changed. A profile update writes only verified columns (an unverified column keeps what is there; nothing is overwritten with null), merges `sources`, and is skipped when nothing would change. Opportunity updates leave `status`, `verified_at` and `created_by` alone.
- **A university with no verified fact** gets only its name row (searchable in the dropdown), no profile.
- **New type `club`** (0076, CHECK recreated with every old value; no row changed), labelled "School club". It is hidden from AI discovery (`SCHOOL_ONLY`, refused by `DISCOVERY_INPUT` and left out of the discovery dropdown, which now also leaves out the self-directed types it could never search for).
- **No service-role key.** The scripts never write to the database; SQL was applied with the Supabase MCP. Committed as migrations so Phase 2 reapplies them (safe: idempotent).
- **Sites that refused were not worked around.** 403, 202 (bot challenge), TLS errors and timeouts all leave the fact null. Several US sites served our research fetches and then refused the import run minutes later (UT Austin, UC Davis, Emory): those stay null.
- **PDFs are not read**, so figures only in a PDF stay null.
- **City and public/private** are kept only with page text that says so. "Setting" (urban, etc.) was not filled: it is our classification, and no page states it.
- **Enrolment notes** say when a figure is undergraduates only or a "more than" figure.
- Facts were drafted from snippets found on the official pages by a research script, then each one was re-fetched and re-checked by the importer. I dropped snippets I judged ambiguous (UW–Madison's 164,400 is the whole state system; Sciences Po shows both 15,000 and 13,500; Plaksha's figure is a 2032 plan; Symbiosis's 1971 is the society, not the university; Krea's page "founded in 1881" is about Liverpool).

## Universities: result

64 likely Indus destinations (24 US, 15 UK, 3 Canada, 3 Australia, 5 Europe, 3 Asia, 11 India). Already-profiled ones (Warwick, NYU, St Andrews, King's, LSE, Ashoka, FLAME) were left as they were. Fetched and applied 16 Dec 2026.

- 12 new names: Royal Holloway, Bocconi, Singapore Management University, Krea, NLSIU, O.P. Jindal Global, Plaksha, Azim Premji, Christ, Shiv Nadar, Manipal (MAHE), Symbiosis. Universities 402 → 414.
- 53 new profiles. Profiles 30 → 83.
- 141 facts verified, 26 rejected. By field: website 51, city 31, enrolment 21, founded year 17, school type 9, application system 7, student-faculty ratio 4, international % 1. **Nothing verified for acceptance rate, tuition, IB requirement, courses or deadlines**: those need course pages per university and are left null.
- No profile (site refused or failed, nothing verified): Princeton, Johns Hopkins, Illinois Urbana-Champaign, Michigan, UT Austin, UC Davis, Emory, Durham, Queen Mary, Monash, Christ University (name added only).
- Full detail, with every URL and year: `packages/db/seed/universities/expansion-stage16.report.json`; input `expansion-stage16.csv`.

All years below are 2026 (the page as read on 16 Dec 2026).

| University | Verified (source URL and year in the report and in `sources`) | Tried and left null (reason) |
|---|---|---|
| University of Chicago | city Chicago; website | - |
| University of Southern California | city Los Angeles; enrolment 48000 (More than 48,000); school_type private; student_faculty_ratio 8:1; website | - |
| Northeastern University | application_system Common App / Coalition; city Boston; website | - |
| Boston University | application_system Common App; enrolment 38000 (Over 38,000); website | - |
| Cornell University | city Ithaca; enrolment 16073 (Undergraduates only); founded_year 1865; school_type private; website | - |
| Yale University | city New Haven; enrolment 15319; website | - |
| Princeton University | nothing | website: HTTP 403 |
| Duke University | city Durham; founded_year 1924 (As Duke University); student_faculty_ratio 7:1; website | - |
| Northwestern University | city Evanston; enrolment 9000 (9,000+ undergraduates); student_faculty_ratio 6:1; website | - |
| Johns Hopkins University | nothing | website: HTTP 403 |
| Georgia Institute of Technology | city Atlanta; enrolment 56000 (More than 56,000); founded_year 1885; school_type public; website | - |
| University of Illinois Urbana-Champaign | nothing | website: fetch failed (UNABLE_TO_VERIFY_LEAF_SIGNATURE) |
| Purdue University | application_system Common App; city West Lafayette; enrolment 50000 (West Lafayette campus, over 50,000); school_type public; website | - |
| University of Michigan - Ann Arbor | nothing | website: HTTP 403 |
| The University of Texas at Austin | nothing | enrolment: HTTP 403; founded_year: HTTP 403; school_type: HTTP 403; website: HTTP 403 |
| University of California, San Diego | city La Jolla; school_type public; website | - |
| University of California, Davis | nothing | enrolment: HTTP 403; founded_year: HTTP 403; school_type: HTTP 403; student_faculty_ratio: HTTP 403; website: HTTP 403 |
| University of Washington | city Seattle; enrolment 60000 (All three campuses, more than 60,000); founded_year 1861; school_type public; website | - |
| Brown University | city Providence; enrolment 7272 (Undergraduates only); founded_year 1764; website | - |
| Tufts University | city Medford; enrolment 6905 (Undergraduates only); website | - |
| Georgetown University | city Washington; enrolment 20000 (20,000+); founded_year 1789; website | - |
| Rice University | city Houston; student_faculty_ratio 6:1; website | - |
| Emory University | nothing | application_system: HTTP 403; city: HTTP 403; founded_year: HTTP 403; website: HTTP 403 |
| University of Wisconsin - Madison | school_type public; website | - |
| Durham University | nothing | application_system: HTTP 202; website: HTTP 202 |
| University of Bristol | website | - |
| The University of Nottingham | website | - |
| University of Leeds | enrolment 37000 (More than 37,000); founded_year 1904; website | - |
| University of Glasgow | website | - |
| University of Exeter | enrolment 29700; website | - |
| University of Bath | application_system UCAS; website | - |
| University of Southampton | enrolment 26000 (Over 26,000); website | - |
| University of Birmingham | application_system UCAS; website | - |
| Queen Mary University of London | nothing | enrolment: HTTP 202; website: HTTP 202 |
| Lancaster University | enrolment 29000; website | - |
| Loughborough University | application_system UCAS; enrolment 18000 (Around 18,000); website | - |
| University of York | enrolment 20000 (More than 20,000); website | - |
| University of Sussex | city Brighton; website | - |
| Royal Holloway, University of London | application_system UCAS; city Egham; website | - |
| University of Waterloo | enrolment 41000 (More than 41,000); website | - |
| McMaster University | city Hamilton; website | - |
| Queen's University | city Kingston; website | - |
| University of New South Wales | city Sydney; enrolment 63232; founded_year 1949; website | - |
| Monash University | nothing | website: HTTP 403 |
| Australian National University | city Canberra; founded_year 1946; website | - |
| Delft University of Technology | founded_year 1842; website | - |
| ETH Zurich | enrolment 20000 (More than 20,000); website | - |
| Leiden University | founded_year 1575 | website: fetch failed (UND_ERR_SOCKET) |
| Bocconi University | city Milan; website | - |
| Institut d'Etudes Politiques de Paris (Sciences Po) | city Paris; founded_year 1872; international_pct 40; website | - |
| The Hong Kong University of Science and Technology | founded_year 1991; website | - |
| The Chinese University of Hong Kong | founded_year 1963; website | - |
| Singapore Management University | website | - |
| Krea University | city Sri City; school_type private; website | - |
| National Law School of India University | city Bengaluru; website | - |
| O.P. Jindal Global University | city Sonipat; enrolment 16000 (16,000+); founded_year 2009; school_type private; website | - |
| Plaksha University | city Mohali; founded_year 2021; website | - |
| Azim Premji University | city Bengaluru; website | - |
| Christ University | nothing | city: fetch failed (TimeoutError); website: fetch failed (TimeoutError) |
| Shiv Nadar University | website | - |
| Manipal Academy of Higher Education | city Manipal; website | - |
| Indian Institute of Technology, Bombay | city Mumbai; founded_year 1958 | website: fetch failed (ECONNRESET) |
| Symbiosis International University | city Pune; website | - |
| University of Delhi | website | - |

## Opportunities

- 15 new global opportunities for the four thinnest subjects (0078): economics 3, business 3, politics 4, psychology 5. Approved global total 187 → 202. Each page was fetched and its evidence found (`node check.mjs --stage 16`, `verified-stage16.json`). One has a date: the Wharton Global High School Investment Competition's last closing date (11 September 2026, `last_deadline`), read on its page; the rest are self-paced.
- Tried and dropped (not added): Khan Academy pages (rendered by JavaScript, evidence not in the HTML), Open Yale Courses (403 to our client, though older rows were checked with a browser User-Agent), several Coursera and MIT OCW pages (404), Royal Economic Society, Conrad Challenge and THIMUN (TLS errors on their side), APA TOPSS (evidence not found).
- **School activities: none imported.** Indus has not sent its clubs, CAS options and competitions yet. The template and importer are ready.

## Tests

- Unit (`apps/web/lib/seed-import.test.ts`, fetch mocked, no network): 13 tests. Both importers give byte-identical SQL for the same CSV; upserts use the natural keys and skip unchanged rows; a dead link (404), a failed fetch, missing evidence, a figure not in its evidence, a missing year, an unknown field or subject, a date without a page, and a date not in the evidence are all rejected; rejected facts never reach the SQL.
- Full unit suite: 395 of 395 at the first commit (35 files); tsc and lint clean.
- Second apply on dev: a fixture school row (`16e Fixture Club`) was upserted twice with the generated SQL. The first insert returned one row, the second returned none (nothing written). The fixture was deleted afterwards.
- `get_advisors` (security): nothing from 0075–0078 (indexes, a CHECK and data only). The existing warnings are about other agents' and older functions.
- No integration or E2E spec of my own (no screen). Two existing specs hard-coded 30 universities (`universities.spec.ts`, `stage15.spec.ts` B7); they now read the profile count from the database. Not run by me: Phase 2 runs them.

## Open items and risks

- **Recommendations will change.** 53 new profiles, most with few facts, now enter the fit engine. Unknown inputs score 0.5 (neutral), so a sparse university can land mid-table, and a US one with no admit rate is always Reach. Phase 2 should watch the demo and soak for changed recommendation lists.
- The list page shows "Not yet verified" on many new cards. That is the rule (a null beats a guess), but it looks thin until course-level facts are added.
- Needs Indus: the list of universities students applied to (template `packages/db/seed/universities/template.csv`), and the clubs, CAS options and competitions (template `packages/db/seed/opportunities/school-template.csv`).
- Spot-check before relying on: Duke's founded year is 1924 "as Duke University"; Purdue's enrolment is the West Lafayette campus; UW's is all three campuses.

## Shared files edited

- `packages/ai/src/opportunity-types.ts` (`club` label, `SCHOOL_ONLY`), `packages/ai/src/discover-opportunities.ts` (refuses school-only types), `apps/web/lib/opportunity-view.ts` (re-export), `apps/web/components/opportunities/opportunity-controls.tsx` (discovery dropdown).
- `packages/db/seed/opportunities/check.mjs` (shared checker, `--stage`), `data.mjs` (Stage 16 block at the end).
- `tests/e2e/tests/universities.spec.ts`, `tests/e2e/tests/stage15.spec.ts` (count from the database).

## Fixtures

None kept. The one dev fixture (`16e Fixture Club`, organiser `Stage 16E Test`) was deleted after the idempotence check.
