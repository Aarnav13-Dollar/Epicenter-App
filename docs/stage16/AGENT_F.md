# Stage 16, Agent F: automation (item 12)

Branch `stage-16-f`. Migrations 0080–0084, applied on dev (`nubnpqwmlhawibeoviap`) in order.

## Status
- Email (`packages/notify`, outbox, settings, unsubscribe): **Done.**
- Daily reminders and weekly counsellor digest: **Done.**
- Monthly parent report (draft, review, approve, send): **Done.** Needs a PO consent decision before live use (below).

## Migrations
- **0080 `email_outbox`**: `epicenter_private` schema (not exposed, no client role can use it) holding `automation_config` (on switch, cron-token hash, unsubscribe HMAC key generated in the database). `notification_settings` (own row only). `email_outbox` (read your own rows; admin reads all; nobody writes through the API). `email_unsubscribe(token)`, `outbox_claim/outbox_mark`, `set_automation_token`, `set_automation_enabled`.
- **0081 `reminders`**: `reminder_log` (unique per user, kind, ref, anchor), `run_reminders(p_today, p_only)`, `run_weekly_digest(p_today, p_only)`.
- **0082 `monthly_parent_report`**: columns `source`, `sent_to_family_at`, `sent_parent_count` on `monthly_reports`; facts builder; guard trigger; `generate_monthly_report`, `generate_monthly_reports`, `approve_monthly_report`, `family_monthly_reports`.
- **0083 `daily_automation`**: `run_daily_automation`, `automation_run_daily(token, date)` (Vercel cron entry), `automation_scheduled()`; installs **pg_cron** (it was available, not installed) and schedules `epicenter-daily-automation` at 00:30 UTC (06:00 IST).
- **0084 `automation_fixes`**: parent link points at `/parent/notes#reports`; closes anon EXECUTE that "revoke from public" left open (Supabase grants anon directly).

## How it works
- **Everything runs in SQL, SECURITY DEFINER, for a date passed in.** No service-role key exists, so detection, settings checks and writes are in the database. Callers: admin or head (manual runs, tests), the database owner (pg_cron), or the cron-token entry. Counsellors, students, parents and anonymous callers are refused.
- **Off by default.** Both triggers do nothing until an administrator runs `select set_automation_enabled(true)`. A manual run with a date is not gated. This stops the job sending to demo students on dev.
- **Vercel cron**: `apps/web/vercel.json` calls `GET /api/cron/daily` daily. The route checks `Authorization: Bearer $CRON_SECRET` (constant time); the database checks the same secret against its stored hash and accepts only a date within 2 days of today. The route then delivers the outbox. pg_cron only writes the outbox (pg_net is not installed), so mail leaves only through the route. Running both triggers is harmless: every step is idempotent per day.
- **Setup for production**: set `CRON_SECRET` (24+ characters) in Vercel, then as an admin `select set_automation_token('<same secret>')` and `select set_automation_enabled(true)`. For real email, also `EMAIL_PROVIDER=resend`, `RESEND_API_KEY`, `EMAIL_FROM`, `APP_URL`. No key was added anywhere.

### Reminders (rules only, never AI)
- Student tasks (assignee student, not started or in progress): due in 2–7 days, due today or tomorrow, overdue by 1–30 days. Older backlog is not replayed when the job is first switched on.
- Stalled: pending review 3+ days, the same rule as `lib/stalled-tasks.ts`. **Decision:** this goes to the counsellor (they are the ones holding it), in-app, and opens a rules-worded `stalled_task_alerts` row if none is open. It is also counted in the digest. Students are not reminded about it.
- Applications still `preparing` with requirements awaiting the student or needing revision: at most once a week.
- Each fires once (keyed by due date or week), so re-running a day adds nothing, and a missed day is caught up.
- Students get each reminder in-app and **one** summary email per run.
- Weekly digest on Mondays per counsellor (caseload counts and the five oldest overdue tasks), in-app and by email.
- Settings are checked in SQL: `in_app_reminders`, `email_reminders`, `email_digest`, `email_reports`. Default on.

### Email
- `@epicenter/notify`: `providerFromEnv` (dev unless `EMAIL_PROVIDER=resend` and a key), `devProvider` (logs to and subject only, marks the row `logged`), `resendProvider` (HTTP API), `composeEmail` (page link plus signed unsubscribe link and `List-Unsubscribe` header for non-essential mail), `deliverOutbox` (one bad email never stops the batch; three tries, then `failed`).
- Unsubscribe token: `<user>.<category>.<HMAC-SHA256>`, checked in the database. `/unsubscribe` is public; opening it changes nothing (mail scanners open links), the person presses a button.
- Settings dialog: a gear in the existing notification panel opens a centred dialog. Options shown depend on role.

