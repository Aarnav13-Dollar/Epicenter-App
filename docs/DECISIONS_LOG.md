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
