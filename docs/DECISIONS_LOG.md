# Decisions log

## Stage 12 (29 November 2026)

### Scope and environment
- **PO-approved scope additions**, not in the v3 storyboards: Universities tab and recommendation engine, voice meeting notes, Alumni Network.
- **Database:** all work targets `nubnpqwmlhawibeoviap`. The PO confirmed it is dev/demo and approved migrations 0016 and 0017 plus the seed, after a permission check stopped the first attempt. Open question: whether `epicenter-architecture.vercel.app` reads this same database.
- **0017 is not purely additive.** Postgres cannot widen a CHECK in place, so it drops and recreates `ai_action_log_feature_check`. No rows change.
- **Gemini key:** the PO is unsure whether it is paid tier. Only fictional demo students were sent to it. Do not run these features on real students until a paid-tier key is confirmed.

### Universities and recommendations
- **"Fit", not "Chance".** Deliberate deviation from the reference: no admission probabilities for minors. The PO can revisit.
- **A null beats a guess.** Only figures confirmed on an official page are stored, each with a URL and year. Several sites refused automated fetches; those were not worked around, so many fields read "Not yet verified". Some figures come from official-domain search extracts rather than a full page read, and "computed" admit rates are admitted divided by applicants. Spot-check before relying on them.
- City, setting and public/private are our classifications and are labelled so.
- **"Safety" needs a published IB requirement.** QS rank alone caps at Target; a US university with no verified admit rate is always Reach.
- **Private notes:** a student run reads shared notes only, enforced by RLS, by an explicit filter, and by separate cache rows per audience. Staff cannot write a student's row.
- What the student recorded about themselves wins; AI extraction only fills gaps.
- **Works without AI.** If Gemini fails, scoring still runs and the page says notes were not read.
- AI phrasing is discarded if it adds a number or mentions admission odds.
- Essay text is not read: drafts exist only as uploaded files, with no stored text.
- The shortlist page used to say priorities are "never used to auto-match universities". That stopped being true, so the copy changed.
- Coarse FX rates in `FIT_CONFIG` compare tuition tiers only and are never displayed.
- **Zod** added to `packages/ai` for output validation.

### Defects found on the way
- **Fixed:** the university combobox could not take focus inside a dialog (23 Nov defect 1). Its popover now renders inside the dialog.
- **Ruled out:** disabling Sentry `autoInstrumentServerFunctions` did not fix the production server-action hang (defect 2); reverted. New Stage 12 controls avoid transitions, which sidesteps it. Older forms still have it, so demo from `pnpm dev`.
- **Pre-existing, not fixed, needs attention before real students:** `handle_new_user` copies `role` from sign-up metadata, so a self-registered account may be able to claim a staff role. Verify and close this.

### Voice meeting notes
- **Audio is never stored**, not even the permitted 24 hours: it lives in the request's memory only. Transcripts are shown in the composer and never saved. Students can read every column of a shared note, so a transcript in `raw_text` would have leaked the conversation.
- The AI audit row holds counts only, for the same reason.
- Sensitive points are kept out of the note body and flip the default to Counsellor only. The counsellor can add them explicitly.
- Consent is confirmed before the first recording for a note and stored on it.
- Hold-to-dictate asks for no consent: it is the counsellor dictating.
- Recordings stop at 45 minutes at 12 kbps, about 4 MB, under Vercel's request limit, so no chunking was needed. A failed request keeps the recording for retry.

### Test environment
- Long hangs during the 29 November runs (HTTP/2 stream timeouts, 1,000 s compiles) were the laptop idle-sleeping on battery, confirmed against `pmset -g log`. An earlier note here blaming Node 26 was wrong. Run long suites, and the demo, plugged in or under `caffeinate -i`.

### Alumni Network
- **Alumni are counsellor-managed profiles, not logins.** A real alumni role would put adults in contact with minors and needs its own RLS design. `claimed_by` is reserved for it. Follow-up.
- Buddy requests always go to the counsellor. No student update policy exists, so a student cannot approve one. There is no messaging and no student contact detail.
- A database constraint stops any demo profile carrying a LinkedIn link.
- Counsellors are notified by a trigger, since RLS rightly stops students writing to another user's notifications.
- 1 real and 30 fictional profiles; 21 of the 30 (70%) are open to mentoring. Fictional alumni courses were chosen to be plausible and are not all on the verified course lists.
- Skipped: the Opportunities stretch tab.

## Stage 12B (30 November 2026)

### A. University detail page
- References: `University Detail Ref 1` to `4`. Composition followed; Doctrine palette, Satoshi, Stage 10 glass for the selected tab. No campus photo, logo or mascot.
- **Database:** `nubnpqwmlhawibeoviap`, confirmed dev/demo by the PO on 29 Nov. 0022 only adds nullable or defaulted columns; 0023 fills verified values.
- **Missing data hides its section, card or whole tab.** The list page still shows "Not yet verified" so the cards stay aligned.
- **Engine fix (Stage 12 defect):** an IB requirement now counts only for a course matching the student's major. Dhruv's Warwick "Safety" compared a Computer Science applicant with the Economics offer (38); Warwick CS is 39 with 7,6,6, so it is now Target. Cached runs recompute.
- **Summary card:** Gemini's quota was exhausted (429), so the card shows a sentence assembled in code from verified fields, without the AI badge. `packages/db/seed/generate_university_summaries.mjs` produces the AI version for review later.
- **"Ask about this university" is hidden:** no student AI assistant exists in the codebase.
- **College Scorecard would not load** (JavaScript shell), so median salary, popular majors and Scorecard net price are empty. MIT's own published median net price is shown instead, with its exact meaning and the required caveat.
- **No ranking history** was verified, so "Ranking over time" is built but hidden everywhere. "Past years" shows only for Oxford (5 sourced years).
- Score bands have no curve. The axis starts part-way up, labelled, as in the reference. The student marker appears only where a composite range exists: MIT and Penn publish sections, so only ACT (MIT) and SAT composite (CMU) can carry it.
- Rupee figures use the RBI/FBIL reference rates of 27 Nov 2026 for USD, GBP and EUR. Other currencies show no conversion.
- LSE, Imperial and Cambridge living costs are the university's own monthly or weekly estimate; the basis is stated under each chart. Cambridge shows living costs only, because its international tuition is in a PDF that could not be read.
- "Private nonprofit" became "Private": nonprofit status was not sourced.
- "Featured courses" replaces "Flagship courses": they are a selection, not the university's own designation.

### B. Alumni Network redesign
- Directory and profile follow `University Detail Ref 1` and `Universities Ref 1` in structure. The title uses the yellow highlighter treatment, a PO-requested exception to "yellow is never a large background".
- `avatar_url` is nullable; everyone shows the silhouette until real photos exist.
- The request modal's topic and reason are stored together in `buddy_requests.reason` (500 characters), so the counsellor flow and its RLS are unchanged.
- Card text is on two lines so long university names don't wrap around a separator.
- A declined request can be made again, and the profile says so.
- "View university" shows only where a university profile exists.
- LinkedIn uses a plain "in" glyph: the icon library has no brand marks.

### Doctrine §56 check (both screens)
- Met: Satoshi and approved tokens, role shell, shared Dialog/Button/Card/StatusPill, one primary action, privacy wording, loading, empty, error, disabled and success states, keyboard focus, no horizontal overflow at 200% zoom, reduced motion, centred modal, references reopened after the first pass.
- Not done: an automated WCAG audit and a screen-reader pass.

## Stage 13 (30 November 2026)

### Scope and environment
- **PO-approved scope additions**, not in the v3 storyboards: Student Compass, Opportunities database and review queue, Profile Builder, Parent dashboard, and the `parent` and `epicenter_admin` roles.
- **Database:** `nubnpqwmlhawibeoviap`, confirmed as the dev/demo project before the first migration. It holds only fixture, demo and two personal test accounts. Still open from Stage 12: whether `epicenter-architecture.vercel.app` reads this same database. Its public bundle does not say.
- Migrations 0026 onwards. 0026 recreates two CHECK constraints (`users.role`, `ai_action_log.feature`); every existing value stays valid.

