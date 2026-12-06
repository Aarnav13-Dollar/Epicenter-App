# Epicenter launch film: animated platform shots

Every clip is the real Epicenter platform (its components, copy and Aniruddh / Lakshmi / Aarnav demo
data), animated. Built and rendered by `pnpm film:render` from the dev-only `/film` routes
(`NEXT_PUBLIC_FILM_MODE=1`); the motion style is the `epicenter-motion` skill
(`.claude/skills/epicenter-motion/`). Reference screenshots of the live app are in `reference/`.

## Formats

| File | What |
|---|---|
| `<id>.mp4` | H.264, CRF 16, 60 fps, 1080×1920 (wide-frame: 1920×1080), white `#FDFDFD` background |
| `<id>_alpha.mov` | ProRes 4444 with alpha: UI only, transparent background, for compositing |
| `stills/<id>.png` | Hero frame, for thumbnails |

Each scene ends on ~0.5 s of stillness: cut anywhere in it. Nothing important sits in the bottom 20%
or right 15% (Reels safe zones). No captions or voiceover text are baked in.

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
| `end-card` | Close | Rings collapse into the Epicenter mark, the lockup sets, highlight under "Epicenter", "Built at Indus. For every Indus student." 2 s hold. | |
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
