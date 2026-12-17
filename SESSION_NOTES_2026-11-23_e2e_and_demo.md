# Session notes — E2E triage + fresh demo caseload (23 Nov 2026)

Handoff in the same spirit as `CTO_HANDOFF.md`. Everything below was verified
in-session against the dev Supabase project `nubnpqwmlhawibeoviap`.

## Repo state at handoff

Branch `stage-11-university-data-profile-depth`. Nothing committed, nothing pushed.

- `CLAUDE.md`, `Product Context/Build_Runbook_v1.md` — modified **before** this
  session; untouched here.
- `tests/e2e/tests/{onboarding,search,shortlist}.spec.ts` — fixed this session.
- `.mcp.json` — `supabase` entry replaced with a `features=`-scoped URL.
- `packages/db/seed/demo_fresh_caseload.sql` — **new, 798 lines, not yet applied.**

## Test status

Supabase is reachable and all five E2E fixture accounts log in; the 11 Aug
`fetch failed` was environmental, not an RLS bug.

- **Serial** (`--workers=1`), the trustworthy number: **21 passed / 7 failed / 1 skipped.**
- **Parallel** (`--workers=4`, the default): 15/13/1 — the extra failures are a
  suite race, see "reassignment race" below.
- `private-note-visibility` **passes**, as does `search › never surfaces a
  private counsellor note`. The RLS boundary is intact.

Remaining serial failures map to exactly three causes:

| Cause | Specs |
|---|---|
| Gemini quota | `ai-draft › clean-up`, `ai-draft › checklist` (skipped, serial dep), `reassignment › handoff snapshot` |
| Prod-build server actions | `forms` x2, `student-roadmap-evidence`, `tick-then-confirm` |
| Universities combobox | `shortlist` |

## Four real defects (none fixed — all need a decision)

### 1. Universities combobox is unusable (highest demo impact)
Focus never enters the search input — `document.activeElement` stays on the
Popover trigger `<button>`, and `input.focus()` does not stick. A real pointer
click into the search box *closes* the popover and moves focus to the next
field. Dispatching the input event programmatically proves the data path is
fine (`Cornell` -> option `Cornell University / United States` renders), so this
is purely focus/dismissal: a Radix `Dialog` focus trap fighting the portalled
`Popover`.

Affects both usages — `apps/web/components/student/suggest-university-dialog.tsx:51`
and `apps/web/components/counsellor/add-university-dialog.tsx:49`. Net effect:
**nobody can add a university to a shortlist through the UI.** Reproduced in
`next dev`, so it is independent of defect 2. Broken since Stage 11 Prompt 11.2.

### 2. Server-action revalidation does not reach the client in production builds
The write lands, the action returns 200, and the RSC payload visibly contains
the result (`1:{"savedId":"..."}`), but the client never applies it:
`useActionState` stays `pending` indefinitely ("Saving..." forever), dialogs
never close, status badges never update. A client-side navigation away and back
shows the correct state, so the router and the data are fine.

Evidence gathered:
- Action latency is not the cause — `POST .../notes` 200 in 738ms,
  `POST /student/roadmap` 200 in 1770ms (Playwright traces).
- No server-side errors in Next stderr across four runs.
- Not AI — `confirmTask` and `markTaskDone` make no Gemini call and still fail.
- **`next dev` is unaffected.** Same action, same row: Confirm updated instantly.
- **Not Sentry at runtime** — restarted prod with `NEXT_PUBLIC_SENTRY_DSN`
  unset; bug persisted (write landed 20:17:09, UI stale).

Leading suspect is a build-time transform, most likely `withSentryConfig`'s
`autoInstrumentServerFunctions` (default on, `apps/web/next.config.mjs:16`),
since it only applies to builds. **Next step: one rebuild with it disabled.**

It is a *race*, not a hard break — `meeting-notes` failed serially in one run
and passed in another; `tick-then-confirm` did the reverse. Dialog-based cases
fail far more consistently than in-page ones.

**Your Vercel production deployment has this too.** Demo from `pnpm dev`.