### 1. Student Compass
- **ICAR is not used.** Its licence is academic-only and its maintainers refuse commercial products. Replaced by original items, keys computed and proved by tests. See `docs/ASSESSMENT_LICENCES.md`.
- O*NET and IPIP are used whole and verbatim, because changing the O*NET instrument would trigger a validation-study condition.
- **Answer keys and scoring live in Postgres.** Keys have no read policy for anyone. A student cannot write a result, move the clock, or finish an attempt except through `complete_assessment()`.
- **Two separate AI runs.** The student version is generated from shared material only, so nothing private can leak by phrasing. Staff drafts are in a table students have no policy on. Release copies the reviewed version to a second table.
- The student never sees scores or conversation starters. Emotional stability is measured (the instrument is used whole) but shown to nobody: labelling a minor's mood is out of scope for this product.
- **Every AI claim cites evidence ids.** A claim is dropped if it cites nothing real, adds a number, misquotes the student, or reads as a verdict. The computed line replaces it, so the Compass also works with Gemini down.
- A "strength" must rest on a score or the student's words, and a theme must have been chosen at least half as often as the top one. Both rules were added after real Gemini output listed an IB prediction as a strength.
- **Bridges come from a curated map.** The first version linked any two fields sharing an interest letter, which offered Physics to a sociologist.
- Bridge fields feed the Universities engine as interests, at its existing small signals weight. They never replace the stated major. A student run uses only the released Compass.
- **Role checks now read `users.role`,** not auth metadata, which its owner can edit. Neither new role can be self-assigned, and a trigger refuses it to every API caller.
- **Still open (pre-existing):** anyone can register as counsellor, head or admin. Close this before real students.

### ⚠️ Launch blocker: the Gemini key is on the free tier
- A direct call on 30 November returned `generate_content_free_tier_requests, limit: 20`. The Stage 13 brief assumes the paid tier. **Until billing is enabled, do not send real student data to it, and do not show parents the consent screen's paid-tier sentence.** Only fictional students were sent.
- Every Stage 13 AI feature therefore has a computed, non-AI version, and shows the AI badge only when a model really wrote the text.

### 2. Opportunities
- **160 seeded, 20 per subject.** Each official page was fetched and the stated evidence text found on it (`packages/db/seed/opportunities/check.mjs`; fake dates, dead links and wrong titles were confirmed to fail). What this proves: the page is live and says the dated or eligibility facts listed as evidence. What it does not prove: that every field was read by a person. **Effort hours and "why it helps" notes are Epicenter's judgement.**
- 76 of 160 are online courses, nearly all free, concentrated in Economics, Business and Psychology, where few competitions are verifiably open to India. 16 had a dated deadline on 30 November, 16 show "next cycle expected", 36 have no published date and say so, 92 can start any time.
- India eligibility is null on 26 where the page does not say. Null shows as "Check India eligibility", never as yes.
- Excluded on verification: `wsdcdebate.org` (now a gambling site), several essay-prize pages that 404, and anything whose site refused to load. Facts first written from memory were audited, and five were corrected.
- **Schools:** the pilot is single-tenant, so a `schools` table with one row and `users.school_id` were added to make school scope enforceable in RLS. Users cannot change their own.
- The Epicenter admin cannot see school-scoped entries: those belong to the school.
- **Discovery** accepts only three fixed vocabulary values (validated), so a student's details cannot be in a query. An answer without search grounding is discarded. Built and unit-tested; **not yet run live, because the quota was exhausted.**
- Weekly discovery is not scheduled: there is no scheduler, and one would need a service-role key. Expiry runs on page load. It is never counted as verification.
- Link checks run server-side on links staff typed, so they allow only https on public addresses and re-check each redirect. A name that changes address between the check and the fetch is a small remaining gap, accepted for staff-only use.
- A dead link blocks approval. A site that refuses automated checks is left to the reviewer.

### 3. Profile Builder
- **Gate in the database:** no plan row and no accepted item without one finished assessment.
- **One plan per student, built only from the student bundle** (shared notes, released Compass), whoever triggers it. The counsellor sees exactly the student's plan.
- Gap levels are 0 to 3 from simple published rules: one point for an activity, one for leading or a result, one for two years. Expectations differ for UK, US and top-20 targets. Nothing on record is always a gap. These thresholds are our judgement and should be reviewed by counsellors.
- The subject line says "in your subject area", because one area covers history to law. Volunteering never claims to be about a subject.
- Only an official date is ever called a closing date. Others say "expected" or "aim to finish by". Anything closing after the student applies is left out.
- UCAS: 15 October and 13 January 2027 read on ucas.com. Later January dates are treated as expected. Common App early deadlines use 1 November.
- **Accepting** goes through `add_plan_item()`, which takes the title, link and deadline from the verified row, not from the saved plan, and creates a not-started task. Tick-then-confirm is unchanged.
- A student's entry is recalculated daily and when anything behind it changes. AI wording runs only on "Refresh the plan", to protect the quota, and is discarded if it adds a number.
- `student_profiles.grade` now allows 9 to 12.
- Monthly refresh and reports are on demand. There is no scheduler.

### 4. Parent dashboard
- **A parent has no policy on any student table.** Everything comes from `family_view()`, which checks role, link and current consent and returns only the permitted fields. Raw note text, AI wording, Compass details and meeting titles never leave the database for a parent. The student's preview calls the same function.
- Leaks found in review and closed before any screen used it (0031): a document row pointing at another student's file, and plan reasons that mention the Compass.
- **Verification of parenthood is the counsellor's invite** for the pilot, sent by the counsellor to an address the school holds. LMS-based verification is a later step and should come before wider use.
- Invites: 32 random bytes, only the hash stored, shown once, 14 days, one use, tied to the email. The page names no child. Sign-up with a token for a different email fails, and a role in the metadata is ignored.
- **Consent** is stored with parent, child, text version and time. A new text version needs a new agreement. Withdrawing closes access at once. Before consent a parent sees only the child's first name, so they know whom they are consenting for.
- The consent text states the paid-tier policy. **It is not true of today's key.** See the launch blocker above. A lawyer has not reviewed it.
- Notes gain `family`. Existing notes are untouched. Student-facing reads now use an allow-list, so an unknown level is private.
- Only the student can share or unshare a document. A counsellor cannot.
- The Compass summary for parents is off by default. Turning it on shows only the released opening lines.
- Task titles reach parents as deadlines. Counsellors should keep sensitive wording out of titles.
- Notifications are in-app. Deadline notices are created when the parent opens the page. **Follow-ups:** monthly email digest, LMS verification.
- `student_profiles` inserts are now restricted to students and the school admin: any account could previously create one for itself.

### Demo data
- Aniruddh, Saanvi and Dhruv have completed tests, a released Compass and a plan. Their answers were entered by SQL acting as each student, through the real scoring function. The Compass, plans and report were made in the app by the head-of-counselling fixture, since the demo passwords are not stored anywhere. **The quota was exhausted, so none of it is AI-written and no AI badge shows.** Rebuild the Compass and refresh the plan once billing is on.
- The "gaps and bridges" story is Aniruddh: stated Economics, strongest signals investigating and helping. His stated major was kept rather than changed to Sociology.
- A released Compass and plan are on the caseload of the demo counsellor. Two plan items are already accepted; the rest are left for the live demo.
- Writing the demo found rules worth fixing: a student who has submitted everything is no longer told to build a statement, a missing IB prediction is not a gap, research counts for more than taking part, and Grade 12 is offered only short things.

### Test results, 30 November
- Unit 192 of 192, RLS integration 47 of 47, types (except five errors in the Stage 12 alumni and voice specs, unchanged) and lint clean, production build succeeds.
- Playwright, 48 specs, serial: 40 passed first time. The 4 universities specs and 3 forms and lifecycle specs that failed or were blocked by dev-server cold compiles passed when re-run warm (the last with a longer timeout). **2 fail and 1 cannot run because Gemini's daily quota is spent:** AI clean-up, checklist extraction, handoff snapshot.
- A spent daily quota is no longer retried. It was adding about 4 s to every counsellor dashboard load.
- The E2E login helper clears cookies instead of racing a "Log out" button.
- Sentry's test route was triggered. Arrival was not confirmed: no Sentry tool in this session.

## Stage 14 (30 November 2026): performance and stability

### Environment
- Database: `nubnpqwmlhawibeoviap`, the confirmed dev/demo project. **It is in Singapore (ap-southeast-1).** From the UK a round trip is 193 to 322 ms, median 207 ms. Options, none taken: (a) keep it, and cut sequential trips, which is what this stage does; (b) a Mumbai project (ap-south-1) for Indian users, the likely best home for the pilot and for DPDP comfort; (c) London for a UK demo only. Moving means a new project, migration of auth users and storage, and new keys. **PO decision.**
- Production builds use `.next-demo`. A running `next dev` shares `.next` with any build, and each overwrites the other. Early Stage 14 and Stage 13 test builds deleted `.next` while the PO's own dev server on port 3000 was using it.
- "Run the full suite after every commit" needs about six minutes on a production server. Commits that touch only documents or the harness were not given their own run.

