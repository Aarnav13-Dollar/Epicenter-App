"use client";
// dd-10-profile-notes (Demo Day 10, 16:9): "Every student has one living profile. AI tidies the
// meeting notes, but only the counsellor can save them." Answers pain 01 (retelling the story).
// Look: film-out/demo-day/reference/10-1-grid.png, 10-2/3-overview*.png, 10-5-notes.png,
// 10-6-rough-note.png, 10-7-cleanup-button.png; at the app's 1440 desktop layout on DesktopSurface.
// Title: "Every student, remembered." over a ghost of Aniruddh's card (blur 12 → 0), which sharpens
// into the real Students grid. Workflow: open Aniruddh → Overview scrolls (preferences, activities,
// tests, predicted grades) → Meeting Notes → a rough note is typed → Clean up with AI → the draft
// with the app's "AI-assisted draft" banner → Save note → the note joins the list with the AiBadge.
// Real components: Card, Button, AiBadge. Rebuilt markup (class for class): NoteComposer (server
// actions + Gemini), the notes list item (a server page), StudentsGrid / StudentTabs (router).
// The clean-up output is pre-seeded fixed text (data.ts); nothing calls Gemini.
import { Check, Eye, Lock, Mic, Pencil, Plus, Sparkles, Trash2, Users } from "lucide-react";
import { AiBadge, Button, Card, cn } from "@epicenter/ui";
import { FilmScene } from "@/components/film/timeline";
import { Collapse, press } from "@/components/film/fx";
import { EASE, lerp, prog, rise } from "@/components/film/motion";
import { DepthDrift, DesktopSurface, H, W } from "@/components/film/dd/shared";
import { vo } from "@/components/film/dd/vo";
import { Pointer, REST, Shell, StudentHeader, Tap, camOn, mixCam, swap, useSurfacePoint } from "../dd-09-dashboard/kit";
import { ACHIEVEMENTS, CLEANED, EXTRACURRICULARS, GRADES, NOTES, PREFERENCES, ROUGH, SAVED_DATE, SCORES, STUDENTS, SUBJECTS, TABS } from "./data";

const V = vo("dd-10-profile-notes");
export const DURATION = V.duration;
const PER_CHAR = 40; // readable typing (16 characters, ~0.65 s)
const F2 = 67; // two frames: every beat lands on its word's start + 2 frames
const w = (x: string, n = 1) => V.word(x, n) + F2;
// Beats (ms), from the real take (corrected alignment): every@338 living@1378 profile@1958
// completely@2838 AI@3528 native@3698 (ends 4050). Product section pacing: the scene ends 0.3 s after
// the last word plus the 0.6 s overlapping hand-off (OUT = DURATION − 600), so everything resolves
// under the voice. Title on "every"; the ghost of Aniruddh's workspace sharpens on "living profile";
// the rough note is typed; Clean up with AI is clicked just before "AI" and the AI-assisted draft
// writes on from "AI"; the cursor glides to Save during "native" and saves; the note joins the list
// with the AiBadge before OUT. The deliberate hold is the draft + Save, under "AI native".
// A slow 1.5% drift runs under everything, so no frame is ever still.
const T = {
  title: 80, h2: w("every"), titleOut: 1400, sharpen: w("living") - 360, cursorIn: 1450, toCard: -9999, openCard: -9999, overview: -9999,
  scrollDown: 99999, toTab: 99999, scrollUp: 99999, openNotes: -9999, notes: -9999, toBox: 1500, clickBox: 2080,
  type: 2100, toClean: w("AI") - 670, clean: w("AI") - 120, draft: w("AI"), toSave: w("AI") + 5, save: w("AI") + 445, saved: 0,
  out: DURATION - 600,
};
T.saved = T.save + 70;
const DRAFT_STAGGER = 70, DRAFT_LINE = 260; // the draft writes on in ~0.4 s, so Save lands inside the line
const drift = (t: number) => 1 + 0.015 * Math.min(1, Math.max(0, t / DURATION));
const SCROLL = 360;

export function Dd10ProfileNotesScene() { return <FilmScene duration={DURATION} width={W} height={H}>{(t) => <Frame t={t} />}</FilmScene>; }

export function Frame({ t }: { t: number }) {
  return (
    <DepthDrift t={t} duration={DURATION} noIn>
      <App t={t} />
      <Title t={t} />
    </DepthDrift>
  );
}