### 3. Gemini key is free tier, 20 requests/day, exhausted
Direct call returns `429 RESOURCE_EXHAUSTED`,
`GenerateRequestsPerDayPerProjectPerModel-FreeTier`, `quotaValue 20`,
`retryDelay 43201s`. Resets ~08:10 IST 24 Nov, then 20 calls for the whole day.

Compounding: `apps/web/app/counsellor/dashboard/page.tsx:48` awaits
`getDigest()` inside `Promise.all`, and `packages/ai/src/client.ts:61` retries
429 four times with backoff — so a 429 adds ~4s to every counsellor dashboard
load after any data change. Fix is env-only (enable billing). Optional
hardening: wrap `getDigest` in `<Suspense>` so AI can never block the shell.

### 4. `reassignment.spec.ts` races the rest of the suite
It moves Kabir Singh off counsellor1 and only restores him in `afterEach`
(`tests/e2e/tests/reassignment.spec.ts:30`). Under `fullyParallel: true`, any
spec touching Kabir in that window fails, and because `counsels_student()`
reads `assigned_counsellor_id` the symptom is RLS denial that looks like
missing data. Accounts for 8 parallel-only failures: `students-profile` x3,
`application-lifecycle`, `search` counsellor x2, `student-roadmap-evidence`
(fails in 771ms — RLS-rejected insert), `tick-then-confirm`. The window is
~38s wide right now because the test waits 30s for an AI snapshot that cannot
arrive on an exhausted quota. Fix: dedicated fixture student, or
`test.describe.configure({ mode: 'serial' })` plus a worker-scoped fixture.

## Test fixes applied (test files only)

- `onboarding.spec.ts` — step 7 now drives `ActivityListEditor`'s
  aria-labelled inputs (Stage 11 Prompt 11.5 replaced the free-text textarea).
  This also unblocked the two tests that were being skipped by serial mode.
- `shortlist.spec.ts` — drives the universities combobox with a real
  university plus a pre-clean. **Correct but still blocked by defect 1.**
- `search.spec.ts` — options scoped to their `CommandGroup`; the old unscoped
  locators hit strict-mode violations because leftover junk rows matched twice.

## Dev-DB housekeeping done

Reverted the four writes this session's diagnostics made (three task
confirmations, one probe note). Deleted 35 junk rows: 14 `Discussed shortlist
<ts>` notes, 3 `Parent expectations <ts>` notes, 6 `Upload evidence <ts>`
tasks, 7 `Tick-confirm task <ts>` tasks, 5 `Cornell <ts>` shortlist entries.
**Deliberately kept** the `Oxford 178...` and `Extract Test ...` entries:
`search.spec.ts` needs an application matching `/Oxford/`, and the FK is
`ON DELETE SET NULL`, so deleting them would orphan their applications.

Correction to `CTO_HANDOFF.md`: `demo_seed.sql` **has** been applied — the
`d0000000`/`d1000000`/`d2000000` rows are live, so Nina Fraser's 10-student
dataset is in this project.

## The pending task: apply the demo caseload

`packages/db/seed/demo_fresh_caseload.sql` creates Lakshmi Venkataraman
(counsellor) plus Aniruddh Kulkarni (Grade 11, just starting), Saanvi
Krishnamurthy (Grade 12, mid-applications) and Dhruv Nambiar (Grade 12,
submitted and waiting) — Indus International School Bangalore, IB Diploma,
consistent with 23 Nov 2026 and real UCAS/Common App calendars.

Verified statically: no password in the file; `do $$`/`end $$;` balanced 4/4;
quotes balanced across all non-comment lines; every cross-reference resolves;
every `VALUES` row matches its column list (3 profiles, 3 caseload, 3
priorities, 19 applications, 20 requirements, 5 milestones, 26 tasks, 18
notes, 14 calendar events, 9 notifications).

Design decisions:
- **Passwords are not in the file.** It reads `current_setting('demo.pw_*')`
  and raises if unset. Values were printed in the session chat only.
- **University names are joined against `public.universities`**, with an
  upfront guard that raises if any of the 18 referenced names is missing.
