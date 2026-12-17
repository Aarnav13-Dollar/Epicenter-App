# Stage 17 Agent B: funding-aware recommendations engine

Branch `stage-17-b`. Decision: `../os/wiki/decisions/2026-12-17-funding-aware-recommendations.md`. Weights: `docs/stage17/WEIGHTS.md`.

## Status

| Item | Status |
|---|---|
| 1. Student profile fields + RLS + bundle | Done (schema, data access, server action). UI is Phase 2. |
| 2. `scholarships`, `university_aid_policy`, `entrance_exams` | Done, applied on dev. Empty: Agent C fills them. |
| 3. Engine (SAT, prestige, career, eligibility-first funding, questions, labels, exams, no-profile report) | Done. |
| 3b. Wiring `recommendations.ts` and loaders | Done. |
| 4. `WEIGHTS.md` | Done (proposal, needs review). |
| 5. Unit tests + RLS integration test | Done (52 unit, 6 integration). |

## Schema (migrations applied to dev `nubnpqwmlhawibeoviap`)

| File | What |
|---|---|
| `0094_student_funding_profile.sql` | `student_profiles` + `citizenships text[] not null default '{}'`, `residency text`, `family_income_band text` (check: enum below), `prestige_priority text` (`low`/`medium`/`high`). Existing RLS unchanged: the student reads and edits their own row; their counsellor, head and admin can read and edit; **parents have no access** (no student_profiles policy, and no SECURITY DEFINER function exposes the whole row). |
| `0095_scholarships.sql` | `public.scholarships`, exactly the agreed contract. RLS: `select` for `authenticated`; no write policies (service role only); anon revoked. |
| `0096_university_aid_policy.sql` | `public.university_aid_policy`, exactly the agreed contract, plus a check that a non-null boolean has its source URL and evidence. Same RLS as above. |
| `0097_university_entrance_exams.sql` | `university_profiles.entrance_exams jsonb not null default '[]'` (must be an array): `[{exam, required_for, source_url, evidence, checked_on}]`. |
| `0098_scholarship_destinations.sql` | Extra nullable `scholarships.destination_countries text[]`: for external schemes (`university_id` null), the countries where the award can be used. Null = not stated → the scheme is listed once as an external route, never against every university. |

Note: because of parallel MCP calls, dev recorded 0094 and 0096 before 0095 (versions `…120857`, `…120858`, then 0095, 0097, 0098). The three are independent, so the end state matches the files.

**Career goal** has no new column: the existing `career_interest` *is* the career goal (one fact, one column). The server action accepts it as `career_goal`.

**SAT/ACT** stay in `student_profiles.test_scores` under keys `SAT` and `ACT` (Stage 11). `testScore()` never reads `PSAT` or section keys.

### Vocabulary

- **Citizenships** (profile and scholarship arrays): country names exactly as `universities.country` (`"India"`, `"United States"`, `"United Kingdom"` …) plus the statuses `"US green card"`, `"UK settled status"`, `"OCI"`. Empty array = unknown. Matching is exact (case-insensitive): a scheme open to green card holders must list `"US green card"`.
- **Residency**: one country name. Null = unknown.
- **Income band** (`IncomeBand`, `INCOME_BANDS` in `@epicenter/ai`; annual household income, USD-equivalent, INR shown in labels):
  `under_10k`, `10k_30k`, `30k_60k`, `60k_100k`, `100k_200k`, `over_200k`, `prefer_not_to_say`. Null = not answered (the engine asks); `prefer_not_to_say` is respected: never asked again, and income-capped schemes are not attached.
- **Prestige**: `low` | `medium` | `high`; null = not answered (no extra weight).

## Engine API (`@epicenter/ai`)

### Inputs

`FitStudent` gains **optional** fields (leave them out and scores are identical to Stage 16):

```ts
sat?: number | null; act?: number | null;
testsOnRecord?: string[];               // test_scores keys, for entrance exams
prestigePriority?: "low" | "medium" | "high" | null;
careerGoal?: string | null;             // career_interest
aidNeeded?: boolean;                    // student_priorities.financial_aid_needed — funding is only assessed when true
citizenships?: string[] | null; residency?: string | null; familyIncomeBand?: IncomeBand | null;
gender?: string | null;                 // not collected; gender-restricted schemes never attach while unknown
today?: string;                         // YYYY-MM-DD, skips scholarships past their deadline
```

In the app, `toFitStudent(bundle, ai?, today?)` (`apps/web/lib/recommendations.ts`) builds all of them from `StudentContextBundle` (whose `profile` now carries `citizenships`, `residency`, `family_income_band`, `prestige_priority`). The funding answers are **stripped from `contextToText`**, so Gemini never sees them.

`FitUniversity` gains optional `name`, `schoolType`, `satTotalRange`, `actCompositeRange` (`{min,max}`), `aidPolicy: AidPolicy | null`, `fundingSchemes: Scholarship[]`, `entranceExams: EntranceExam[]`, `internships`, `outcomeMajors`. In the app, build it with:

```ts
const views = await loadUniversities(supabase);
const ref = await loadFundingReference(supabase);         // aid policies + scholarships, cached like universities
const unis = views.map((u) => toFitUniversity(u, ref));   // apps/web/lib/university-data.ts
```

