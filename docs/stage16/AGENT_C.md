# Stage 16 Agent C: roadmap templates, one roadmap to many students, students asking for a roadmap

Brief items 6 and 8. Branch `stage-16-c`. Dev database `nubnpqwmlhawibeoviap` only.

## Migrations (applied on dev, in order)

- **0065 `roadmap_templates`**: title, description, `content` JSON (`milestones[] → tasks[]` with `title`, `category`, `offset_days`, `description`), `source_student_id`, `created_by`, `updated_by`, `archived_at`. RLS: every counsellor and the head read; a counsellor inserts as themself; the author (a counsellor) or the head updates. No delete policy: templates are archived, never deleted, so old batches keep their link. Students and admins see none.
- **0066 `roadmap_assignments`** (the batch log) plus link columns `template_id` and `assignment_id` on `roadmap_milestones` and `tasks`. Two **SECURITY INVOKER** functions: `assign_roadmap_template(template, students[], start, skip)` and `undo_roadmap_assignment(batch)`. Because they run as the caller, the existing task/milestone RLS bounds every write: a counsellor can't reach a student outside their caseload, the head can reach anyone. The function also checks the caseload first and raises a clear message, so nothing is half-written. A trigger stops anyone but staff changing a task's template links (a student can update their own task, so without it they could move a task out of a batch).
- **0067 `roadmap_requests`** (the student's goal and its status `waiting / approved / declined`) plus `roadmap_drafts.request_id`. A student inserts only their own row, as a student, in `waiting`, with no draft. Only their counsellor or the head can update it. One waiting request per student (partial unique index).
- **0068** column grants: on `roadmap_assignments` only `task_count`, `undone_at`, `undone_by`, `undo_result` are updatable, so nobody can move `assigned_at` to stretch the 24-hour window; on `roadmap_requests` staff can change only the decision columns, never the student's goal.

`get_advisors` (security): nothing new from 0065–0068 (my functions are SECURITY INVOKER; the remaining warnings were there before).

0069 is unused.

## Decisions

- **Template shape.** Milestones and tasks as JSON on one row, not separate tables: a template is edited as a whole and assigned as a whole, and nothing queries inside it. Validated in `lib/roadmap-templates.ts` (`parseContent`) and by a CHECK that `milestones` is an array.
- **Relative dates.** `offset_days` counts from the assignment date (a date picker in the preview, default today in IST). Blank = no due date. "Save as template" turns each due date into days from today; a past date becomes 0. Status, evidence and comments are never copied.
- **Who edits.** The author or the head (RLS). A colleague's template opens read-only with a note; anyone can still assign it.
- **Who you can assign to.** The pool is `student_enrolments` for the current year, read through RLS: a counsellor sees their caseload, the head everyone.
- **Filters.** Grade and section from the current year's enrolment. **"Class" means graduating class**, derived as the current school year's end year + (12 − grade). For 2026-27 (ends 30 Jun 2027), Grade 12 is the Class of 2027 and Grade 11 the Class of 2028. Sections are empty for real students until someone sets them (Phase 0 note), so the section filter only lists sections that exist.
- **Overlap rule** (preview and "leave out"): a template task overlaps an existing task when the **normalised titles are equal** (lower case, punctuation and extra spaces removed) **and** they are in the **same milestone (normalised title) or the same category**. The preview names each student with overlaps and their tasks. "Leave out the tasks they already have" is on by default; the server recomputes overlaps at assignment time rather than trusting the browser.
- **Each student gets their own copy.** New milestone rows per student (linked to the template and batch), unless the student already has a milestone with the same title (case and spacing ignored), which is reused. Tasks are `not_started`, `assignee = student`, and go through the existing tick-then-confirm machinery unchanged.
- **Undo** within 24 hours of `assigned_at`, once, by whoever assigned it or the head. It deletes the batch's tasks that are still untouched. **A task counts as started** if its status isn't `not_started`, or it has evidence, a `pending_review_at` or a `confirmed_at`; those are kept and listed by student. Milestones the batch made are removed when empty. The result is stored in `undo_result` and shown on the Recent assignments row.
- **Events.** `roadmap_assigned` per student after an assignment, `roadmap_unassigned` per student after an undo (added to `student-event-plan.ts`, my block, no re-scoring), `roadmap_requested` when a student asks, `roadmap_request_approved` when the counsellor approves.
- **Student requests: where the draft is built.** The student stores only the goal. The draft is built **the first time the counsellor opens that student's roadmap** (`ensureRequestDraft` in `lib/roadmap-input.ts`), with the existing rules-first generator and the counsellor's own RLS-scoped context, exactly like "Help me generate a roadmap". This keeps `roadmap_drafts` staff-only (a draft may rest on counsellor-only notes) and means no student-side code path can ever write a draft or a task. If the record is too thin to plan from, the draft is one editable planning step ("Meet your counsellor to plan: …") rather than nothing. Two page loads at once can't both attach a draft (conditional update; the loser is discarded).
- **Queue.** A waiting request appears in the dashboard's **Awaiting your review** as "<name>, asked for a roadmap" and links to the draft. The student sees "Waiting for your counsellor" with their goal, never the draft. The counsellor can edit or untick items and approve, or "Decline request". Only approval writes tasks (`approveRoadmap`, unchanged apart from closing the request and recording the event). A student calling approve is stopped by RLS on `roadmap_drafts`.
- A request draft is shown ahead of a counsellor's own open draft for the same student; generating a new counsellor draft no longer discards a request draft.
- **AI.** Gemini wording for a request draft runs only when `aiEnabled("roadmap_request")` (off by default), through the existing refine route, logged as `roadmap_request`. Otherwise the rules' draft stands. No test calls Gemini.
- **Essay guard.** `checkGoal` runs `isGhostwritingRequest` (and `looksLikeEssay`) before anything is read or stored and returns the standard `REFUSAL`. Goals are 4–300 characters.
- **Navigation.** One sidebar item, "Roadmap templates", for counsellors and the head (`components/counsellor/sidebar.tsx`, a shared file). "Save as template" sits on the counsellor's student Roadmap tab.
- **UI reference.** The list follows `UI Inspiration/UI Ref 1 Dashboard.jpg` ("My Habits": one card of compact rows with a count and a header action). Doctrine tokens only. Every dialog is the centred `Dialog`; preview-and-assign and undo use the strong variant.

## Limits and open questions

- Undo removes a batch from the database only for students still on the assigner's caseload (it runs under their RLS). If a student was reassigned within the 24 hours, the new counsellor or the head can delete those tasks by hand.
- Assigning more than 300 students at once is refused (the pilot has about 100).
- A template has no per-school scope (single tenant, like the rest of the pilot).
- Whether students should be able to withdraw a waiting request is open; today only staff can decide it.
- No notification is sent to the counsellor when a student asks (the dashboard queue carries it); add one if counsellors want email for it once Agent F's email lands.

## Fixtures (`packages/db/tests/seed_stage16c_fixtures.sql`, applied)

Counsellors `s16c-counsellor` and `s16c-counsellor2`. Students on the first: `s16c-amara` (G11, A), `s16c-bilal` (G11, A, already has "Book a first meeting with your counsellor"), `s16c-chen` (G11, B), `s16c-asha` (G11, B, Economics, UK, asks for a roadmap). On the second: `s16c-dev` (G12, A), the out-of-caseload student. IDs `16c00000-…`. Password `Test-Passw0rd!`. No demo or real accounts were touched.

## Tests

- Unit (`apps/web`): `lib/roadmap-templates.test.ts`, `lib/roadmap-request.test.ts`, `lib/actions/roadmap-request.test.ts` (refusal stores nothing; an accepted goal stores only the goal and records one event). Whole `apps/web` unit suite 401/401 (19 new).
- Integration: `tests/integration/test/stage16c.test.ts`, 5/5: template RLS; 3 students get 3 separate copies; a counsellor can't assign outside their caseload and nothing is half-written, the head can; undo keeps a started task, removes the rest, can't be repeated, can't be done by another counsellor, and `assigned_at` can't be moved; a student's request reaches nothing, the student can't approve it or write drafts or tasks.
- 24-hour expiry checked once on dev as the counsellor (batch back-dated by the superuser inside a transaction, then rolled back): "It is more than 24 hours since this was assigned", tasks kept.
- E2E: `tests/e2e/tests/stage16c.spec.ts`: build a template in the UI, filter, preview with an overlap, assign to 3, check 3 copies, undo; a refused essay request stores nothing; a request goes to the queue, the counsellor edits, unticks and approves, and only then do tasks appear for the student.
- E2E 3/3 on port 3113 (`stage16c.spec.ts` only).
- Screenshots in `/private/tmp/claude-501/s16-c/` at 1440 and 390 px; on phones the milestone controls and the student list stack under the names.
- Not run: other agents' and older specs (rules). `stage15.spec.ts` B6 uses `draftRoadmap`, whose only change is that it no longer discards a request-linked draft.