### Monthly parent report
- On the 1st, a draft for every student with a counsellor, for the month just ended. Existing drafts are left as the counsellor has them. Each counsellor gets one in-app note linking to the queue.
- **Facts come only from `monthly_report_facts()`**: roadmap progress and titles of student-assigned tasks, items confirmed complete in the month, upcoming dated tasks (45 days), and notes with `visibility = 'family'`. Private notes, student-only (`shared`) notes, counsellor-assigned tasks, task descriptions, plan, shortlist and applications are never selected. Facts can't be written through the API (guard trigger).
- **Review queue**: `/counsellor/reports/family`, linked from Reports with a "to review" count. Edit, save, rebuild from today's facts (confirmed), optional "Reword with AI" only when `aiEnabled("parent_report")` (grounding and essay checks, logged to `ai_action_log`, AiBadge kept), and "Approve and send" behind a centred confirmation.
- **Only `approve_monthly_report()` sends to parents**: counsellor of the student or head, draft only. It sends to the student and to linked parents with consent to the active text, in-app and by email (settings respected). A direct status change still releases to the student only (the old Stage 13 path and its tests), never to the family. Taking a report back to draft also takes it away from the family.
- The plan page's existing Draft/Release buttons now use the same database functions. Drafts are rules text; the old automatic Gemini draft (`monthly_report` feature) is no longer called.
- **Parents keep four pages** (Stage 15 rule and its tests). Sent reports appear on "Counsellor notes" under "Monthly reports". Students see them on Profile Builder, now also before the plan opens.

## Open questions (need a PO decision)
- **Consent text `2026-12-v1` says parents don't see the plan.** Roadmap progress, completed items and upcoming deadlines are close to that. A new consent version is needed before this is used with real families. Until then, keep `set_automation_enabled(false)` and don't send reports to real parents.
- A draft for **every** student each month is ~100 reviews for 3 counsellors. Alternative: only students with a consenting parent.
- Email provider: Resend was chosen as the adapter; needs a key, a verified sending domain and `EMAIL_FROM`.
- Stalled-task reminders go to the counsellor, not the student (decision above).

## Limits
- Times use Asia/Kolkata dates. `pending_review_at` is converted to an IST date.
- Email bodies are plain text, built in SQL.
- No student events are recorded: reminders and reports don't change what we know about a student.
- Failed E2E runs can leave an unsent fixture draft for a far-future month in the s16f counsellor's queue. Harmless; reports have no delete policy.

## Fixtures
`packages/db/tests/seed_stage16f_fixtures.sql` (applied): `s16f-counsellor`, `s16f-student` (Grade 12), `s16f-student2` (Grade 11), `s16f-parent` (linked, consent to the active text), `s16f-parent-noconsent` (linked, no consent), `s16f-admin`; IDs `16f00000-…-0001` to `…-0006`, milestones `…-00a1/00a2`. Parent roles are set acting as the fixture admin (the users guard allows an admin). Tests use far-future dates and delete their tasks and notes. No demo data was touched.

## Tests
- Unit: 391/391 (9 new: `lib/notify.test.ts`, `lib/parent-report.test.ts`). Dev mode never calls fetch; Resend posts correctly; unsubscribe link only on non-essential mail; batch survives a failure; cron header check; Gemini mocked.
- Integration `stage16f.test.ts`: 8/8. Exact reminders, digest and draft on a fixture date, a second run adds none; outbox queued then `logged` in dev mode; facts hold family notes only; no send without approval; consenting parent only; unsubscribe (tampered token refused); settings in SQL.
- E2E `automation.spec.ts` (port 3116): 5/5. Parent sees nothing before approval; counsellor reviews, edits, approves in a centred dialog; parent (with consent) and student receive it, the parent without consent doesn't; settings dialog; public unsubscribe.
- Regression: `profile-builder.spec.ts` report test 1/1; `stage13.test.ts` report tests 2/2.
- Screenshots at 1440 and 390 in `/private/tmp/claude-501/s16-f/`.
- Advisors: no new anon access except the intended token-checked functions (`automation_run_daily`, `outbox_claim/mark`, `email_unsubscribe`).

## Shared files edited
`apps/web/package.json`, `pnpm-lock.yaml` (new workspace package; pnpm also rewrote some eslint snapshot keys), `components/shared/notification-bell.tsx` + `notification-slot.tsx` (settings gear, role prop), `lib/actions/profile-builder.ts` (draft/release via SQL), `components/builder/reports.tsx` (one line of copy), `app/student/builder/page.tsx` (reports shown when locked), `app/parent/notes/page.tsx`, `app/counsellor/reports/page.tsx` (queue link).
