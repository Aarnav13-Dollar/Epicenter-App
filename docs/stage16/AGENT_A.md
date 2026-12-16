# Stage 16, Agent A: Documents and transcripts (items 2 and 3)

Branch `stage-16-a`. Migrations 0055–0058 (0059 unused). Dev database `nubnpqwmlhawibeoviap` only.

## What was built
- **Student Documents tab** (`/student/documents`, new sidebar item after Notes). Upload, view, download, replace, version history. Six categories, one card each: Transcripts & report cards, Certificates & awards, Test scores, Recommendation letters, Passport & ID, Other.
- **Counsellor side.** `/counsellor/students/[id]/documents` now opens with "Student documents": the same cards, a "New" badge per document (per counsellor, until they open its newest version or press "Mark all as seen"), an "On file" checklist of the five expected kinds (Other is never "missing"), and a "Family can see" tick per category. The existing evidence list and Review & Feedback stay below it, unchanged. (School reports from `student_reports` live on `/counsellor/reports/[id]`, as before; that page was not touched.) Staff can upload too.
- **Parent.** `/parent/profile` gains a Documents section showing released categories only, read-only.
- **Transcript reading.** On every Transcripts & report cards document: "Read grades from this". A centred dialog shows an editable draft (subject, level, grade, term) and a school-year picker. Only "Confirm and save grades" writes `student_grades`.
- **Grades on record** card on both the student and counsellor Documents pages. Transcript grades link back to their document; the AI badge shows on any grade read by Gemini.

