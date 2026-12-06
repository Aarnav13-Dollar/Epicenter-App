# Reference screenshots (Step 0)

Captured from a `pnpm demo` production build (http://localhost:3101) on 2026-12-06 by `scripts/film/capture-reference.mjs`. Phone: 390×844 @3x. Desktop: 1440×900 @2x. Full-page captures.

Demo accounts are read only. Steps that write data used the published test accounts (marked "test"), so the live demo click-path is untouched.

| File | Role | Screen | Width | Route | Note |
|---|---|---|---|---|---|
| `counsellor-dashboard-phone.png` | counsellor | dashboard | phone | `/counsellor/dashboard` | Good day, Lakshmi + widgets |
| `counsellor-opportunities-review-phone.png` | counsellor | opportunities-review | phone | `/counsellor/opportunities` | AI-discovered opportunities awaiting Approve |
| `counsellor-graduates-archive-phone.png` | counsellor | graduates-archive | phone | `/counsellor/graduates` | Graduates Archive list |
| `counsellor-students-phone.png` | counsellor | students | phone | `/counsellor/students` |  |
| `counsellor-student-notes-phone.png` | counsellor | student-notes | phone | `/counsellor/students/7c974143-f85c-4cce-91ed-be69050f1629/notes` | Aniruddh's notes (counsellor) |
| `student-home-phone.png` | student | home | phone | `/student/home` |  |
| `student-notes-idle-phone.png` | student | notes-idle | phone | `/student/notes` | Notes with Record meeting, saved AI notes below |
| `student-notes-consent-phone.png` | student | notes-consent | phone | `/student/notes` | Before you record dialog |
| `student-notes-recording-phone.png` | student | notes-recording | phone | `/student/notes` | Recording state (fake mic). Discarded, never sent to Gemini |
| `student-compass-phone.png` | student | compass | phone | `/student/assessments` | Compass: scores + Who you are |
| `student-universities-phone.png` | student | universities | phone | `/student/universities` |  |
| `student-universities-matches-phone.png` | student | universities-matches | phone | `/student/universities` | After Find my best matches |
| `student-ucl-overview-phone.png` | student | ucl-overview | phone | `/student/universities/fb318787-ba57-4148-85e6-7cf8cc9f276e` | UCL Overview |
| `student-ucl-costs-phone.png` | student | ucl-costs | phone | `/student/universities/fb318787-ba57-4148-85e6-7cf8cc9f276e?tab=costs` | UCL Costs |
| `student-builder-plan-phone.png` | student | builder-plan | phone | `/student/builder` | Profile Builder: My plan (IB-linked items) |
| `student-builder-browse-phone.png` | student | builder-browse | phone | `/student/builder/browse` |  |
| `student-builder-search-phone.png` | student | builder-search | phone | `/student/builder/browse` | Search: economics research |
| `student-roadmap-phone.png` | student | roadmap | phone | `/student/roadmap` |  |
| `student-alumni-phone.png` | student | alumni | phone | `/student/alumni` | Alumni Network directory |
| `student-alumni-aarnav-phone.png` | student | alumni-aarnav | phone | `/student/alumni/21a68ef9-f611-4c2e-bd4e-df8d3dc0e436` | Aarnav's alumni profile |
| `student-builder-added-toast-phone.png` | student | builder-added-toast | phone | `/student/builder/browse` | Toast after Add to my plan (test student) |
| `student-roadmap-added-phone.png` | student | roadmap-added | phone | `/student/roadmap` | Roadmap with the added item (test student) |
| `student-alumni-request-dialog-phone.png` | student | alumni-request-dialog | phone | `/student/alumni/21a68ef9-f611-4c2e-bd4e-df8d3dc0e436` | Request mentoring dialog (test student) |
| `student-alumni-requested-phone.png` | student | alumni-requested | phone | `/student/alumni/21a68ef9-f611-4c2e-bd4e-df8d3dc0e436` | Requested state (test student) |
| `counsellor-opportunities-review-test-phone.png` | counsellor | opportunities-review-test | phone | `/counsellor/opportunities` | Review queue (test counsellor) |
| `parent-dashboard-phone.png` | parent | dashboard | phone | `/parent` |  |
| `parent-profile-phone.png` | parent | profile | phone | `/parent/profile` |  |
| `parent-compass-phone.png` | parent | compass | phone | `/parent/compass` |  |
| `parent-notes-phone.png` | parent | notes | phone | `/parent/notes` |  |
| `counsellor-dashboard-desktop.png` | counsellor | dashboard | desktop | `/counsellor/dashboard` | Good day, Lakshmi + widgets |
| `counsellor-opportunities-review-desktop.png` | counsellor | opportunities-review | desktop | `/counsellor/opportunities` | AI-discovered opportunities awaiting Approve |
| `counsellor-graduates-archive-desktop.png` | counsellor | graduates-archive | desktop | `/counsellor/graduates` | Graduates Archive list |
| `counsellor-students-desktop.png` | counsellor | students | desktop | `/counsellor/students` |  |
| `counsellor-student-notes-desktop.png` | counsellor | student-notes | desktop | `/counsellor/students/7c974143-f85c-4cce-91ed-be69050f1629/notes` | Aniruddh's notes (counsellor) |
| `student-home-desktop.png` | student | home | desktop | `/student/home` |  |
| `student-notes-idle-desktop.png` | student | notes-idle | desktop | `/student/notes` | Notes with Record meeting, saved AI notes below |
| `student-notes-consent-desktop.png` | student | notes-consent | desktop | `/student/notes` | Before you record dialog |
| `student-notes-recording-desktop.png` | student | notes-recording | desktop | `/student/notes` | Recording state (fake mic). Discarded, never sent to Gemini |
| `student-compass-desktop.png` | student | compass | desktop | `/student/assessments` | Compass: scores + Who you are |
| `student-universities-desktop.png` | student | universities | desktop | `/student/universities` |  |
| `student-universities-matches-desktop.png` | student | universities-matches | desktop | `/student/universities` | After Find my best matches |
| `student-ucl-overview-desktop.png` | student | ucl-overview | desktop | `/student/universities/fb318787-ba57-4148-85e6-7cf8cc9f276e` | UCL Overview |
| `student-ucl-costs-desktop.png` | student | ucl-costs | desktop | `/student/universities/fb318787-ba57-4148-85e6-7cf8cc9f276e?tab=costs` | UCL Costs |
| `student-builder-plan-desktop.png` | student | builder-plan | desktop | `/student/builder` | Profile Builder: My plan (IB-linked items) |
| `student-builder-browse-desktop.png` | student | builder-browse | desktop | `/student/builder/browse` |  |
| `student-builder-search-desktop.png` | student | builder-search | desktop | `/student/builder/browse` | Search: economics research |
| `student-roadmap-desktop.png` | student | roadmap | desktop | `/student/roadmap` |  |
| `student-alumni-desktop.png` | student | alumni | desktop | `/student/alumni` | Alumni Network directory |
| `student-alumni-aarnav-desktop.png` | student | alumni-aarnav | desktop | `/student/alumni/21a68ef9-f611-4c2e-bd4e-df8d3dc0e436` | Aarnav's alumni profile |
| `student-builder-added-toast-desktop.png` | student | builder-added-toast | desktop | `/student/builder/browse` | Toast after Add to my plan (test student) |
| `student-roadmap-added-desktop.png` | student | roadmap-added | desktop | `/student/roadmap` | Roadmap with the added item (test student) |
| `student-alumni-requested-desktop.png` | student | alumni-requested | desktop | `/student/alumni/21a68ef9-f611-4c2e-bd4e-df8d3dc0e436` | Requested state (test student) |
| `counsellor-opportunities-review-test-desktop.png` | counsellor | opportunities-review-test | desktop | `/counsellor/opportunities` | Review queue (test counsellor) |
| `parent-dashboard-desktop.png` | parent | dashboard | desktop | `/parent` |  |
| `parent-profile-desktop.png` | parent | profile | desktop | `/parent/profile` |  |
| `parent-compass-desktop.png` | parent | compass | desktop | `/parent/compass` |  |
| `parent-notes-desktop.png` | parent | notes | desktop | `/parent/notes` |  |

### Added 6 Dec by `scripts/film/capture-missing.mjs` (states built through the real UI)

| File | Role | Screen | Width | Route | Note |
|---|---|---|---|---|---|
| `counsellor-graduates-archive-aarnav-phone.png` | counsellor | graduates-archive-aarnav | phone | `/counsellor/graduates` | Archive with Aarnav's entry (added 6 Dec at the PO's request) |
| `counsellor-graduates-aarnav-phone.png` | counsellor | graduates-aarnav | phone | `/counsellor/graduates/6234e85f-b324-4b05-92cd-0a37b2efd473` | Aarnav's entry: no brief yet |
| `counsellor-graduates-archive-aarnav-desktop.png` | counsellor | graduates-archive-aarnav | desktop | `/counsellor/graduates` | Archive with Aarnav's entry (added 6 Dec at the PO's request) |
| `counsellor-graduates-aarnav-desktop.png` | counsellor | graduates-aarnav | desktop | `/counsellor/graduates/6234e85f-b324-4b05-92cd-0a37b2efd473` | Aarnav's entry: no brief yet |
| `counsellor-roadmap-before-desktop.png` | counsellor | roadmap-before | desktop | `/counsellor/students/13000000-0000-0000-0000-000000000001/roadmap` | Roadmap before the draft (test student) |
| `counsellor-roadmap-draft-desktop.png` | counsellor | roadmap-draft | desktop | `/counsellor/students/13000000-0000-0000-0000-000000000001/roadmap` | AI roadmap draft awaiting approval (test student) |
| `counsellor-roadmap-draft-viewport-desktop.png` | counsellor | roadmap-draft-viewport | desktop | `/counsellor/students/13000000-0000-0000-0000-000000000001/roadmap` | Same, viewport only |
| `counsellor-roadmap-approve-dialog-desktop.png` | counsellor | roadmap-approve-dialog | desktop | `/counsellor/students/13000000-0000-0000-0000-000000000001/roadmap` | Review and approve dialog |
| `counsellor-roadmap-approved-desktop.png` | counsellor | roadmap-approved | desktop | `/counsellor/students/13000000-0000-0000-0000-000000000001/roadmap` | Roadmap after approving: tasks added (test student) |
| `counsellor-roadmap-before-phone.png` | counsellor | roadmap-before | phone | `/counsellor/students/13000000-0000-0000-0000-000000000001/roadmap` | Roadmap before the draft (test student) |
| `counsellor-roadmap-draft-phone.png` | counsellor | roadmap-draft | phone | `/counsellor/students/13000000-0000-0000-0000-000000000001/roadmap` | AI roadmap draft awaiting approval (test student) |
| `counsellor-roadmap-draft-viewport-phone.png` | counsellor | roadmap-draft-viewport | phone | `/counsellor/students/13000000-0000-0000-0000-000000000001/roadmap` | Same, viewport only |
