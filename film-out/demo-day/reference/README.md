# Demo Day: Step 0 reference captures

Captured 2026-12-07 from http://localhost:3101 by `scripts/film/dd-capture.mjs`. 1920×1080 @2x, light theme, viewport stills; real-time recordings per flow in `video/`. The demo counsellor's name is swapped for the film-only name on every capture. Demo accounts read only; writes (11, 13) ran as the e2e test accounts.

| File | Route | Note |
|---|---|---|
| 09-1-home.png | /counsellor/dashboard | Home on landing |
| 09-2-today.png | /counsellor/dashboard | Today's meetings card |
| 09-3-review.png | /counsellor/dashboard | Awaiting your review (the app's 'Pending review' queue) |
| 10-1-grid.png | /counsellor/students | Students grid |
| 10-2-overview.png | /counsellor/students/7c974143-f85c-4cce-91ed-be69050f1629 | Overview top |
| 10-3-overview-scroll.png | /counsellor/students/7c974143-f85c-4cce-91ed-be69050f1629 | Overview: extracurriculars, tests |
| 10-4-overview-scroll2.png | /counsellor/students/7c974143-f85c-4cce-91ed-be69050f1629 | Overview: grades, achievements |
| 10-5-notes.png | /counsellor/students/7c974143-f85c-4cce-91ed-be69050f1629/notes | Meeting Notes tab |
| 10-6-rough-note.png | /counsellor/students/7c974143-f85c-4cce-91ed-be69050f1629/notes | Rough note typed (not saved, no clean-up pressed) |
| 10-7-cleanup-button.png | /counsellor/students/7c974143-f85c-4cce-91ed-be69050f1629/notes | Clean-up button (hovered, never pressed: no live AI) |
| 11-1-student-roadmap.png | /student/roadmap | Student roadmap, task To do (test student) |
| 11-2-evidence-dialog.png | /student/roadmap | Mark done dialog with evidence attached |
| 11-3-pending-review.png | /student/roadmap | Status: Waiting for counsellor review, evidence thumbnail |
| 11-4-counsellor-awaiting.png | /counsellor/students/60000000-0000-0000-0000-000000000001/roadmap | Counsellor roadmap: Awaiting your review (test counsellor) |
| 11-5-confirm-hover.png | /counsellor/students/60000000-0000-0000-0000-000000000001/roadmap | Cursor on Confirm |
| 11-6-complete.png | /counsellor/students/60000000-0000-0000-0000-000000000001/roadmap | Status: Complete |
| 12-1-grid.png | /student/universities | Universities grid (30) |
| 12-2-best-matches.png | /student/universities | After Find my best matches (read-only filter) |
| 12-3-ucl.png | /student/universities/fb318787-ba57-4148-85e6-7cf8cc9f276e | UCL detail |
| 12-4-why-this-fits.png | /student/universities/fb318787-ba57-4148-85e6-7cf8cc9f276e | Why this fits you: reasons from the whole profile |
| 12-5-reasons.png | /student/universities/fb318787-ba57-4148-85e6-7cf8cc9f276e | More reasons |
| 13-1-grid.png | /student/alumni | Alumni Network grid |
| 13-2-scroll.png | /student/alumni | Scrolled network |
| 13-3-profile.png | /student/alumni/a7b68745-5fc4-49d0-aeca-94112c034ee9 | Alumnus profile (demo alumna, LinkedIn hidden) |
| 13-4-request-hover.png | /student/alumni/a7b68745-5fc4-49d0-aeca-94112c034ee9 | Cursor on Request mentoring (not pressed on the demo student) |
| 13-5-request-dialog.png | /student/alumni/a7b68745-5fc4-49d0-aeca-94112c034ee9 | Request mentoring dialog (test student) |
| 14-1-archive.png | /counsellor/graduates | Graduates Archive list |
| 14-2-record.png | /counsellor/graduates/6234e85f-b324-4b05-92cd-0a37b2efd473 | Graduate record: class, course, university |
| 15-1-dashboard.png | /parent | Parent dashboard |
| 15-2-who-aniruddh-is.png | /parent | Who Aniruddh is |
| 15-3-latest-notes-from-the-counsellor.png | /parent | Latest notes from the counsellor |
| 15-4-upcoming-meetings.png | /parent | Upcoming meetings |
| 15-5-assessment-scores.png | /parent | Assessment scores |
| (nav) | /parent | Parent nav: Dashboard · Profile · Compass · Counsellor notes |

## Problems

- 13 Alumni network: locator.click: Timeout 30000ms exceeded.