## Table contract (kept as agreed)
- `student_documents (id, student_id, category, title, current_version, created_at, …)` plus `confidential`, `academic_year_id` (defaults to the current year by Phase 0's trigger), `created_by`, `updated_at`.
- `student_document_versions (id, document_id, version, storage_path, mime_type, size_bytes, uploaded_by, uploaded_at)` plus `original_name`.
- Category keys: `transcripts`, `certificates`, `test_scores`, `recommendations`, `id_documents`, `other`.
- **Only documents with `current_version > 0` have a file.** A document row is created just before its first version; if that version insert fails the row stays at 0 and is never shown. Agent B's evidence picker should filter `current_version > 0`.
- Also new: `student_document_releases (student_id, category)`, `student_document_views (document_id, user_id, seen_version)`, `student_transcript_drafts`. `student_grades.source_document_id` now has a foreign key to `student_documents` (on delete set null).

## Decisions
- **Recommendation letters.** A letter uploaded by staff is `confidential` (set by trigger, from the uploader's role): never visible to the student or a parent, in rows or storage. A student may upload their own copy of a letter; they and staff see it. The Recommendation letters category can never be released to a family (CHECK on the release table, and excluded again in the parent policy). Same spirit as Stage 15's `student_reports` rule.
- **Access** is all RLS: student (own, not confidential), their counsellor (`my_caseload_ids()`), the head; parent only when `parent_can_view()` and the category is released (`parent_released()`). Storage reads go through `can_read_student_document(path)`, which applies the same rules to the version row that names the path.
- **Immutable history.** Versions can't be updated or deleted. A document's category, owner and confidentiality are fixed; only its title may change. Version numbers and `current_version` are set by triggers and can't be forged. No delete in the pilot.
- **Uploads go browser → storage → server check.** Vercel caps a function's request body at 4.5 MB (and Next's server actions at 1 MB), below the 15 MB limit, so the browser uploads straight to the private bucket as the signed-in user (storage RLS checks the student folder; the bucket limits size to 15 MB and the four MIME types). `registerUpload` then downloads the stored bytes, checks the **real type from magic bytes** (PDF `%PDF-`, PNG signature, JPEG `FF D8 FF`, DOCX = ZIP with `[Content_Types].xml` and `word/`), checks the file name agrees, and only then records the version. A failed file is removed. Migrations 0057/0058 let an uploader read and delete their own *unrecorded* upload (an orphan); a recorded version can't be deleted by anyone.
- **Parsing dependency: `unpdf` 1.4.0** (unjs; wraps pdf.js for server use). `pnpm ls` showed no PDF reader, only `pdfkit` (a writer). Text items are regrouped into lines by vertical position, then parsed by rules (`lib/transcript-parse.ts`): grades 1–7, A*–F with +/-, percentages, fractions; HL/SL/Core (also "Higher Level", "(SL)"); term headers (Term 1, Semester 2, Mid-year, Final, Predicted) apply to rows below them; the first "2025-26"-style year pre-selects the school year if it exists.
- **Gemini is only the fallback**, for a PDF with no readable rows or a JPG/PNG, and only when `aiEnabled("transcript_extraction")` (off unless named in `AI_FEATURES`). It is asked to copy printed grades only and return JSON; its rows go through the same validation. `generate()` gained an optional `file` (inline data) beside `audio`. Each call is logged (`logAiAction`), and the confirm logs again with `reviewedBy` and whether the rows were edited. DOCX is never read automatically: the draft opens empty for typing.
- **Drafts are stored** (`student_transcript_drafts`, with `method` text/ai/none), so `ai_used` on the saved grades comes from the server, not the form. A closed draft can't change.
- **LMS grades win.** On confirm, any row matching an LMS grade (same year, subject, level, term, case-insensitive) is not written and is listed in the result: "the document says 6, the LMS says 7". RLS already stops anyone writing `source = 'lms'`. Re-confirming a transcript updates the earlier transcript row for the same key; manual rows are left alone (the unique index includes `source`, so a manual and a transcript row can co-exist).
- **Events.** `document_uploaded` after each recorded version; `grades_imported` after a confirm that saved at least one grade (payload: document, draft, year, count, LMS conflicts, ai_used). Both types already existed in `student-event-plan.ts`; that file was not edited.
- **Parent view reads the table directly** through RLS rather than through `family_view()`, so this branch doesn't touch a function other agents may change.
- Signed links last 15 minutes (shorter than the 60 used elsewhere), so a withdrawn release stops working soon.

## Limits and open questions
- **Withdrawing a release isn't instant for an open session.** The rows disappear at once, but Supabase Storage briefly served a file the same parent session had just downloaded (seen for 15+ seconds, gone within about a minute; a new session is refused at once). Signed links already issued last up to 15 minutes. The integration test checks with a fresh session and says why.
- The rule-based parser is approximate (it is a draft by design). Multi-column tables with several terms side by side on one line are read as one grade per line.
- Students can't delete or re-categorise a document; a misfiled upload stays (the counsellor can see the history). Worth a PO decision.
- `can_read_student_document`, `can_upload_student_document` and `parent_released` are SECURITY DEFINER and callable by signed-in users (the advisor flags them, as it does `can_read_report`). Storage policies need them; they only answer yes/no for the caller.
- Gemini fallback was not called live (free-tier quota; rule). Its path is code-reviewed, behind the flag, and not covered by a live test.
- Integration runs leave their uniquely titled test documents behind (nobody can delete versions); fixtures only.

## Fixtures
`packages/db/tests/seed_stage16a_fixtures.sql` (applied): `s16a-student1` (16a…01, on s16a-counsellor's caseload), `s16a-student2` (16a…02, on rls-counsellor2's caseload), `s16a-counsellor` (16a…03), `s16a-parent` (16a…04, linked to student1 with current consent). Password `Test-Passw0rd!`. No demo accounts were touched.

## Tests
- Unit (`apps/web`): 398/398, 16 new — `lib/documents.test.ts` (real type, spoofed extension, wrong type, oversize, empty, checklist, New badge) and `lib/transcript-parse.test.ts` (a PDF generated with pdfkit in the test, parsed to draft rows; levels, percentages, terms, years; LMS conflicts).
- Integration `tests/integration/test/stage16a.test.ts`: 10/10 — other student, other caseload's counsellor, parent unreleased categories and letters (rows and storage), staff letters hidden from the student, releases, version forging, orphans, drafts, LMS writes.
- E2E `tests/e2e/tests/stage16a-documents.spec.ts` on port 3111, Gemini off: 4/4 — upload → read → edit → confirm → grades saved with link and event; spoofed file refused; counsellor New badge + checklist + mark seen; parent sees released categories only.
- Screens checked at 1440 and 390 (stills in `/private/tmp/claude-501/s16-a/`).
- Types and lint clean. Security advisor: nothing new beyond the three helper functions above.

## Shared files edited
- `packages/ai/src/client.ts` (optional `file` in `generate()`), `packages/ai/src/index.ts` (one export line), new `packages/ai/src/extract-transcript.ts`.
- `apps/web/components/student/student-sidebar.tsx` (one nav item), `apps/web/app/parent/profile/page.tsx`, `apps/web/app/counsellor/students/[id]/documents/page.tsx`.
- `apps/web/package.json` + `pnpm-lock.yaml` (`unpdf`).
