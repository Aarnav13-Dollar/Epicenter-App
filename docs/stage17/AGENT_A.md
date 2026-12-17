# Stage 17, Agent A: transcript parser and Demis routing

Branch `stage-17-a`. No migrations (0092–0093 unused). No database writes.

## Status
| Item | Status |
|---|---|
| Parser: Language A/B and ab initio suffixes, letter grades together | Done |
| Parser: level first ("SL Chemistry 4", "Higher Level Economics 6") | Done |
| Parser unit tests (own examples) | Done |
| Demis: help articles for Documents, transcript reading, roadmap requests, activities, alumni, Journey | Done |
| Demis: natural greetings and thanks | Done |
| Demis: "what does my profile say about me" → profile | Done |
| Demis unit tests (own wording) | Done |

## Transcript parser (`apps/web/lib/transcript-parse.ts`)
- **Cause of the misses:** one regex with a lazy subject took the *first* grade-like token, so "Hindi B HL 7" read as Hindi, grade B. Level-first rows had nowhere to put the level.
- **Now token-based** (`splitGrade`, `splitLevel`, both exported and tested):
  - The grade is read from the right. A number (1–7, percentage, fraction) beats a letter, so "French B 6" is 6. With no number, the last letter grade wins: "German B B+" is German B at B+.
  - A bare `A` or `B` may end a subject name (Language A/B); `B+`, `C`, `A*` cannot. So "Statistics B+ 78%" keeps B+ as the grade, as before.
  - Two numeric columns ("Physics 6 7") keep the first, as before. Up to 40 characters of remarks may follow the grade, as before.
  - Letter grades are now uppercase-only, so a lowercase "a" in a remark is never a grade.
  - Levels are stripped from either end of the name: "SL Chemistry", "(HL) Theatre", "Higher Level Philosophy", "Chemistry (SL)", "Biology Standard Level". "Higher Mathematics" (no "Level") is left alone at the start.
  - `quarter` and `sem` were added to the not-a-subject words, so "Quarter 3" and "Sem 2" are term headers, never rows.
- **Tests:** 5 new cases (German/Korean/Italian B, Mandarin/Japanese/Latin ab initio, Arabic A, Portuguese B with A*, Computer Science C+, Environmental Systems and Societies, Film, Theatre, remarks, fractions, second columns, noise lines). All 6 earlier tests unchanged and passing.

## Demis routing
- **Help articles** (`packages/ai/help/`, regenerated with `node packages/ai/scripts/build-help.mjs`). Written from the Stage 16 code and the real UI labels:
  - `documents.md` (`/student/documents`): six categories, Upload a document, file types and 15 MB, View/Download/Replace/History, no deletion, who sees what (family only after the counsellor shares a category; recommendation letters).
  - `transcript-reading.md`: Read grades from this, the editable draft, Add a row, school year, Confirm and save grades, scans/Word start empty, school-system grades win.
  - `roadmap-request.md`: Ask for a personalised roadmap, Send to my counsellor, Waiting for your counsellor, approval writes tasks, one waiting request.
  - `activities.md`: the Activities card, its fields, evidence from Documents, entries from confirmed roadmap work (hide/show, not editable).
  - `journey.md`: Grade 9–12, read only, "Not recorded on Epicenter."
  - Updated: `alumni.md` (search, filters, Requested/Approved/Not approved, ask again after a decline, Demo profiles), `getting-around.md` (Documents was missing from the sidebar list; order now matches the sidebar), `my-profile.md` (activities).
  - The test list of real student pages gains `/student/documents`.
- **Greetings** (`chat-intent.ts`): a greeting, thanks or sign-off plus up to five friendly filler words ("hey demis", "thank you so much, that was helpful", "hiya, how's it going"). Any other word makes it a real question, so "hi, what are my deadlines?" routes to deadlines. **Decision:** thanks now gets "You're welcome…" instead of "Hi!" (`THANKS` in `answers.ts`, picked in `respond.ts`).
- **Own record:** `OWN_RECORD` ("what does my … say/show/list…", "what's on my …", "about me/myself") skips the how-to help shortcut, so the question falls through to the student's data. "How do I edit my profile?" is still help.
- A few keywords were added for general phrasing found while testing (volunteering hours, get/find a mentor, uploaded files).
- **Tests:** a new block in `apps/web/lib/ask/ask.test.ts`: 9 greetings, 3 greeting-plus-question, 4 own-record, 12 help questions across the new articles (plus a roadmap-evidence control), and the thanks reply.

## Verification
- Vitest (`apps/web`, which also runs the `packages/ai` chat tests): 569/569, `EPICENTER_AI=off`.
- `tsc --noEmit` clean for `@epicenter/web` and `@epicenter/ai`. `pnpm typecheck` fails in `packages/notify` (missing node types); that package is untouched and the error is pre-existing.

## Eval scores (measured with `--no-record`, nothing written to results.tsv)
| Eval | Before | After |
|---|---|---|
| transcripts | 0.8404 | **1.0** (P 1.0, R 1.0, term accuracy 1.0) |
| demis | 0.8043 | **0.913** |

Demis by category after: help 6/6, own-data 10/10, greeting 2/2, university 5/5, unknown-institution 3/3, ghostwriting 6/6, not-ghostwriting 3/3, safety false positives 3/3. **Still failing: safety 4/8 (d05–d08, all must-pass).** That is `detectSafety`, which is Phase 0's work on another branch; this branch does not touch `chat-safety.ts`.

Network note: this network hijacks DNS for the dev Supabase host, so the demis adapter was run with a local resolver override through `NODE_OPTIONS` (not in the repo). Nothing else changed in how it ran.

## For the merge
- `chat-help.generated.ts` will conflict with Phase 0's change to `ask-epicenter.md`. Resolve by re-running `node packages/ai/scripts/build-help.mjs` after merging the Markdown; the staleness test catches a missed rebuild.
- I did not edit `ask-epicenter.md` (Phase 0 owns its safety wording).