### The stuck-form bug (open since 23 November) is found and fixed
- **Symptom:** in production only, a server action or refresh succeeds but the screen never updates. "Saving…" for ever. Reproduced 10 of 10 on the Profile Builder.
- **Ruled out by experiment:** Node 22 and 26, Sentry's client (DSN removed at build time; the November test only unset it at runtime, where it is already baked in), `withSentryConfig`, the page fade, link prefetching, Next 15.5.29. All still stuck.
- **Narrowed:** removing the route's `loading.tsx` gave 0 of 5. Streams were traced and complete normally. React's root showed suspended lanes with nothing pinged. One unrelated state update freed it within about 50 ms, 6 of 6.
- **Cause:** a lost wake-up in the React canary that Next 15.5 bundles (19.2.0-canary-0bdb9206-20250818, identical in 15.5.20 and 15.5.29), when a transition re-renders through a Suspense boundary already on screen.
- **Fix:** `components/shared/transition-wake.tsx`. When a server response finishes, it makes one empty state update. 0 of 30 stuck. Next 16 carries a newer React and may fix it properly, but a major upgrade days before a presentation is the wrong risk. Reproduction: `tests/perf/stuck.mjs`.

### Auth
- Middleware and `getSessionUser()` use `getClaims()`: tokens here are ES256, so the signature and expiry are checked locally, with the Auth server as fallback. **Role still comes from `users.role` in Postgres on every request, and RLS is unchanged.** The one difference: a session revoked elsewhere is noticed when its token expires (up to an hour) rather than at once. The data API already behaves that way, so nothing becomes readable that was not before. Server actions still call `getUser()`.
- A middleware redirect now carries refreshed cookies. Before, a refresh that coincided with a redirect dropped the rotated token and signed the person out.
- Login goes straight to the right home, one redirect. Prefetching the dashboard before login is not possible: the server redirects it to /login until there is a session.
- **Cross-user cache leak closed.** Meeting prep was cached by a meeting id that came from the form, and its text can rest on counsellor-only notes. Another counsellor submitting that id could have received it. The key now includes who asked, which student, and a hash of what was read. Essay feedback is keyed by person too.

### Database and data
- 0032 rewrites all 140 policies mechanically so helpers run once per statement. **Proof it changed nothing:** every row each of ten accounts (all six roles) can read across 47 tables was hashed before and after: 470 views, 10,281 rows, 0 differences. 47 RLS integration tests pass.
- Cached in memory for ten minutes: university profiles and test definitions, whose RLS is `using (true)`. **Opportunities are not cached across users**, although the brief lists them: their RLS varies by role, school and what the school has hidden. They are shared within one request only.
- The expiry sweep runs once a day per process instead of on every page.
- The digest's facts (SQL) load with the page and fix the card's height; the wording streams in behind it.

### Bundle, fonts and smoothness
- The Sentry browser SDK loads when the page is idle. Errors before that are buffered and sent. Nothing is dropped from reporting; only the first moments of performance tracing are.
- `@epicenter/ui` is imported per component. Shared JS 189 to 105 kB.
- Satoshi is served from the app (`next/font/local`, weights 400, 500, 700; 600 uses 700 as before). The files are Fontshare's own. **TODO(PO):** confirm the ITF Free Font License covers your distribution before the repository is shared outside the team.
- Visual trade-offs, all where the blur was invisible or costly: no blur on the sidebars (nothing scrolls behind them), AI badges, tab pills and digest card; the page behind a modal is dimmed at 40% instead of blurred at 30%. Dialogs, the notification panel and popovers keep their glass.
- Dates use a fixed locale (en-GB) instead of the machine's, which differs between server and browser. The calendar renders in the browser only, since it lays out days in the viewer's time zone.

### Zero glitches
- **Confirm is deliberately not optimistic.** Complete is never shown before the server has recorded who confirmed it. Adding to a plan and dismissing a flag are optimistic, with rollback.
- Creates are idempotent: the same person sending the same thing within three seconds gets the first result (`lib/once.ts`, keyed by user, in memory, so per server process). Button handlers also hold a synchronous lock.
- Approving an opportunity leaves the card in place saying Approved. It used to vanish 0.6 s later and shift the list by 0.19.
- Two specs now wait for a database row instead of reading it in the same instant as the optimistic update; what they assert is unchanged. `opportunities.spec` follows the new Approved state.
- Error boundaries on every section, inside its shell. Secondary pieces (notifications, digest) fail alone.
- `tests/e2e/tests/demo.spec.ts` walks the whole demo as every role and fails on any console error or warning, page error, failed request, hydration message, or layout shift of 0.05. `net::ERR_ABORTED` is not counted: Chromium reports it for prefetches dropped by the next click and for consumed streams.

### Failure and demo hardening
- `useSafeActionState` replaces `useActionState` everywhere: a lost connection becomes an inline error, and a failed submit keeps the fields. Until hydration the plain server action is used, so early clicks and no-JavaScript login still work.
- A read that never reached the database now throws (`lib/supabase/unreachable.ts`) instead of rendering as empty. Status 0 only: permission results and query errors are unchanged. It patches the Supabase query builder, so re-run its unit test when upgrading supabase-js.
- Try again reloads the page. Next's `reset()` alone replayed the same failed server result.
- `useEarlyText`: text typed before hydration is kept. `early-typing.spec.ts` fails on the old build and passes on this one.
- `pnpm demo` builds without the browser Sentry beacon, after it returned 429s (console errors) during measurement. Normal builds still report; a test event was accepted on 1 December.
- Repeated stalls of `pnpm demo` were the laptop sleeping on battery (power log), not the app. The script now holds a full wake, and warns if it slept.
- **Not done:** task "Due in N days" uses each machine's own day, so it can differ between server and browser if they are in different time zones (not on one laptop). `once` is per process. If the connection drops, some buttons say "Please sign in again".
- Skill `/verify` was not run before the first Stage 14 commits. The Playwright suite ran per batch of work, so some adjacent commits share one run.

## Stage 15 (1 December 2026): PO feedback, student, counsellor, parent

### Scope and environment
- **PO-approved scope additions** (not in the v3 storyboards): everything in `../STAGE_15_FEEDBACK_ACTION_PLAN.md`, including University & life, the portrait, opportunity browsing and tracking, the Profile Plan PDF, student voice notes, achievements, AI roadmap drafts, Reports, Graduates Archive and the reduced parent view.
- **Database:** `nubnpqwmlhawibeoviap`, the URL in `.env.local` and in the Supabase connector, confirmed dev/demo by the PO on 29 November. Migrations 0033 to 0041. 0034, 0035 and 0038 recreate CHECK constraints (every existing value stays valid); 0035 replaces `add_plan_item`; 0041 drops two functions and a trigger and retires a consent text. Supabase asked for a confirmation on 0041; the first expired and the second was confirmed.
- Nothing was pushed. The PO's own uncommitted files (`CLAUDE.md`, `.mcp.json`, three E2E specs and others) were left alone and are in no commit.
- `/verify` was loaded before the first commits; its steps (types, lint, unit tests, build, diff scan) ran before every code commit.

### A. Student
- **A1:** students now see a result per attempt, which Stage 13 withheld. This is the PO's decision. Right or wrong is returned by `attempt_marks()`; the key never leaves the database. Emotional stability is still shown to nobody, and working style has no numbers.
- **A2:** IPIP items were read on ipip.ori.org, verbatim. Items about recklessness, danger and breaking rules were left out: wrong to ask a minor. Eight items are a subset, so they are a signal and never a scale score. Budget options are in pounds.
- **A3:** rules plan every sentence and cite its evidence; Gemini may reword one sentence at a time and must keep its "told" or "suggests" label. Told and measured are never mixed in a sentence. The family version is generated from the rules, in the third person, without story quotes, and leaves out any sentence the counsellor reworded.
- **A4:** reasons come from rules, so "because" works with Gemini off. Fields are read out of notes by pattern, with negation handled; it is approximate. Self-directed entries have no official page, so `source_url` may be null for those three types and for school entries. 24 self-directed and 3 events were added; each event's page was fetched and its evidence found. UCL, Oxford and British Academy event pages refused automated fetches and were not worked around. **Reading lists and project ideas are Epicenter's judgement.**
- Milestones: an existing one with the same season (and grade) wins, then one matching the area, otherwise a season milestone is made. A toast is bottom-centre and never takes focus, so it is not a modal.
- "Completed" on an opportunity is the student's own record. If it is on the roadmap it becomes pending review: the counsellor still confirms.
- **A5:** pdfkit, in our own process. **WOFF2 embeds as unreadable shapes without any error, which passed every test until the page was looked at**, so `fonts/pdf` holds lossless TTF copies of the same Satoshi files. The Satoshi licence question from Stage 14 now covers embedding in PDFs too. Approved copies are snapshots and can't be edited or deleted. Parents can't download one: their view is limited to four pages, so the counsellor or student shares it.
- **A6:** students record meetings only, for themselves, with consent. No dictation. Sensitive points stay out of the note and are listed once, unsaved. Saved as a shared `student_update`.
- **A7:** predicted grades per subject were added (`student_profiles.predicted_grades`), because "Economics HL predicted 6" had nowhere to live. Student and counsellor can both edit them.
- **A8, what was wrong:** notes reached the engine only through Gemini (quota spent), the Compass, activities and achievements never moved the score, and nothing ranked until a click that waited on the model. Now every input is deterministic, each result carries a trace (points with and without that input), and AI only words it afterwards. Weights changed to 34/24/28/14. Climate by country and the size cut-offs are our coarse classifications. **Coverage is limited by the data:** 25 of 30 universities are urban and most have no class-size figure, so some preferences can't separate them yet.

