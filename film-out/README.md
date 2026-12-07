# Epicenter launch film: animated platform shots

Every clip is the real Epicenter platform (its components, copy and Aniruddh / Lakshmi / Aarnav demo
data), animated. Built and rendered by `pnpm film:render` from the dev-only `/film` routes
(`NEXT_PUBLIC_FILM_MODE=1`); the motion style is the `epicenter-motion` skill
(`.claude/skills/epicenter-motion/`). Reference screenshots of the live app are in `reference/`.

## Formats

| File | What |
|---|---|
| `<id>.mp4` | H.264, CRF 16, **30 fps** (the edit's rate) with 3-sample motion blur, 1080×1920 (wide-frame: 1920×1080), white `#FDFDFD` background |
| `<id>_alpha.mov` | ProRes 4444 with alpha: UI only, transparent background, for compositing |
| `stills/<id>.png` | Hero frame, for thumbnails |

Each scene ends on ~0.5 s of stillness: cut anywhere in it. The UI is **centred and scaled to fill the frame**
(drop clips in at 100%, no scale or reposition needed); nothing important sits in the bottom 20%. No captions or
voiceover text are baked in. `t-ripple*`, `t-highlight`, `wide-frame` and `end-card` are still the older 60 fps renders.

## Clip ↔ script

The script document wasn't available to this build, so the "Script line" column is for the PO to
fill; the beat is the storyboard's.

| Clip | Beat (storyboard) | What happens on screen | Script line |
|---|---|---|---|
| `00-film` | The whole film | All eleven scenes in order, joined by the hand-off, ending on the end card. One continuous take. | |
| `01-dashboard` | "Good day, Lakshmi" | Counsellor sidebar slides in, greeting types on with the yellow highlight under "Lakshmi", Today / Awaiting your review / Overdue rise in, the overdue count pops. | TODO(PO) |
| `02-voice-notes` | Record → summary | Student taps Record meeting, the recording state and a live waveform, Stop and summarise, the waveform melts into the draft note, Share update, the saved note with the AI-assisted badge. | TODO(PO) |
| `03-compass` | Who you are | Interest scores draw and count up, reasoning tiles count, they slide aside, "Who you are" fades in sentence by sentence with the app's yellow marker on what he told us. | TODO(PO) |
| `04-universities` | Find my best matches | The chip is tapped, cards arrive from depth, fit rings fill and count, Reach / Target pills pop. | TODO(PO) |
| `05-university-detail` | UCL | UCL monogram, name and meta set, tab bar, Overview with "Why this fits you", then the tabs dock and Costs scrolls in; the tuition bar grows (£40,800). | TODO(PO) |
| `06-profile-builder` | Search → add → roadmap | "economics research" types, Econometrics (MIT OCW) appears, Add to my plan, the toast, the item flies into the Profile Builder milestone, the Check tick draws. | TODO(PO) |
| `07-ib-link` | Built for the IB | The Extended Essay plan card and the National High School Journal of Science card enter from opposite sides, a line draws to "Can grow out of your Extended Essay", they lock, "Built for the IB" highlights. | TODO(PO) |
| `08-alumni` | Request mentoring | Alumni grid drifts, camera pushes in on Aarnav Agrawal, his card becomes his profile, Request mentoring → the request goes to the counsellor → Requested. | TODO(PO) |
| `09-approve` | AI drafts, counsellor decides | The roadmap draft (Lakshmi can see it, Aniruddh can't), the counsellor's cursor: Review and approve 3 → "Add 3 tasks to Aniruddh's roadmap?" → Approve and add; the tasks land on his roadmap as Not started. | TODO(PO) |
| `10-parent` | Parent view | The parent dashboard as floating layers (header and facts, Who Aniruddh is, counsellor notes, Compass scores) assembling into the page. | TODO(PO) |
| `11-archive` | Graduates Archive | Aarnav's archive entry slides up like a file, opens, and Graduate Brief pages fan out (placeholder pages until the brief exists). | TODO(PO) |
| `t-ripple`, `t-ripple-yellow` | Transition | The Epicenter mark grows, then a white / yellow disc opens to cover the frame. Cut on full coverage (last ~120 ms). | |
| `t-highlight` | Transition | A yellow highlighter bar sweeps across the frame; full coverage at 440–560 ms. | |
| `end-card-v2` | Close (new) | White → the real mark's rays draw outward in a clockwise wave → it settles with a slow rotation that stops before the hold → "Epicenter" rises → "EDUCATION" tracks in → one highlighter sweep → "Built by an Indus Student. / For every Indus student." → 2 s still. 5.6 s. Logo hit SFX on the settle at 1.60 s. | |
| `type-01`…`type-05` | Typography cards (new) | Satoshi Bold on white, word by word, one yellow sweep on the key words, still hold. 3.4 s each (sweep done by ~2.4 s). See placement below. | |
| `end-card` | Close (previous) | Rings collapse into the Epicenter mark, the lockup sets, highlight under "Epicenter", "Built at Indus. For every Indus student." 2 s hold. | |
| `wide-frame` | 16:9 projector | Yellow side panels with the wordmark and a headline slot; the centre 9:16 window is transparent in `_alpha.mov` (drop each clip behind it). Headlines are placeholders: `?beat=<clip id>` picks one (`components/film/scenes/wide-frame/data.ts`, marked TODO for the script lines). Rendered with the default beat. | |

## Notes for the editor

- **Between product scenes, don't add wipes.** The scenes are built to join with the hand-off
  (outgoing lifts and clears, next rises in), as `00-film` shows. Use `t-ripple` / `t-highlight`
  only for brand moments: the open, a section break, the close.
- **Logo:** the real mark from `brand/logo`, on the end card, the ripple and the wide frame only.
- **Fidelity:** UI, copy and numbers are the app's own for the demo accounts. Where a clip shows a
  state the demo data doesn't have, it is noted in `docs/DECISIONS_LOG.md` (e.g. 02's note text in
  the app's draft format, 09's draft built from Aniruddh's real roadmap tasks, 11's placeholder brief).
- **Swap in the real Graduate Brief** in `components/film/scenes/11-archive/data.ts` (`BRIEF_PAGES`),
  then `pnpm film:render 11-archive 00-film`.
- **Re-render** anything: `pnpm film:render <id>` (needs ffmpeg). Stills only: `--stills`.

## Placement in "Epicenter Launch Video.mov"

Your edit's product run is `00-film` from **00:15:12** (15.40 s) to the yellow wipe at 64.17 s; the end card starts at 70.07 s.
The re-rendered clips line up frame for frame with what's in the edit, so **replace like for like**: put the new
`00-film.mp4` on the same frame (15.40 s) and it matches the old one's timing, now centred, softer and at 30 fps
(re-apply your 1.27× scale only if you still want it bigger: the new render already fills the width).
The scenes are also available one by one (`01-…11-`), same timing as inside `00-film`.

| Clip | Where (edit time) | How |
|---|---|---|
| `type-01` "A failure of tools, not care." | 08.00–10.60 | Picture-only cutaway (V2) over the founder's problem line; audio carries on. Slide it to land on the line itself. |
| `type-02` "Every student. Remembered." | 24.20–26.40 | Cutaway right after the note saves (02 ends); the Compass bars keep drawing under it and "Who you are" appears as it ends. |
| `type-03` "Not just what you like. What you're great at." | 32.90–35.30 | Cutaway over the end of the matches and the UCL header, before Costs. |
| `type-04` "Built for the IB." | optional | `07-ib-link` already ends on "Built for the IB" (45.3 s); use the card only if you cut 07 short. |
| `type-05` "AI drafts. Counsellors decide." | 51.50–53.70 | Cutaway over the draft roadmap's entrance; cut back just before the "Review and approve 3" tap at 53.75. |
| `end-card-v2` | 70.07 → end (3.83 s available) | Needs 5.6 s with its 2 s hold: start it at 68.30 (over the founder's last beat) or extend the tail by 1.8 s. |

All cards and the end card also come as `_alpha.mov` (ProRes 4444, transparent background) to lay type over footage.

## SFX

`sfx/epicenter-sfx-stem.wav`: 48 kHz / 24-bit stereo, exactly 73.900 s, starts at 00:00:00:00 of the edit. 33 cues
(soft clicks on taps, gentle pops on landings, soft whooshes on fast moves and wipes, ticks on check draws, a shimmer
on waveform → text, one low hit as the logo resolves), timecodes and levels in `sfx/cue-sheet.md`. Synthesised by
`scripts/film/sfx.py` (no samples, nothing downloaded); re-run it after re-timing the edit. `preview-with-sfx.mp4` is
your edit with the stem added at −3 dB; your mix is untouched.