function Title({ t }: { t: number }) {
  if (t > T.titleOut + 500) return null;
  const out = prog(t, T.titleOut, 380, EASE.in);
  return (
    <div className="absolute inset-0 grid place-items-center text-center" style={{ opacity: 1 - out, transform: `translate3d(0, ${-50 * out}px, 0) scale(${drift(t)})`, filter: out ? `blur(${(out * 6).toFixed(2)}px)` : undefined }}>
      <div>
        <p className="text-[22px] font-bold uppercase tracking-[0.14em] text-ink-secondary" style={rise(t, T.title, { y: 18, blur: 4, dur: 600 })}>Student profile &amp; notes</p>
        <h2 className="mt-6 text-[104px] font-bold leading-[1.02] tracking-[-0.03em] text-ink" style={rise(t, T.h2, { y: 44, blur: 8, dur: 750 })}>Every student, remembered.</h2>
      </div>
    </div>
  );
}

function App({ t }: { t: number }) {
  const [cardRef] = useSurfacePoint<HTMLDivElement>(0.5, 0.5);
  const [goRef] = useSurfacePoint<HTMLSpanElement>(0.5, 0.5);
  const tabRefs = { "Meeting Notes": useSurfacePoint<HTMLSpanElement>(0.5, 0.55) };
  const [boxRef, boxPt] = useSurfacePoint<HTMLDivElement>(0.3, 0.35);
  const [cleanRef, cleanPt] = useSurfacePoint<HTMLSpanElement>(0.5, 0.5);
  const [saveRef, savePt] = useSurfacePoint<HTMLSpanElement>(0.5, 0.5);
  const [composerRef, composerPt] = useSurfacePoint<HTMLDivElement>(0.5, 0.62);
  const [tabRef] = tabRefs["Meeting Notes"];

  // Ghost: the camera starts close on Aniruddh's card, blurred and faint, then pulls back as it sharpens.
  const sharp = prog(t, T.sharpen, 950, EASE.inOut);
  // The ghost is never still: it eases in from a closer, lower framing from t = 0 (a 4% push), then pulls back as it sharpens.
  let cam = mixCam(mixCam({ s: 1.17, x: 0, y: 95 }, { s: 1.12, x: 0, y: 60 }, prog(t, 0, T.sharpen, EASE.out)), REST, sharp);
  // (camera ends below with the slow drift)
  cam = mixCam(cam, { s: 0.98, x: 0, y: 30 }, prog(t, T.scrollDown, 1100, EASE.inOut)); // reading the profile
  cam = mixCam(cam, REST, prog(t, T.toTab, 800, EASE.inOut));
  cam = mixCam(cam, camOn(composerPt, 1.14, [960, 520]), prog(t, T.sharpen, 1450, EASE.inOut)); // onto the composer, one slow move with the sharpen (no strobing)
  cam = mixCam(cam, camOn(composerPt, 1.06, [960, 470]), prog(t, T.save, 520, EASE.inOut)); // room for the saved note
  cam = { ...cam, s: cam.s * drift(t) };
  const scroll = lerp(0, SCROLL, prog(t, T.scrollDown, 1100, EASE.inOut)) * (1 - prog(t, T.scrollUp, 750, EASE.inOut));

  const grid = swap(t, -1000, T.openCard + 150);
  const student = swap(t, T.overview);
  const overview = 1 - prog(t, T.openNotes + 50, 260, EASE.inOut);
  const notes = swap(t, T.openNotes + 240, Infinity, 300); // ~70 ms overlap: no double exposure
  // The typed rough note stays until the draft has started writing on (crossfade, no empty box).
  // The typed rough note clears (200 ms) just before the draft writes on: no double exposure.
  const typedText = t < T.draft + 120 ? ROUGH.slice(0, Math.max(0, Math.floor((t - T.type) / PER_CHAR))) : "";
  // The typed note lifts away as the draft wipes in over it: no empty box between the two states.
  const typedO = 1 - prog(t, T.draft - 100, 220);
  const draftOn = prog(t, T.draft, 260);
  const focused = t >= T.clickBox && t < T.save;
  const saved = prog(t, T.saved, 300, EASE.out);
  const composerReset = t >= T.saved;

  return (
    <DesktopSurface camera={{ scale: cam.s, x: cam.x, y: cam.y }} style={{ opacity: lerp(0.28, 1, sharp), filter: sharp < 1 ? `blur(${lerp(12, 0, sharp).toFixed(2)}px)` : undefined }}>
      <Shell role="counsellor" active="Students" scroll={scroll}>
        <div className="relative">
          {/* Students grid (StudentsGrid markup) */}
          <div className="absolute inset-x-0 top-0 flex flex-col gap-6" style={{ opacity: grid }}>
            <div className="flex items-center justify-between gap-3">
              <div><p className="text-xs font-bold uppercase tracking-wide text-ink-tertiary">Students</p><h1 className="mt-1 text-3xl font-bold tracking-tight text-ink">Your caseload</h1></div>
              <span className="inline-flex items-center rounded-md border border-border-strong bg-surface-raised px-3 py-1.5 text-sm font-bold text-ink">Select</span>
            </div>
            <ul className="grid grid-cols-3 gap-4">
              {STUDENTS.map((s, i) => (
                <li key={s.name}>
                  <div ref={i === 0 ? cardRef : undefined} className="relative flex h-full flex-col rounded-lg border border-border-soft bg-surface-raised p-5 text-left shadow-glass" style={i === 0 ? { transform: `scale(${press(t, T.openCard)})` } : undefined}>
                    <span className="text-base font-bold text-ink">{s.name}</span>
                    <span className="mt-1 text-sm text-ink-secondary">{s.sub}</span>
                    <span ref={i === 0 ? goRef : undefined} className="mt-4 w-fit text-sm font-semibold text-ink">Go to student →</span>
                  </div>
                </li>
              ))}
            </ul>
          </div>

          {/* The student workspace */}
          <div className="flex flex-col gap-6" style={{ opacity: student }}>
            <StudentHeader name={STUDENTS[0]!.name} sub={STUDENTS[0]!.sub} tabs={TABS} active={t >= T.openNotes ? "Meeting Notes" : "Overview"} tabRef={(l) => (l === "Meeting Notes" ? tabRef : undefined)} />
            <div className="relative">
              <div className="absolute inset-x-0 top-0" style={{ opacity: overview }}><Overview /></div>
              <div className="flex flex-col gap-4" style={{ opacity: notes }}>
                {/* NoteComposer (components/counsellor/note-composer.tsx) */}
                <div ref={composerRef}>
                  <Card>
                    <div className="flex flex-col gap-4">
                      <h2 className="text-sm font-semibold text-ink">New meeting note</h2>
                      <div className="flex gap-2">
                        <Button size="sm" variant="secondary" tabIndex={-1}><Mic aria-hidden />Record meeting</Button>
                        <Button size="sm" variant="tertiary" tabIndex={-1}><Mic aria-hidden />Hold to dictate</Button>
                      </div>
                      <Collapse p={composerReset ? 1 - prog(t, T.saved - 100, 260) : draftOn} o={composerReset ? 1 - prog(t, T.saved - 100, 260) : draftOn} gap={0}>
                        <div className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-border-soft bg-surface-muted px-3 py-2">
                          <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-ink"><Sparkles className="size-3.5" aria-hidden />AI-assisted draft. Review and edit, then save. The badge stays once saved.</span>
                          <span className="text-xs font-semibold text-ink-secondary underline">Revert to what I typed</span>
                        </div>
                      </Collapse>
                      <div ref={boxRef} className={cn("relative w-full rounded-md border bg-surface-raised px-3 py-2 text-sm text-ink", focused ? "border-yellow ring-2 ring-yellow/60" : "border-border-strong")} style={{ minHeight: 104 }}>
                        {!typedText && !draftOn && t < T.type ? <span className="text-ink-tertiary">Type the session up in your own words…</span> : null}
                        {typedText ? <span className="absolute left-3 top-2 whitespace-pre" style={{ opacity: typedO, transform: `translate3d(0, ${-6 * (1 - typedO)}px, 0)` }}>{typedText}<Caret t={t} on={focused && t < T.draft - 100} /></span> : null}
                        {t >= T.draft && !composerReset ? (
                          <div>{CLEANED.map((line, i) => {
                            const w = prog(t, T.draft + i * DRAFT_STAGGER, DRAFT_LINE, EASE.draw);
                            return <div key={i} className="leading-6" style={{ clipPath: `inset(-2px ${(1 - w) * 100}% -2px -2px)` }}>{line}</div>;
                          })}</div>
                        ) : null}
                        {composerReset ? <span className="text-ink-tertiary" style={{ opacity: prog(t, T.saved + 100, 300) }}>Type the session up in your own words…</span> : null}
                      </div>
                      <label className="inline-flex w-fit items-center gap-2 text-sm text-ink-secondary"><span className="size-4 rounded border border-border-strong bg-surface-raised" />Also add to Google Calendar</label>
                      <div className="flex flex-wrap items-center justify-between gap-3">
                        <div className="inline-flex rounded-md border border-border-soft bg-surface-muted p-1">
                          {([["Shared", Eye], ["Family", Users], ["Counsellor only", Lock]] as const).map(([l, Icon], i) => (
                            <span key={l} className={cn("inline-flex items-center gap-1.5 rounded px-3 py-1.5 text-sm", i === 0 ? "bg-surface-raised font-semibold text-ink shadow-sm" : "text-ink-secondary")}><Icon className="size-3.5" aria-hidden />{l}</span>
                          ))}
                        </div>
                        <div className="flex items-center gap-2">
                          <span ref={cleanRef} className="inline-flex" style={{ transform: `scale(${press(t, T.clean)})` }}><Button size="sm" variant="tertiary" tabIndex={-1} disabled={!typedText && !draftOn}><Sparkles className="size-4" aria-hidden />Clean up with AI</Button></span>
                          <span ref={saveRef} className="inline-flex" style={{ transform: `scale(${press(t, T.save)})` }}><Button size="sm" tabIndex={-1} disabled={!typedText && !(draftOn && !composerReset)}>Save note</Button></span>
                        </div>
                      </div>
                    </div>
                  </Card>
                </div>

                {/* Notes list (app/counsellor/students/[id]/notes/page.tsx item markup) */}
                <ul className="flex flex-col gap-3">
                  <Collapse p={saved} o={prog(t, T.saved + 40, 260)} gap={0}>
                    <li className="rounded-lg border border-border-soft bg-surface-raised p-4" style={{ boxShadow: `0 0 0 ${2 * (1 - prog(t, T.saved + 1400, 800))}px rgba(237,192,1,${0.9 * (1 - prog(t, T.saved + 1400, 800))})` }}>
                      <NoteHead date={SAVED_DATE} vis="Shared" badge={t >= T.saved + 110} badgeP={prog(t, T.saved + 110, 240)} />
                      <p className="whitespace-pre-wrap text-sm text-ink">{CLEANED.join("\n")}</p>
                    </li>
                  </Collapse>
                  {NOTES.map((n, i) => (
                    <li key={i} className="rounded-lg border border-border-soft bg-surface-raised p-4">
                      <NoteHead date={n.date} vis={n.vis} />
                      <p className="whitespace-pre-wrap text-sm text-ink">{n.text}</p>
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          </div>
        </div>
      </Shell>
      <Pointer t={t} from={[880, 560]} show={[T.cursorIn, T.save + 250]} clicks={[T.clickBox, T.clean, T.save]}
        moves={[
          { at: T.toBox, dur: 560, to: boxPt },
          { at: T.toClean, dur: 520, to: cleanPt },
          { at: T.toSave, dur: 420, to: savePt },
        ]} />
      <Tap t={t} at={T.clean} pt={cleanPt} />
      <Tap t={t} at={T.save} pt={savePt} />
    </DesktopSurface>
  );
}

function Caret({ t, on }: { t: number; on: boolean }) {
  return <span aria-hidden className="ml-px inline-block h-[1.05em] w-[1.5px] translate-y-[0.15em] bg-ink" style={{ opacity: on ? (Math.floor(t / 450) % 2 ? 0.2 : 1) : 0 }} />;
}

function NoteHead({ date, vis, badge, badgeP = 1 }: { date: string; vis: string; badge?: boolean; badgeP?: number }) {
  return (
    <div className="mb-2 flex flex-wrap items-center gap-2">
      <span className="text-sm font-bold text-ink">{date}</span>
      <span className="text-xs capitalize text-ink-tertiary">Meeting</span>
      {badge ? <span className="inline-flex" style={{ opacity: badgeP, transform: `scale(${lerp(0.7, 1, badgeP)})`, transformOrigin: "left center" }}><AiBadge /></span> : null}
      <span className="ml-auto inline-flex items-center gap-1 rounded-pill border border-border-strong bg-surface-muted px-2.5 py-1 text-[11px] font-bold text-ink-secondary">
        {vis === "Family" ? <Users className="size-3" aria-hidden /> : <Eye className="size-3" aria-hidden />} {vis}
      </span>
    </div>
  );
}

/** Overview tab (app/counsellor/students/[id]/page.tsx), from 10-2/10-3-overview. */
function Overview() {
  const label = "text-xs font-bold uppercase tracking-wide text-ink-tertiary";
  return (
    <div className="flex flex-col gap-4">
      <Card>
        <div className="flex items-start justify-between gap-3">
          <div><p className="text-sm text-ink-secondary">Profile completion</p><p className="mt-1 text-3xl font-bold tracking-tight text-ink">100%</p></div>
          <Button size="sm" tabIndex={-1}>Edit profile</Button>
        </div>
        <div className="mt-4 h-1.5 overflow-hidden rounded-pill bg-surface-muted"><div className="h-full w-full rounded-pill bg-yellow" /></div>
        <p className="mt-4 inline-flex items-center gap-2 text-sm text-ink"><Check className="size-4" aria-hidden />Nothing is missing from this profile.</p>
      </Card>
      <div className="grid grid-cols-2 gap-4">
        <Card>
          <h2 className="text-lg font-semibold text-ink">Preferences</h2><p className="text-sm text-ink-secondary">Direction and destinations.</p>
          <dl className="mt-4 flex flex-col gap-2">{PREFERENCES.map(([k, v]) => <div key={k}><dt className={label}>{k}</dt><dd className="text-sm text-ink">{v}</dd></div>)}</dl>
        </Card>
        <Card>
          <h2 className="text-lg font-semibold text-ink">Extracurriculars</h2><p className="text-sm text-ink-secondary">Activities, roles, and duration.</p>
          <ul className="mt-4 flex flex-col gap-2">{EXTRACURRICULARS.map(([a, b]) => <li key={a} className="text-sm text-ink"><span className="font-semibold">{a}</span><span className="text-ink-secondary"> · {b}</span></li>)}</ul>
        </Card>
        <Card>
          <h2 className="text-lg font-semibold text-ink">Test scores &amp; academic history</h2><p className="text-sm text-ink-secondary">Scores and subjects.</p>
          <div className="mt-4 flex gap-2">{SCORES.map((s) => <span key={s} className="rounded-pill border border-border-strong bg-surface-muted px-2.5 py-1 text-xs font-bold text-ink">{s}</span>)}</div>
          <p className={cn(label, "mt-4")}>Subjects</p><p className="text-sm text-ink">{SUBJECTS}</p>
          <div className="mt-4 flex items-center justify-between"><p className={label}>IB predicted grades</p><span className="inline-flex items-center gap-1 text-sm font-semibold text-ink"><Pencil className="size-3.5" aria-hidden />Edit</span></div>
          <ul className="mt-2 flex flex-col gap-1">{GRADES.map(([s, g]) => <li key={s} className="flex justify-between text-sm text-ink"><span>{s}</span><span className="font-semibold">{g}</span></li>)}</ul>
        </Card>
        <Card>
          <div className="flex items-start justify-between"><div><h2 className="text-lg font-semibold text-ink">Achievements &amp; awards</h2><p className="text-sm text-ink-secondary">Prizes, results and recognition, at any level.</p></div>
            <span className="inline-flex items-center gap-1 rounded-md border border-border-strong px-3 py-1.5 text-sm font-bold text-ink"><Plus className="size-4" aria-hidden />Add</span></div>
          <ul className="mt-4 flex flex-col divide-y divide-border-soft">{ACHIEVEMENTS.map(([a, b, c]) => (
            <li key={a} className="flex items-start justify-between gap-3 py-3"><div><p className="text-sm font-semibold text-ink">{a}</p><p className="text-sm text-ink-secondary">{b}</p><p className="text-sm text-ink">{c}</p></div>
              <div className="flex gap-4 text-ink-secondary"><Pencil className="size-4" aria-hidden /><Trash2 className="size-4" aria-hidden /></div></li>
          ))}</ul>
        </Card>
      </div>
    </div>
  );
}