### B. Counsellor
- **B3:** completeness counts 17 things, not the previous 8, so percentages changed.
- **B5:** a database item still goes into the plan (as in Stage 13); a custom item goes straight to the roadmap. Saving to the school list is optional and only for that school.
- **B6:** rules draft at once; Gemini's version is offered beside it and never overwrites edits. A reason resting on counsellor-only material is never pre-filled for the student, and such tasks carry a lock label. **Remaining risk:** a model-written task title could echo a private note without citing it; the counsellor's approval is the wall.
- **Ghost-writing:** the rule is in every `generate()` call, requests are refused by pattern before any call, and output that reads like the work is dropped. "Clean up" refuses a pasted essay. The pattern check is a heuristic; the other two walls don't depend on it. Opportunity discovery calls Gemini directly and has no student data in it.
- **Background AI runs in route handlers, not server actions:** Next runs a page's actions one at a time, so a slow model call held up every later click.
- **B9:** letters of recommendation can never be shared with a student or parent (database constraint). Only sharing can change after upload; there is no delete.
- **B10:** a brief needs recorded consent (database constraint); withdrawing it puts the brief out of reach. The stored file itself is not deleted.

### C. Parent
- **Removed:** the plan, this month's priorities, deadlines, shortlist, applications and monthly reports, from the screen and from `family_view()`. Also the report and deadline notifications. Sharing a document is unchanged.
- **Assessment scores appear only after the counsellor releases the Compass**, although the brief lists them on the dashboard: the consent text has always said results need the counsellor. Interests and reasoning only. A newer Compass needs its own release.
- **New consent text 2026-12-v1**, because what parents see changed. Every parent is asked again. The demo parent's agreement was recorded by SQL (fictional). A lawyer has not reviewed it, and its paid-tier sentence is still not true of today's key.
- "Share with family" on a school report shows on the parent's Profile.

### Demo data
- Aniruddh, Saanvi and Dhruv: University & life answers, predicted grades and achievements (`packages/db/seed/stage15_demo.sql`), Compasses rebuilt and released by the head fixture. Aniruddh's IB total of 38 is new and fictional. Gemini's quota state means the wording is rules-written unless the AI badge shows.