(Field names were chosen so passing a `UniversityView` straight in, as the Stage 16 eval adapter does, still type-checks and simply has no funding data.)

### Calls

```ts
recommend(student, unis, { mode?: RankMode, externalSchemes?: Scholarship[], requested?: string[] }): Recommendation
// { results: FitResult[]            ranked (rankFits)
//   fundingNotes: FundingNote[]     [{ university, universityId, route, kind, qualifiesBecause, sourceUrl }]
//   questions: FundingQuestion[]    [{ key: "citizenship" | "family_income" | "residency", text }]
//   externalRoutes: FundingRoute[]  external schemes with no stated destination the student qualifies for
//   noProfile: string[] }           requested names with no profile: reported, never invented
scoreUniversityFit(student, uni)   // per university, as before
checkScholarship(facts, scheme, { today })  // one scheme: { ok, because, failed, ask, unconfirmed }
```

Each `FitResult` now also carries `label` (`"Reach" | "Target" | "Safety" | "Reach with funding" | "Target with funding" | "Safety with funding"`), `funding: FundingRoute[]` (`{kind, route, qualifiesBecause: string[], sourceUrl, scholarshipId?, amountText?, deadline?, deadlineText?}`), `fundingQuestions`, `fundingNotAttached` (counsellor detail: why a route in the data wasn't attached), `missingExams`, `likely`.

`computeRun` stores `run.funding = { notes, questions, external }` (also in `recommendation_runs.basis.funding`); the context hash version moved to 7 so old cached runs recompute.

Question texts (`FUNDING_QUESTIONS`):
- citizenship: "Which citizenships do you hold? For example, do you hold a US or UK passport or a green card?"
- family_income: "Roughly what is your family's yearly income, and what can your family afford each year? You can choose not to say."
- residency: "Which country do you live in at the moment?"

A question is returned only when answering it could unlock a route (nothing else already fails). Showing a route to an ineligible student is prevented structurally: a route is pushed only when `failed`, `ask` and `unconfirmed` are all empty, and university-tied routes also need the academic "aid follows admission" check.

### Routes

`domestic_full_need` (US university, US citizen or green card, verified `meets_full_need_domestic`), `international_full_need` (verified need-blind **and** meets-full-need for internationals, student not domestic there), `low_public_tuition` (public, verified international tuition ≤ $10k), `scholarship` (every criterion passes: IB/SAT minimum, citizenship allowed/excluded, residency, income cap, subject, gender, region, deadline).

### For the eval adapter (Phase 2)

Map `sat → sat`, `prestige` ("not important"/"somewhat"/"very important" → `low`/`medium`/`high`), `scholarship_needed → aidNeeded`, `career_goal → careerGoal`, `citizenships → citizenships`, `family_income_band` to an `IncomeBand` (or null when unknown), load `loadFundingReference` + `toFitUniversity`, call `recommend(...)`, and return `funding_notes` keyed by candidate name from `fundingNotes`, `questions` from `questions.map(q => q.text)`. The mapping of the eval's own income words (`"low"`, `"not needed"`) is the adapter's call.

### Server action

`updateFundingProfile(prev, formData)` (`apps/web/lib/actions/funding-profile.ts`): the signed-in student's own row only. Form fields `citizenships` (repeatable), `residency`, `family_income_band`, `prestige_priority`, `career_goal`. Absent field = unchanged, empty = cleared. Parsing/validation in `parseFundingProfile` (`apps/web/lib/funding-profile.ts`). Only the field names go into the event log.

## Tests

- `apps/web/lib/funding.test.ts`: 52 cases: every scheme criterion passing and failing, unknown → question (never a route), "rather not say" respected, INR caps, dual-citizen exclusion, OCI/green card, deadline, each institutional route and its negatives, aid follows admission, budget penalty removal, labels, SAT/ACT/prestige/career/exam effects, `recommend()` notes/questions/noProfile/external, profile plumbing. Full web suite: 586 passing. Existing Stage 12–16 engine tests unchanged and passing.
- `tests/integration/test/stage17b.test.ts` (dev Supabase, RLS fixtures only, restores the profile afterwards): student saves and reads own answers; counsellor sees them; other counsellor, other student and parent see nothing; check constraints; reference tables readable by signed-in roles, not writable by student/counsellor, not readable signed out. 6/6 passing.
- Typecheck: `apps/web`, `packages/ai`, `tests/integration` clean. `packages/notify` and `tests/e2e` fail on pre-existing errors in files this branch doesn't touch.

## Eval (measured, `--no-record`)

- Stage 16 adapter, unchanged: 0.5886 before and after (it passes none of the new fields).
- A scratch adapter passing the new fields (not committed): 0.5907; funding coverage 0, because the funding tables were still empty on dev when measured (Agent C). Weights were not tuned to the eval.

## Blocked / open

- None blocked.
- Open: gender isn't collected, so gender-restricted schemes never attach. Home-fee status (UK citizens / settled status at UK universities) isn't a route yet: it needs verified home tuition. External schemes need `destination_countries` from Agent C to attach to universities. The reference cache (10 min) and run hash don't change when Agent C adds data, so a cached run can lag new data until the student's context changes or the cache expires.