- **Zero AI artefacts**, enforced by a self-check that counts `ai_cleaned`,
  `ai_extracted`, `ai_action_log`, `student_signals`, `risk_flags` and
  `reassignment_snapshots` and raises if any is non-zero.
- **`evidence_url` and `documents` left empty on purpose** — a Storage object
  cannot be created from SQL and a dangling row renders a broken thumbnail.
  Evidence is carried by `evidence_comment`; real files need a Storage API
  upload after the accounts exist.
- Self-check also asserts the caseload is exactly 3, that no outside student
  is assigned to Lakshmi, and full tick-then-confirm integrity.

### Applied — 24 Nov 2026

Applied successfully via `packages/db/seed/demo_fresh_caseload.mjs` (the
executable form; a service-role key gives PostgREST + Admin Auth + Storage but
no SQL endpoint, so the .sql could not be used directly). Run three times
consecutively to prove idempotency — identical counts each time, and the third
run purged all 8 orphaned Storage objects left by the second.

Final row counts: 3 profiles, 25 shortlist entries, 19 applications, 67
requirements, 5 milestones, 26 tasks, 18 notes, 14 calendar events, 9
notifications, 6 documents, 2 evidence files.

Verified rather than assumed:
- All four accounts log in, with the right role and full_name from the trigger.
- Caseload is exactly the three demo students and nobody else.
- RLS: Lakshmi sees 18 notes (5 private); Aniruddh sees 2 of 3 and Saanvi 5 of
  7, with zero private notes reachable. A direct `ilike` query by a student for
  a phrase from her counsellor's private note returns 0 rows.
- Aniruddh sees only himself in `users` and 0 applications (Grade 11).
- All 6 documents fetch as valid PDFs through signed URLs as the counsellor; a
  student signing another student's document is blocked.
- Storage paths follow the app's own conventions:
  `evidence/<student_id>/<task_id>/<file>` and `documents/<owner_id>/<file>`.
- Post-seed regression run (serial): team-view, students-profile,
  private-note-visibility and search — 10/10 passed. team-view derives counts
  from the DB, so it now also asserts Lakshmi's row reads 3.

`packages/db/package.json` gained `@supabase/supabase-js` because the script
lives in that package and could not otherwise resolve the client; the lockfile
updated with it. Backups of both are in `/tmp/claude-501/` if you want them
reverted.

Note there are now two seed artifacts: `demo_fresh_caseload.mjs` (what was
actually run) and `demo_fresh_caseload.sql` (equivalent, for the MCP or
dashboard SQL path). Keep them in sync or delete whichever you do not use.

The Gemini quota reset on 24 Nov and AI calls work again — but it is 20 per day
on the free tier, so running the full Playwright suite will exhaust it before
the demo. That is why only the at-risk subset was re-run.

## Why no MCP server was available (resolved 24 Nov 01:1x)

Not a config problem. This session was launched from the **outer** folder
`/Users/aarnav/Desktop/Epicenter-Architecture`, which had no `.mcp.json` at
startup, and Claude Code only reads project MCP config at launch. So the
session loaded zero project-scoped servers and `/mcp` listed nothing — there
was nothing to approve. Meanwhile `claude mcp list` run from the repo
directory read the repo's 13-server `.mcp.json` and reported them all as
"Pending approval", which made it look like an approval problem.

A one-server `.mcp.json` (supabase only) also appeared in the outer folder at
01:11; the running session could not pick it up.

**Fix: start `claude` from inside the repo** —
`/Users/aarnav/Desktop/Epicenter-Architecture/Epicenter-Architecture` — and
approve the project servers at startup. The repo's `supabase` entry has been
pinned back to `project_ref=nubnpqwmlhawibeoviap` (it had lost the pin) while
keeping the full `features=` list, so the server cannot be aimed at another
project.

Consider deleting the stray `/Users/aarnav/Desktop/Epicenter-Architecture/.mcp.json`:
the outer folder is documented in `CTO_HANDOFF.md` as stale duplicates, and a
second MCP config there will keep causing this confusion. Left in place for
now — not mine to delete.

Also noted by `claude mcp list`: the `github` server is missing
`GITHUB_MCP_PAT` and will fail to connect even once approved.