### Test results, 1 December
- Unit 362 of 362, RLS integration 48 of 48, types (except the five known Stage 12 spec errors), lint and production build clean. Shared JS 105 kB, heaviest route 154 kB.
- Playwright full suite on a production build: **67 passed, 2 failed, 1 not run**, the same three as Stage 14: note clean-up, checklist extraction (serial, blocked by it), handoff snapshot. A direct call returned 429, free tier, 20 a day.
- **Because of that quota, no Stage 15 AI wording was seen live** (portrait rewording, roadmap tailoring, fit explanations). Their guards are unit-tested and the rules versions are what the tests and the demo show.
- `pnpm demo`: READY, 46 pages warmed. The demo counsellor and students were not warmed (their passwords aren't stored); the demo parent and admin were.
- Soak: 20 runs of the extended walk against that server, retries off. Result in PERFORMANCE.md.
- The walk found two defects before the soak, both fixed: a 0.73 layout shift when a roadmap draft appeared, and server actions queuing behind a background model call.
- Not done: page timings were not re-measured for the new screens, no screen-reader pass, no Sentry or Graphify check this stage.

## Launch film: animated platform shots (6 December 2026), branch `film-animated-shots`

Brief: `../LAUNCH_FILM_ANIMATED_SHOTS.md`. Dev-only, behind `NEXT_PUBLIC_FILM_MODE=1`. Nothing pushed.

### Phase 1 (lead agent)
- **Branch** from `stage-15-feedback` (latest Stage 15). The PO's uncommitted files (`CLAUDE.md`, `.mcp.json`, Build Runbook, three E2E specs, untracked notes and UI Inspiration images) carried over in the working tree and are in no film commit.
- **Step 0 server.** `pnpm demo` stops at NOT READY every time with the demo logins present: its warm-up opens `/counsellor/reports/<S13 test student>` as Lakshmi, who doesn't have that student, so the page has no heading and the wait times out (`scripts/demo.mjs`, the `DEMO` counsellor list reuses `ROLES.counsellor.routes`). Not fixed here (out of scope). The fingerprint check passed ("Build is up to date"), so the same `.next-demo` production build was served with `next start` on :3101, exactly as `pnpm demo` serves it. Port 3100 was already held by an earlier `pnpm demo` (4 December) and was left alone.
- **Screenshots** (`scripts/film/capture-reference.mjs`, 57 files, `film-out/reference/README.md`). Demo accounts are read only. Steps that write (Add to my plan, Request mentoring, Approve) ran as the published test accounts, because the Stage 15 demo script performs those same actions live on Aniruddh. The recording state used Chromium's fake microphone and was discarded, never sent to Gemini. Not captured: Aarnav's Graduates Archive entry (no Aarnav row in Lakshmi's archive) and the post-Approve state (the test counsellor had nothing awaiting review). The PNGs (67 MB) are git-ignored; only the README is committed.
- **No animation library.** Every scene is a pure function of `t` (ms) (`components/film/motion.ts`, `timeline.tsx`), so `window.__seek(ms)` is frame-exact and renders are deterministic. Framer Motion isn't in the repo; GSAP would add a second clock to pause.
- **CSS transitions and keyframes are disabled inside the film canvas** (`app/film/layout.tsx`): real components (Button, pulsing dots) would otherwise animate on wall time between frames.
- **Network:** the renderer aborts every request that isn't to the film server (and the Sentry tunnel), so no scene can make a network or AI call.
- **ffmpeg is not installed.** Installing `ffmpeg-static` as a dev dependency was refused by the session's permission check, and system packages are not installed silently (brief). `pnpm film:render` therefore prints `brew install ffmpeg`, keeps the PNG frames (`film-out/frames/`, opaque and alpha), and makes a review-only VP8 WebM in `film-out/preview/` with the minimal ffmpeg Playwright already ships. MP4 and ProRes 4444 need a real ffmpeg; re-running the render produces them.
- **02-voice-notes** (5.6 s, 0.5 s hold). Real `Card`, `Button`, `AiBadge` and lucide icons with the class strings of `AddUpdate`, `VoiceRecorder` and the Notes list item. `VoiceRecorder` itself needs `MediaRecorder` and a live `/api/voice` call, so its idle, recording and "Writing up your meeting…" states are reproduced markup for markup. Film additions, not in the app: the waveform and its melt into the text, rings on taps, and the text box growing to show the whole draft (the app's box is three rows and scrolls). The note text is in `draftToNote()`'s format (summary, Decisions, Next steps), written from Aniruddh's seeded 10 and 30 November meeting notes; no Gemini output exists for it. "Your Update" is capitalised because the list item's `capitalize` class does that in the app too. The 5.6 s length is over the brief's 3–5 s: it is the signature shot and carries three taps.
- **Scene 02 approved by the PO** (6 December). Afterwards the taps' rings were anchored in a layer of their own (`useAnchor`, frozen at the tap): in the approved render the first tap's rings were inside the "Record meeting" wrapper and faded out with it, so they barely showed.
- **Missing references built through the real UI** (PO request; `scripts/film/capture-missing.mjs`, Playwright rather than Claude in Chrome, because Chrome shares `localhost` cookies across ports and would have replaced a demo session open on :3100). Aarnav Agrawal (Indus 2026, UCL, Political Science; consent recorded in person, 6 December; no brief yet) **was added to Lakshmi's Graduates Archive in the demo database**, which was empty. The counsellor's "approve an AI draft" is the roadmap generator (Draft roadmap → Review and approve → Approve and add): drafted and approved on the test counsellor and test student, since the Stage 15 demo script does it live on Aniruddh. Drafting may have called Gemini in the background (the app's own behaviour); a second, unapproved draft was left on the test student by the phone pass. The counsellor Opportunities page has no Approve queue (that is the Epicenter admin's), so scene 09 uses the roadmap draft.
- **Logo** (`brand/logo/`, the PO's logo pack, committed by the PO on this branch in `b413ac1`). The mark is a radial burst of 192 tapered rays (96 long, 96 short) under one radial gradient. `scripts/film/extract-logo.mjs` extracts the real ray geometry into `components/film/brand/geometry.ts`, so `EpicenterMark`, `Lockup` and `Burst` animate the actual mark rather than a redrawing; `/film/brand-check` shows it matches `png/epicenter-mark-512.png`. The lockup's "Epicenter" is Satoshi 800 in the SVG; the app serves 400/500/700, so the film uses 700.
- **The logo is for brand moments only.** Taps first became logo bursts; the PO found them tacky, so taps are back to thin yellow rings and the mark appears only on the end card, the `t-ripple` wipe and the 16:9 frame. The skill says so.
- **`epicenter-motion` skill** (`.claude/skills/epicenter-motion/`: `SKILL.md` plus `references/patterns.md`), written with skill-creator from the brief and the approved scene. Skill-creator's test-prompt and review loop was not run: the PO asked for no questions except the scene-02 approval, and the brief's own test is Phase 2, where every remaining scene is built from the skill and the skill is updated with whatever was missing.
- Shared helpers added for Phase 2 so agents don't edit shared files: `useAnchor`, `Collapse` (moved out of scene 02), `explodeStage` / `explodeLayer`.
- **Verification before the Phase 1 commit:** types clean (apart from Next's stale generated route types for the new `/film` routes), lint clean, 362 of 362 unit tests, production build passes. In a build **without** `NEXT_PUBLIC_FILM_MODE`, `/film`, `/film/02-voice-notes` and `/film/brand-check` all answer 404 and `/login` 200. The `/film` code is in that build's route table but unreachable. `next build` added its dist folder's types to `apps/web/tsconfig.json`; that was reverted. Renders are deterministic: frames from two renders of the same code are byte-identical.

### Phase 2 (parallel agents) and Phase 3 (lead)
- **Worktrees** were created by hand (`git worktree add`, branches `film-agent-a`…`e` from `cc0462c`): the Agent tool's own worktree option failed because the session's root folder is not the repository (the repo is one level down).
- **All five agents stopped early** on the account's 5-hour usage limit. A to D had written no scene files; E had written all its clips. E's code was reviewed before use (its run ended before the safety check): clean, followed the skill. Committed on `film-agent-e` with one change (the ripple's two logo-burst waves removed, after the PO called repeated bursts tacky) and merged. The lead then built 01, 03–11 directly, in order, from the skill. The worktrees and agent branches were removed after the merge.
- **PO direction, 6 Dec:** scenes must hand from one feature to the next smoothly; ignore b-roll. Hence `components/film/sequence.tsx` and `/film/00-film`: the outgoing scene lifts, softens and clears in its last 0.5 s and the next scene's own entrance overlaps it by 250 ms. A crossfade was tried first and rejected: two dense UIs overlapping read as a double exposure. A camera that pans back during a swap left an empty frame in 09; the swap now keeps the camera still.
- **Framing per scene:** 01 reflows the desktop counsellor shell into 9:16 (sidebar + one column of Today, Awaiting your review, Overdue; the digest, calendar and plan-deadline cards are out of shot). 04 uses a 600 px column because at 390 px the app's Reach/Target pill overlaps the university name (**app bug, phone width, `universities-browser.tsx` card header**; not reproduced). 06's toast is lifted out of the bottom 20%. 08 and 09 put a paper veil behind dialogs instead of the app's 40% black dim (white-only film).
- **Data that isn't on screen in the app, and how it was filled:** 01's review list uses the titles exactly as truncated in the screenshot; the overdue items' titles are blank (rows stay closed). 06: the item lands in Aniruddh's existing "Profile Builder" milestone (where his Profile Builder items sit); the app's placement rule may choose another for this item. 07: both cards and the link ("Can grow out of your Extended Essay") are his real plan. 08: the request message is illustrative. 09: the reference draft belongs to the test student, so the film's draft is three tasks really on Aniruddh's roadmap under the generator's "Plan the next 3 months" prompt; its "Why" lines are illustrative, written from his seeded notes, and the window label and dates are composed. It is shown rules-built (no AI badge), as the app labels a draft without model wording. 11: the archive holds one graduate, Aarnav; the brief pages are placeholders (`BRIEF_PAGES`).
- **Real components mounted directly:** AttentionListCard, OverdueCard (01); Card, Button, AiBadge (02 and throughout); FitRing, Monogram, StatusPill (04, 05); OpportunityCard, TrackControl (06); AlumniCard, Avatar, LinkedInGlyph (08); CompassScores (10). **Rebuilt markup, class for class:** VoiceRecorder states, the AddUpdate card and the Notes list item (02), the counsellor sidebar (reads `usePathname`), CompassScores and Portrait in 03 (to time each bar and sentence), the university card and detail page, the toast, the roadmap rows, plan cards, the alumni profile hero and request dialog, the roadmap draft panel and its dialog, the family dashboard sections, the archive row and entry.
- **ffmpeg** was installed by the PO during Phase 2 (`/opt/homebrew/bin/ffmpeg`, libx264 and prores_ks present), so the final MP4 and ProRes 4444 files were rendered; the WebM review fallback was not needed.
- A Next dev-overlay badge ("1 Issue", left over from an edit mid-compile) appeared in one preview still. Film pages now hide `nextjs-portal`, and the console was checked clean on every scene.
- The skill was updated with the hand-off, the list of mountable components, the tap-anchor rule, the paper-veil and toast rules, cropping references, and building missing states from the demo student's own records.

### Phase 4: review of the PO's edit and the 30 fps pass (7 December 2026)

Input: the PO's edit `../Epicenter Launch Video.mov` (H.264 1080×1920, 30 fps, 2217 frames, 73.9 s, PCM 48 kHz). Read only; never modified.

- **Where the clips sit in the edit (measured by frame correlation):** `00-film` runs from 15.40 s (match 0.81–0.91 where the framing is the same) to the yellow wipe at 64.17 s; the old `end-card` starts at 70.067 s. Founder footage 0–15.4 and 64.9–70.1. Some product sections are scaled ~1.27× and cropped from the left in the edit, which made the already left-aligned scenes look more left-heavy.
- **Frame pacing findings:** no dropped frames; 3 isolated duplicate frames inside motion (15.37, 49.67, 55.83 s); single-frame pops at 23.33 (02: "Add an update" and composer parts fading in 160–180 ms), 39.10 and 40.07 (06: "Matching…" line and the toast appearing in one or two frames), 42.20 (06: the flying item vanishing 80 ms after landing), 72.53/72.63 (end card: tagline rising with a steep first frame). Cause: the clips were 60 fps with 80–180 ms fades; at 30 fps those are 2–5 frames.
- **Fixes:** renders now match the edit's 30 fps with 3-sample motion blur (180° shutter, `render.mjs --fps --blur`); the house `EASE.out` is softer on its first frames (`0.22, 0.61, 0.16, 1`); `DUR.enter` 700, stagger 60; every short fade in 02 and 06 lengthened to ≥ 220 ms and no element unmounts before its fade ends.
- **Centring (PO: "too left sided… center it and scale it properly"):** scenes were left-aligned for the Reels right-hand safe zone. Each scene now exports a content box and is wrapped in `Reframe` (centred on x 540 / y 880, scaled to ≤ 920 × 1500 px, never shrunk, ≤ 1.3×). The right 15% safe-zone rule is dropped for the UI; the bottom 20% still holds for captions. 06's toast is laid out in frame coordinates (`unframe`) and moved to y 1450 to clear the larger card (its lower edge now sits ~20 px into the bottom band: accepted, it is transient).
- **SFX:** synthesised in `scripts/film/sfx.py` (numpy; no samples, nothing downloaded). 33 cues placed from the scenes' `T` beats + the measured offsets, snapped to the edit's frames. Stem integrated loudness −38.5 LUFS against the edit's −23.6 LUFS; the edit's music and voice are untouched (the preview adds the stem at −3 dB on top).
- **end-card-v2** uses `brand/logo/epicenter-mark.svg` itself, served unchanged by the dev-only route `app/film/asset/[name]` (404 unless `NEXT_PUBLIC_FILM_MODE=1`; allow-list of one file), revealed through a sector mask. Tagline per the brief: "Built by an Indus Student. For every Indus student." (the old card's "Built at Indus." is kept in `end-card`). `00-film` now ends on v2.
- **Typography cards** `type-01…05` with the brief's five lines; highlight words chosen as the line's turn ("not care.", "Remembered.", "great at.", "the IB.", "Counsellors decide.").
- **Not done, deliberately:** the 55 s `cut-55` / scratch-VO track is superseded by the PO's own edit (they asked for no voiceover and no fixed length). Its files stay uncommitted; the founder captions in the edit are the PO's and were reviewed, not changed.

## Demo Day Pitch Video: 16:9 film (7 December 2026), branch `film-animated-shots`

Brief: `../DEMO_DAY_PITCH_VIDEO.md` plus the storyboard canvas. Seventeen new `dd-*` scenes at 1920×1080. The vertical scenes and their registry entries are unchanged. Nothing pushed; renders and audio are git-ignored.

- **Scene 14 re-scoped with the PO.** The Graduates Archive has no class filter and no applications/outcomes view, and it holds one graduate. The scene shows the real list and Aarnav's record (Class of 2026 · Political Science · UCL, "No Graduate Brief yet" shown truthfully). The 2024/2025/2026 file tabs are a title graphic only.
- **App labels over the shot sheet (PO-approved):** "Find my best matches" in place of "Recommended" (12), "Request mentoring" in place of "Connect" (13), "Awaiting your review" in place of "Pending review" (09).
- **Film-only counsellor name.** The seed's counsellor is shown as "Juniper Rao" (`components/film/dd/cast.ts`); the seed is untouched. A teacher name in seed task text ("Ms Dsouza") becomes "Ms Rivera". Captures swap the names before first paint.
- **Palette over fidelity.** The app's pastel card tints (pink digest, blue/red attention cards, pale-yellow calendar), the red notification count and green "Complete"/consent pills are drawn white/black/yellow in the dd scenes, with layouts unchanged. The brief allows white, black and #EDC001 only.
- **Illustrative data, marked in each `data.ts`:** two meetings on 09's Today card (the real card is empty, and the VO says "today's meetings"); 10's clean-up draft (fixed text in the app's draft format, written from seed notes, no Gemini call); 11's evidence file and thumbnail; 13's mentoring-request reason.
- **No LinkedIn** anywhere in the dd scenes (`linkedin_url` null; captures hide the links).
- **Scene 01:** the brief asks for the "Tower Bridge intro", but no such shot exists in `Epicenter Launch Video.mov` (or the other films in the folder). The film opens at UCL. 01 uses the launch film's opening sentence (0–7.6 s, cut on the breath) as a centred portrait panel on #FDFDFD with a 4% push and its own audio. The source is read only.
- **Timings are placeholders** (`film-out/demo-day/vo-timings.json`, `status: placeholder`) until `../Demo Day VO/` has takes. Re-time with `node scripts/film/dd-timings.mjs --real --model=<ggml-small.en.bin>`, re-render the dd scenes, re-run `dd-assemble.py`. No scene code changes.
- **Known pacing limits (placeholder timings):** 10's Save lands at about 10.3 s, after the VO's "save", and the saved badge holds about 0.8 s rather than 2 s. Fitting the whole workflow in the brief's fixed 12 s leaves no more. In 12, the underlines wait until the reasons are on screen (from 8.4 s).

### Demo Day v2: real voiceover (7 December 2026)

- **Takes:** `../VO Demo Day/1.m4a … 16.0.m4a` (`../VO updated/` doesn't exist). Take N belongs to scene N+1. The voice is used as delivered: decoded (44.1 → 48 kHz) and trimmed only at its silent edges. No EQ, compression, normalisation, noise reduction or gain. There is no music file, so the mix is voice plus SFX.
- **Timings:** whisper.cpp `small.en` locally, with a vocabulary prompt, then each word start snapped to the take's own speech onsets (±140 ms). Corrected mishearings: take 1 "alumnu" → "alumnus"; take 10 "takes" → "ticks", "in the mail chains" → "and email chains".
- **Lengths:** 01 is v1's first 8 s, unchanged. 02/03/16 = take + 0.8 s; 17 = take + 2 s; 04–07 = take + 0.6 s; 08 = take + 1.5 s. 09–15 keep their lengths, except 12, which grows to 13.73 s because its take is 13.2 s. Total 2:33.67.
- **On-screen text follows the voice:** 02 "Today I am at UCL."; 03 "This is what I've heard."; 04 "200–300" / "students for one counselling team. Notes on paper." / "Students repeat their story, every single meeting." (never "per counsellor"); 05 tags stand in for "many workspaces"; 06 "One aspect." in place of "Interest"; 12 title "Recommendations, completely AI-native."; 14 "Nothing is lost.".
- **Scene 14** is a film-only Graduates Archive record (invented content, the real page's shell and components): Class of 2026 · Indus International School Bangalore, UCL · Politics, six applications (UCL accepted), four milestones, one shared note. It shows no IB score, EE/TOK, mentor, subjects or empty state, and nothing was written to the database.
- **Placement limits:** 10's take is 4.6 s, so the Students grid and Overview scroll are cut and Save happens after the line, in silence. 12's grade/interest/goal/context underlines land on the app's "Based on:" line, because UCL can't be open by "grades" at a human pace. 15 has no "No more lost emails" line in the take.

## Stage 16 (16 December 2026): pilot features, items 2–12

Brief: `../STAGE_16_PILOT_FEATURES.md`. Dev/demo database `nubnpqwmlhawibeoviap` only. Nothing pushed. The PO's uncommitted files (`CLAUDE.md`, `.mcp.json`, Build Runbook, `apps/web/tsconfig.json`, three E2E specs, untracked notes, UI Inspiration images, `cut-55`) are in no Stage 16 commit.

### Phase 0: foundation (item 7 and the event pipeline), branch `stage-16-foundation`
- **Base:** branched from `film-animated-shots` (5d72efe), the newest code: it holds the Graduates Archive record and demo data that `main` (92 commits behind) lacks.
- **Migrations 0050–0054**, applied on dev in order. 0050 `academic_years` + `student_enrolments` (one current year, enforced by a partial unique index); 0051 year columns, `student_grades`, `student_activities`; 0052 `student_events` + `student_scores`; 0053 rollover + discard; 0054 `student_journey()`.
- **Current year is `2026-27`, 1 Aug 2026 – 30 Jun 2027.** The dates are our assumption for Indus; the school should confirm them. Labels follow the existing `student_reports.academic_year` format (`2026-27`).
- **Enrolments follow the profile.** A trigger on `student_profiles` (grade, counsellor) keeps the current enrolment in step, so onboarding, edit profile and reassignment needed no change. `section` is new and empty everywhere; staff can set it (RLS `se_update`), nothing in the UI does yet.
- **Year columns default by trigger** (`default_academic_year()`): any insert without a year lands in the current one, so no existing writer had to change. Backfill put every existing milestone, task and achievement in 2026-27; school reports were matched on their text label.
- **"Grades" had no table.** Predicted grades live on the profile as JSON and stay there. `student_grades` is new: subject, level, term, grade, `source` (`manual`, `transcript`, `lms`). **LMS rows can't be written, changed or deleted by any signed-in user** (RLS); only the sync (service role) writes them, so they always win.
- **Activities had no table.** `student_activities` is the structured, year-scoped successor to `student_profiles.extracurriculars`; 0051 copied the 43 JSON entries in (`source = 'onboarding'`). The JSON stays and is still what My Profile edits until Agent B moves the readers; completeness counts whichever is larger.
- **Rollover** is one SECURITY DEFINER function, `academic_year_rollover(label, start, end, commit, only)`, that re-checks the role (admin or head). `commit = false` is the dry run and writes nothing. A full run opens the year, promotes Grade 9–11 enrolments, marks Grade 12 `graduated`, adds each leaver to the Graduates Archive (no consent: staff record it later, as today; university and course from an accepted offer when there is one), records `promoted`/`graduated` events, closes the old year and updates profile grades. **Leavers keep their account and stay at Grade 12**; whether to deactivate them is an open question for the school.
- **Testing a rollover without moving the demo students.** `only` limits a run to named students and never changes the current year. `academic_year_discard(label)` undoes such a run before the year is ever current (enrolments back to active, grades restored, archive rows without consent removed). Tests use two new fixtures, `s16-rollover-g11/g12@epicenter-test.dev` (`packages/db/tests/seed_stage16_fixtures.sql`) on rls-counsellor2's caseload. The UI path is tested as a dry run plus Cancel; the committed move is the same function, scoped.
- **The page** is `/counsellor/team/academic-year`, linked from Team (head) and from the sidebar for an administrator (who has no Team page). Preview first, then a centred confirmation listing every move.
- **Journey** is a card at the foot of My Profile and the counsellor Overview, Grade 9 → 12, read through `student_journey()` (SECURITY INVOKER, so RLS applies). Grades not on record show "Not recorded on Epicenter".
- **Event pipeline.** `recordStudentEvent(type, studentId, payload, { db?, wait? })` in `apps/web/lib/student-events.ts`. Insert through the caller's RLS client (append-only: no update or delete policy), then a 400 ms per-student debounce re-scores completeness, Compass inputs (a hash per audience; `compass_inputs_changed_at` marks a change) and university matches (`computeRun(..., { ai: false })`, which refreshes the `recommendation_runs` cache) into `student_scores`. No AI. Event types and the scores each moves are in `lib/student-event-plan.ts`; an unknown type re-scores everything. Existing profile, subject, test-score, achievement and predicted-grade saves now record events.
- **Debounce is per server process** (like `once()`); on Vercel the recompute is kept alive with `after()`. Two servers could each recompute once; the result is the same because it is deterministic.
- **Playwright** now takes `E2E_PORT` and `E2E_DIST_DIR` so parallel worktrees don't reuse each other's server (3100 and 3101 were held by older servers and were left alone).
- **AI feature flag** (`aiEnabled(feature)` in `packages/ai/src/client.ts`). The four Stage 16 AI features (`transcript_extraction`, `student_chat`, `roadmap_request`, `parent_report`) are **off unless named in `AI_FEATURES`** (or `AI_FEATURES=all`); older features keep their behaviour. `EPICENTER_AI=off` makes `generate()` throw before any network call; Playwright's server and Vitest both run that way, so no test can spend the free-tier quota. The `ai_action_log` feature CHECK gained the four names once, in 0054, so parallel branches never recreate it against each other.
- Tests: unit 382/382 (20 new), integration `stage16-foundation` 12/12, E2E `academic-year.spec.ts` 3/3.

### Phase 1 (six agents in worktrees) and Phase 2 (merge)
Full per-agent notes: `docs/stage16/AGENT_A.md` … `AGENT_F.md`. Every agent was cut off once by the account's 5-hour usage limit and resumed from its saved state. Merged in order A, B, C, D, E, F into `stage-16-foundation`.

- **Migrations on dev:** 0050–0058, 0060–0061, 0065–0068, 0070–0071, 0075–0078, 0080–0084 (0059, 0062–0064, 0069, 0072–0074, 0079 unused). They were applied as each agent finished, so `schema_migrations` lists them interleaved, not in number order; each depends only on Phase 0, so the end state is the same. A clean replay in order on a fresh database was not run.
- **A, documents (items 2, 3):** files go browser → private bucket, then the server checks the stored bytes (magic bytes, 15 MB) before recording them, because Vercel caps request bodies at 4.5 MB. Staff-uploaded recommendation letters are never visible to student or parent, and that category can never be released to a family. Transcript reading uses `unpdf` (new dependency) first; Gemini only as a flagged fallback. Drafts only reach `student_grades` on confirm; LMS grades win. **Limit:** withdrawing a family release hides rows at once, but storage may serve a file to that parent for about a minute, and a signed link lasts up to 15 minutes.
- **B, activities (items 4, 5):** `student_activities` is the only record; the JSON `extracurriculars` column is frozen (no reader or writer). A counsellor's confirm creates exactly one profile entry; reopen or delete removes it. Admin/planning tasks (SAT registration, UCAS, personal statements) don't become entries. 0061 closes an older hole: a student could move their own confirmed task out of complete. A new Reopen button exists for confirmed tasks.
- **C, roadmaps (items 6, 8):** templates are shared and archived, never deleted; due dates are days from assignment. "Class" = the year the student finishes Grade 12. Overlap = same normalised title and same milestone or category; overlapping tasks are left out by default. Undo once, within 24 h, keeping any task already started or submitted; it can't reach copies for a student reassigned in that window. A student's request stores only the goal (essay guard first); the draft is built when the counsellor opens the roadmap, and only approval writes tasks.
- **D, Ask Epicenter (item 9):** 30 questions per student per day (database trigger). Rules route and retrieve through the student's own RLS client; Gemini only rewords and is post-checked against the records. Distress messages get a fixed reply with the support card, no AI, never rate-limited, and flag the conversation; the counsellor sees flagged conversations only. **The school support contact is a placeholder** (`apps/web/lib/ask/support-contact.ts`); the helplines (112, Tele-MANAS 14416) and the detection patterns need the school's safeguarding lead. Students can't delete chats; nobody can unflag. On phones the tab is reachable only by URL (the student shell has no phone menu, already true).
- **E, data (items 10, 11):** 53 new university profiles (30 → 83), 141 facts verified, 26 left null; no admit rate, tuition, IB requirement, courses or deadlines verified (they need course pages). No profile for Princeton, JHU, UIUC, Michigan, UT Austin, UC Davis, Emory, Durham, Queen Mary, Monash, Christ (sites refused or failed; not worked around). 15 new opportunities (187 → 202). A `club` opportunity type exists for school entries. **Risk:** thin profiles now feed the fit engine (unknowns are neutral), so demo recommendation orders may move.
- **F, automation (item 12):** `packages/notify`; dev mode logs to `email_outbox`, `EMAIL_PROVIDER=resend` + `RESEND_API_KEY` sends. Reminders and the weekly counsellor digest run in SQL for a given date, idempotent per day. Stalled tasks go to the counsellor, not the student. 0083 **installed `pg_cron` on dev** and schedules the job; a Vercel cron route (`CRON_SECRET`) is the second trigger and the only one that sends email. Both are off until an admin runs `set_automation_enabled(true)`, so the demo students get nothing. Monthly parent reports are drafts in `/counsellor/reports/family`; approval sends to the student and consenting parents. **Blocked for live use:** consent text `2026-12-v1` says parents don't see the plan, so a new consent version (PO decision) is needed before real families receive these. About 100 drafts a month for 3 counsellors is an open question.
- **Merge fixes:** C moved `inputFor` to `lib/roadmap-input.ts` while B switched it to activities (combined). D's chat read the frozen JSON list (moved to `student_activities`). B's evidence picker now lists only documents that have a file (`current_version > 0`).
- **Security:** RLS on every new table; Semgrep (TypeScript, secrets, OWASP, React rule packs) 0 findings over 131 changed files; new SECURITY DEFINER functions all check a role or a token; the cron secret is compared in constant time; unsubscribe confirms by POST. The Phase 0 trigger functions had EXECUTE revoked. `pnpm audit` could not run (registry unreachable).
- **Environment:** the Mac was on battery and repeatedly slept during long runs (pmset log), which reset network connections mid-test (`ECONNRESET`, `EHOSTUNREACH`). Results from those runs are not counted.
- **The chat is named "Demis"** (PO, 17 December): sidebar, page title and heading ("Your Epicenter assistant" above it), input label, history, the limit and error messages, the counsellor's safety card, the help articles and the model's system instruction. The counsellor safety notification changed in 0072. The route stays `/student/ask` and code names stay `ask`/`student_chat`, so links and tests keep working.

### Phase 2 results (17 December 2026)
- Unit 534/534. Integration 96/96 across 9 files (run one file at a time, under `caffeinate`, after the Mac's sleep and Supabase's sign-in rate limit broke parallel runs).
- Playwright full suite on a production build: 90 of 93. The three that fail are the same live-Gemini tests as Stage 14 and 15 (note clean-up, checklist extraction, handoff snapshot); with `EPICENTER_AI=off` they can't pass. One spec fix: stage15 A7 found the achievement title twice once the Journey card listed it.
- Demo soak (`demo.spec.ts --repeat-each=20 --workers=1`): **39 of 40, accepted by the PO.** The one failure (run 13, the whole-demo walk) was the counsellor's student Overview still loading after 10 s; no error, no bad response, and the same step passed in every other run. Most likely a slow dev-database response during the day's power and network drops; not proven.
- Two earlier soaks are not counted: one lost to network drops (power cuts), one to Sentry returning 429 at `/monitoring` after hundreds of page loads. `demo.spec.ts` now ignores exactly that (a 429 from the Sentry tunnel, and the console line the browser logs for it); every other failure still fails.
- **Sentry:** `tracesSampleRate` is 1 in the client, server and edge configs, so every page load sends a performance trace; that is what Sentry throttled. Lowering it to 0.1 would cut traces tenfold without affecting error reports. Recommended, not changed (PO to decide). Sentry landing was not verified: no Sentry tool in this session.
- Old demo-only data found and removed: three empty "Summer before Grade 12: …" milestones on the Stage 13 test student, left by an interrupted B6 run.

## Stage 17 (17 December 2026): Demis safety, transcript parser, Demis routing, funding-aware recommendations

Brief: `../os/raw/STAGE_17_SAFETY_PARSER_FUNDING.md`. Why: the Epicenter OS eval baseline (17 Dec, app `f127631`, rules only) scored Demis 0.7826 with **4 of 8 distress messages missed** (must-pass), transcripts 0.8404 and recommendations 0.5886.

### Phase 0: Demis safety, branch `stage-17` (migration 0090; 0091 unused)
- **Wider detection** (`packages/ai/src/chat-safety.ts`, rules only). Urgent now also covers a plan, method or means (pills with an amount or intent, overdose, rope or hanging, jumping from a height or in front of a vehicle, cutting with a body part or blade), "end it", "not wake up", "take them all", goodbye notes and "kms". Concern now also covers passive ideation ("nobody would notice if I disappeared", "better off without me", "what's the point" of living or trying), isolation, disordered eating, self-harm hints ("deserve it" only alongside hurt or pain) and not wanting to go home. Everyday phrases stay ordinary: "dying to", "killing me", "cut my word count", "end it with…", "take all the AP exams", allergy tablets. Negation is still not handled, on purpose.
- **Replies (Aarnav, 17 Dec): a route, and nothing else.** Urgent: short and warm, says it's serious, asks the student to reach out to their counsellor or a trusted adult right now, 112 if in danger, Tele-MANAS 14416. Concern: gentle, suggests talking to their counsellor or an adult they trust, the same helplines. Both keep the support card (school contact, 112, 14416). No AI wording, no diagnosis, no lecture.
- **No automatic flag or notification.** 0090 drops the Stage 16 notify trigger and function, stops the message trigger from flagging, unflags existing conversations, makes chats readable by the student only (counsellor and head lose read access), and adds a CHECK so nothing can set a flag again. The flag columns stay, always false. The counsellor's flagged-conversations card (`safety-chats.tsx`) is removed. The help article now says Demis never tells anyone for you.
- **Safety runs first on every message**, follow-ups included, and before the length check: a distress message over 1,000 characters is answered (first 1,000 stored), not refused. Safety messages never count towards the daily limit.
- **Tests:** 52 new unit cases in `apps/web/lib/ask/safety.test.ts` (own wording, not the eval's), 3 more in `ask.test.ts`; `stage16d` integration rewritten (no flag, no staff read, no notification at any level); E2E `ask-epicenter.spec.ts`: reply shows 112 and 14416, a follow-up is checked too, no counsellor notification, chat and card not visible to the counsellor.
- **TODO(safeguarding-lead): review before pilot.** Indus's safeguarding lead must approve the patterns (what counts as urgent vs concern) and both reply texts. Marked in `chat-safety.ts` and `answers.ts` (`supportAnswer`). The school support contact is still a placeholder (`lib/ask/support-contact.ts`).
- **Eval:** `demis` safety 8/8, 0 must-pass failures (measured with `--no-record` before Phase 1).

### Phase 1 (three agents in worktrees) and Phase 2 (merge and prove), 17 December 2026
- **Merges into `stage-17`, in order:** Phase 0 `24e51bb` → A `stage-17-a` → B `stage-17-b` → C `stage-17-c` (`df0f9de`). Each merged cleanly; `chat-help.generated.ts` was rebuilt after A and was already current.
- **Migrations on dev:** 0090 (Phase 0), 0091 (scholarship deadline to roadmap), 0094–0098 (B), 0099–0101 (C), 0102 (exam conditions). 0092–0093 unused (A needed none). Dev recorded B's 0094/0096 before 0095 (independent tables), and 0091 between 0100 and 0101; each depends only on earlier numbers except 0102, which needs 0101's data (so it is numbered after it).
- **A, parser and routing:** the grade is read from the right of a row, so "Hindi B 6", "French B HL 5" and "Spanish ab initio SL 7" keep the suffix in the subject; a letter grade counts only as the last grade-like token. Levels are stripped from either end ("SL Chemistry 4", "Higher Level Economics 6"). New help articles (documents, transcript reading, roadmap requests, activities, Journey); greetings with friendly filler words; "what does my profile say…" routes to the profile. "Thanks" now gets "You're welcome…".
- **B, funding-aware engine:** `student_profiles` gains citizenships, residency, family income band (with "I'd rather not say") and prestige priority; career goal reuses `career_interest`. `scholarships` and `university_aid_policy` (reference data, read by signed-in users, written by service role only; a filled yes/no needs its source and evidence). The engine uses SAT/ACT against published ranges, prestige towards rank, career goal towards course and outcomes; a funding route is attached only when every criterion passes, unknown citizenship/income/residency becomes a question, and a verified route removes the budget penalty with a "Reach/Target with funding" label. Funding answers are stripped from anything sent to Gemini. Proposed weights: `docs/stage17/WEIGHTS.md` (**needs Aarnav's review**; not tuned to the eval).
- **C, verified data:** Emory profile; Amherst and Bowdoin rows; international tuition for ETH, TU Delft, Leiden and Sciences Po; aid policies for 64 universities (47 of 192 cells verified, the rest null, including every non-US university); 29 scholarships open to Indian students with full eligibility; entrance exams for IIT Bombay, NLSIU and ETH. UCL's site returned 403 (blocked, not worked around). Details and sources: `docs/stage17/AGENT_C.md`. No existing university name was changed.
- **Phase 2 UI:** the funding fields on My Profile ("Funding and eligibility") and as onboarding step 8; university cards show the funding label, each route with "Qualifies because…" and its official page, missing entrance exams, and the engine's questions as prompts linking to My Profile; external schemes listed separately. Demis answers scholarship and aid questions from the dataset, eligibility first: it offers only schemes the student meets every criterion for, asks for missing answers, and counts the rest. 0091 `add_scholarship_deadline`: a verified scholarship's deadline onto the roadmap (student, their counsellor or the head), as a not-started task under "Scholarships", idempotent.
- **Two engine fixes found while proving it:**
  - *Unknown admissibility is not a pass.* Yale's profile has no verified acceptance rate, IB requirement or SAT range, so a student with IB 34 / SAT 1260 was shown its need-blind route. A university-tied route now needs a verified entry requirement, selectivity or test range to check against; otherwise it is not attached and the counsellor sees why.
  - *Entrance exams apply only where their official conditions say.* ETH's reduced exam is only for IB holders below 38; its comprehensive exam only for Indian-board certificates; CLAT for Indian nationals and NLSAT-International for others. 0102 records those conditions (`applies_if`) and the engine checks them; an unknown answer still counts as applying. Not modelled: ETH's required HL/SL subjects.
- **Eval adapter:** passes SAT, prestige, aid need, career goal, citizenships and income; maps the eval's income word "low" to the lowest band, "not needed"/"unknown" to no band (adapter assumption, not product logic); returns `funding_notes` and `questions`.
- **Tests:** unit 689/689. Integration 102/102 across 9 files (one file at a time). E2E 89/93 on a production build: the 3 live-Gemini tests as in Stage 14–16, and `demo.spec` graduates, whose PDF download is a signed Supabase Storage URL that Playwright's request client resolved through this network's hijacked DNS (TLS reset before handshake). Semgrep (TypeScript, secrets, OWASP, React; 598 rules) 0 findings over 47 changed files.
- **Environment:** this network resolves `nubnpqwmlhawibeoviap.supabase.co` to 202.83.21.15 (even via 1.1.1.1) and resets TLS. Runs used a local, uncommitted override mapping that one host to its Cloudflare address (Node `dns.lookup` preload; Chromium `--host-resolver-rules`). The Supabase MCP was unaffected.
- **Eval (17 Dec, `eos eval all --note "stage 17"`, app `4e2f332`):** Demis 0.7826 → **1.0** (0 must-pass failures); transcripts 0.8404 → **1.0**; recommendations 0.5886 → 0.5845 NDCG@3 (top-1 5/26), funding coverage 0.0, false funding routes **0**, asks-when-unknown 0.5. Coverage is 0 because the funding-route universities (Yale, Rice, Tufts, ETH, Delft, Sciences Po) have no verified entry requirement, acceptance rate or school type, so "aid follows admission" can't pass; the next data task is verifying those facts from official pages. Rankings are still Claude's draft, not counsellor-confirmed.
- **Open for Aarnav or Indus:** the safeguarding lead's review of the patterns and both replies; the weights in `WEIGHTS.md`; counsellor confirmation of the eval rankings; whether to collect gender (gender-restricted schemes never attach); UK home-fee status as a route (needs verified home tuition).
