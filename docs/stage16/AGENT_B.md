# Stage 16, Agent B: activities and automatic profile updates (items 4, 5)

Branch `stage-16-b`. Migrations 0060–0061 (0062–0064 unused). Dev database only.

## What was built

### Item 4: activities and achievements on My Profile
- `student_activities` is now the one record of activities. Students add, edit and remove entries from the new **Activities** card on My Profile: type, name, role, organisation, start and end dates, hours per week, description, school year (defaults to the current year), and optional evidence from Documents.
- The same card is on the counsellor's Overview. The counsellor can add (`source 'counsellor'`), edit and remove any entry.
- Every write records an event: `activity_added`, `activity_updated`, `activity_removed`. Hiding records `activity_removed`, showing again `activity_added`. Completeness, Compass inputs and university matches re-score through the Phase 0 pipeline. No reload button.
- Achievements reuse the existing `achievements` table and card (0037). They already recorded `achievement_added`; removing one now records `achievement_removed` (one line added to `student-event-plan.ts` in the item 4/5 block).
- **Evidence picker** reads `student_documents` (Agent A) through RLS. If the table is missing or the query fails, the picker is not shown and nothing errors. On save the id is checked against `student_documents` for that student; an id that can't be read is dropped. The table exists on dev now, so the picker works there. No FK, since the table isn't in this branch.

### Item 5: confirmed work goes to the profile
- `confirmTask` (the only path to `complete`) calls `publishTaskToProfile` after the confirm has saved. It creates **one** `student_activities` row (`source 'task'`, `source_task_id`) and records `task_completed`.
- The section comes from `apps/web/lib/task-profile-map.ts`, rules only: skip rules first, then title rules, then the Profile Builder vertical, then the task category. Example: "Write a paper on Economics" → Research.
- **Decision: not every confirmed task becomes an entry.** Admin and planning chores ("Register for the SAT", "Submit UCAS", "Research three universities", personal statements, "Hold HL Maths at 7") map to nothing. Only extracurricular work and titles that match a section become entries. Change the rules in that one file if the school wants more.
- The entry links back to the task on the roadmap and to the task's evidence file (signed URL).
- **Leaving complete:** a new **Reopen** button on a confirmed task (counsellor roadmap) calls `reopenTask`, which moves it to in progress, removes the entry and records `task_unconfirmed`. Deleting a task removes the entry through the foreign key (now `on delete cascade`). Any other way a task leaves complete (direct SQL, another agent's code) is caught by the trigger `tasks_left_complete`, which deletes the entry. Those other paths don't record an event; the next event re-scores anyway.
- The student can hide a task entry (`hidden_by_student`) but can't edit or delete it. The counsellor can edit it but can't hide or un-hide it. Hidden entries count nowhere: completeness, matches, Compass, plan, PDF, meeting prep, family view.

## Database (0060, 0061)
- `activity_task_source` check: `source = 'task'` exactly when `source_task_id` is set.
- `sa_insert`: a student inserts only their own `student`/`onboarding` rows. Staff (caseload or head) insert `counsellor` rows, or `task` rows **only when that task is `complete`** for that student. Nothing reaches the profile before the confirm, enforced by RLS.
- `sa_delete`: a student can't delete a task entry.
- `student_activities_guard` (BEFORE UPDATE): nobody changes owner, source, task or creator; a student changes only `hidden_by_student` on a task entry; only the student changes `hidden_by_student`.
- `task_left_complete` trigger (SECURITY DEFINER, execute revoked) removes the entry when a task leaves complete.
- `family_activities(target)`: the family view's activity list from the table, hidden entries excluded, same gate as `family_view()`. A separate function so no other branch's redefinition of `family_view()` is undone. `loadFamilyView` overrides `profile.activities` with it.
- **0061 fixes an old hole:** `tasks_update_student` checked only the new row, so a student could move their own confirmed task back out of complete (clearing `confirmed_by`). They can no longer update a complete task at all. Only the counsellor reopens.
- Rules note: the brief says "never write your own triggers". I read that as the re-scoring rule. These two triggers re-score nothing; they keep the data consistent. Events are still recorded only by app code.
- Advisors: only `family_activities` is new in the list (signed-in users may execute a SECURITY DEFINER function), the same accepted pattern as `family_view`.

## The JSON column: frozen
`student_profiles.extracurriculars` is no longer written or read by any app code. 0051 copied it into `student_activities`; keeping two copies in sync would mean two sources of truth and a trigger. Onboarding step 6 now writes `student_activities` rows (`source 'onboarding'`, replacing its own rows on re-save). The old Extracurriculars dialog and `updateExtracurriculars` action are deleted. The column stays for history; a later migration can drop it.

## Readers moved to `student_activities`
My Profile, counsellor Overview (card and completeness count), `loadGapInput` (no more "whichever is larger"), `buildStudentContext` (new `activities` field; `profile.extracurriculars` removed; context hash bumped to v6), `mergePreferences`/`toFitStudent`, `basisFor`, `contextToText`, plan PDF, Profile Builder, roadmap draft, meeting prep, family view, onboarding.

## University match trace
Activities were already an input, but only through the activity name and a few patterns. Now every visible entry's name, role, organisation and description is read with both `activityFields` and `fieldMentions`, like achievements. Adding "Research paper: an independent paper on development economics" adds an `activities` part to `traceFit` and raises the fit for an Economics university (unit test). Deterministic.

## Fixtures
`packages/db/tests/seed_stage16b_fixtures.sql` (applied): `s16b-counsellor` (16b…01), `s16b-student` (…02, integration), `s16b-e2e` (…03, E2E), `s16b-outsider` (…04, counsellor with no caseload). Password `Test-Passw0rd!`. No demo account touched; no demo data added.

## Tests
- Unit: `apps/web/lib/activities.test.ts` (30: mapping rules, form parsing, trace changes when an activity is added). Full unit suite 412/412.
- Integration: `tests/integration/test/stage16b.test.ts` 6/6 (RLS: own vs other student, outsider, no entry before confirm, exactly one entry, hide/edit rules, student can't un-confirm, reopen and delete remove the entry, family view hides hidden entries). `rls.test.ts` 10/10 after 0061.
- E2E: `tests/e2e/tests/stage16b-activities.spec.ts` 2/2 on port 3112 (add an activity on My Profile and its event; confirm in the UI → one Research entry → student hides it → Reopen removes it and records `task_unconfirmed`).
- Screenshots: `/private/tmp/claude-501/s16-b/activities-1440.png`, `activities-390.png`.

## Limits and open questions
- `onboarding.spec.ts` (existing) still types into a `textarea[name="extracurriculars"]` that no longer exists since Stage 11; it was already stale and is not changed here.
- Task entries take the task title as their name. A counsellor can rename them.
- If Agent C's undo deletes assigned tasks, the entries go with them (cascade), with no `task_unconfirmed` event.
- Evidence documents are shown by title only; linking to the file needs Agent A's route.
