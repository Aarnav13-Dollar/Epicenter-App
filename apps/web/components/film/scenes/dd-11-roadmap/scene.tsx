"use client";
// dd-11-roadmap (Demo Day 11, 16:9): "A student ticks a task, the counsellor confirms it, and only
// then is it done." Answers pain 02 (forms and email chains) with the product's tick-then-confirm rule.
// Look: film-out/demo-day/reference/11-1…11-6 (test-account states) and Aniruddh's real roadmap
// (film-out/reference/student-roadmap-desktop.png), at the app's 1440 desktop layout.
// Title: the mechanism itself. Three pills, Ticked → Pending review → Confirmed, connect left to
// right and only the last fills yellow; "Tick. Then confirm." Then the pills shrink into a small
// overlay that tracks the state on screen. Workflow: the student marks the Term 1 report task done
// with evidence (the Mark done dialog, a file, Submit for review) → "Waiting for counsellor review"
// with the evidence thumbnail (hold) → the counsellor's view of the same task → Confirm → Complete.
// Rebuilt markup (class for class): MarkDoneDialog (Radix + server action), the roadmap rows
// (server pages), ConfirmTask (server action). Status pills neutralised (kit Pill): pending is
// white + ink, complete is yellow; the app's pink/green tints are off-palette for the film.
import { FileText, Plus, Sparkles, X } from "lucide-react";
import { Button, Card } from "@epicenter/ui";
import { FilmScene } from "@/components/film/timeline";
import { Collapse, press } from "@/components/film/fx";
import { EASE, bezier, lerp, prog, rise } from "@/components/film/motion";
import { DepthDrift, DesktopSurface, H, W } from "@/components/film/dd/shared";
import { vo } from "@/components/film/dd/vo";
import { Pill, Pointer, REST, Shell, StudentHeader, Tap, camOn, mixCam, swap, useSurfacePoint } from "../dd-09-dashboard/kit";
import { EVIDENCE_FILE, HERO, MILESTONE, TASKS, type Status } from "./data";

const V = vo("dd-11-roadmap");
export const DURATION = V.duration;
const F2 = 67; // two frames: every beat lands on its word's start + 2 frames
const w = (x: string, n = 1) => V.word(x, n) + F2;
// Beats (ms), from the real take (corrected alignment): roadmap@546 forms@1846 chains@2626
// student@3506 ticks@3806 task@4256 confirms@5486 done@6826 (ends 6996). Product section pacing: the
// scene ends 0.3 s after the last word plus the 0.6 s overlapping hand-off (OUT = DURATION − 600).
// The process-line title is up from the start and docks by "student"; the student's Mark done click
// lands on "ticks" (overlay: Ticked); the dialog opens with the evidence already attached, Submit for
// review → "Pending review" right after "task"; the counsellor's view holds on "Awaiting your review"
// under "the counselor confirms it", the Confirm click lands on "confirms" (the app's own
// "Confirming…" while it saves); Complete + the Confirmed pill fill yellow on "done".
// A slow 1.5% drift runs under the whole scene, so no frame is ever still.
const T = {
  pills: 150, line1: 550, line2: 950, fill: 1350, title: 1150, titleOut: 2120, dock: 2420, student: 2780, push: 2780,
  cursorIn: 3000, toMark: w("ticks") - 800, mark: w("ticks"), dialog: w("ticks") + 120, toFile: -9999, file: -9999, fileShown: w("ticks") + 120,
  toSubmit: w("ticks") + 120, submit: w("ticks") + 560, close: w("ticks") + 640, pending: w("ticks") + 700,
  swapOut: w("confirms") - 560, counsellor: w("confirms") - 340, cursor2In: w("confirms") - 520, toConfirm: w("confirms") - 600,
  confirm: w("confirms"), complete: w("done"), out: DURATION - 600,
};
const drift = (t: number) => 1 + 0.015 * Math.min(1, Math.max(0, t / DURATION));
const STEPS = ["Ticked", "Pending review", "Confirmed"] as const;

export function Dd11RoadmapScene() { return <FilmScene duration={DURATION} width={W} height={H}>{(t) => <Frame t={t} />}</FilmScene>; }

export function Frame({ t }: { t: number }) {
  return (
    <DepthDrift t={t} duration={DURATION} noIn>
      <div className="absolute inset-0" style={{ transform: `scale(${drift(t)})`, transformOrigin: "50% 50%" }}>
        <App t={t} />
        <Process t={t} />
      </div>
    </DepthDrift>
  );
}

/** The process line: big as the title, then docked as a small overlay tracking the on-screen state. */
function Process({ t }: { t: number }) {
  const dock = prog(t, T.dock, 1050, bezier(0.42, 0, 0.58, 1)); // slow enough not to strobe under motion blur
  const titleOut = prog(t, T.titleOut, 380, EASE.in);
  // Live state for the overlay: 0 none, 1 ticked, 2 pending, 3 confirmed.
  const state = t >= T.complete ? 3 : t >= T.pending ? 2 : t >= T.mark ? 1 : 0;
  // Title layout (frame px) → overlay layout (bottom centre, inside the 5% safe area).
  const big = { y: 440, k: 1, gap: 120 }, small = { y: 968, k: 0.42, gap: 50 };
  // While it is the title, the process line drifts up 16 px and its gaps open 12 px: never a still frame.
  const idle = prog(t, 0, T.dock, EASE.linear);
  const k = lerp(big.k, small.k, dock), y = lerp(big.y - 16 * idle, small.y, dock), gap = lerp(big.gap + 12 * idle, small.gap, dock);
  const widths = [250, 420, 330].map((w) => w * k);
  const total = widths.reduce((a, b) => a + b, 0) + gap * 2;
  let x = W / 2 - total / 2;
  const pos = widths.map((w) => { const c = x + w / 2; x += w + gap; return c; });
  const titleFill = prog(t, T.fill, 420) * (1 - dock);
  return (
    <>
      {/* Overlay plate, behind the docked pills */}
      <div className="absolute rounded-pill border border-black/[0.08] bg-[#FDFDFD]/95 shadow-[0_8px_30px_rgba(0,0,0,.08)]" style={{ left: W / 2 - total / 2 - 26, width: total + 52, top: small.y - 38, height: 76, opacity: prog(t, T.dock + 650, 400) }} />
      {/* Connectors */}
      {[0, 1].map((i) => {
        const a = pos[i]! + widths[i]! / 2 + 10 * k, b = pos[i + 1]! - widths[i + 1]! / 2 - 10 * k;
        const draw = prog(t, i ? T.line2 : T.line1, 450, EASE.draw);
        const lit = state > i + 1 || (dock === 0 && draw > 0);
        return <div key={i} className="absolute h-[3px] rounded-pill" style={{ left: a, top: y - 1.5, width: Math.max(0, (b - a) * draw), background: lit ? "#000" : "rgba(0,0,0,.25)" }} />;
      })}
      {STEPS.map((label, i) => {
        const inP = prog(t, T.pills + i * 400, 600);
        const done = state > i + 1 || (state === 3 && i === 2);
        const active = state === i + 1;
        const yellow = i === 2 ? Math.max(titleFill, state === 3 ? prog(t, T.complete, 400) : 0) : 0;
        return (
          <div key={label} className="absolute flex items-center justify-center rounded-pill font-bold"
            style={{ left: pos[i]! - widths[i]! / 2, top: y - 46 * k, width: widths[i], height: 92 * k, fontSize: 40 * k,
              border: `${Math.max(1.5, 3 * k)}px solid ${dock < 1 || active || done || yellow ? "#000" : "rgba(0,0,0,.28)"}`,
              background: `rgba(237,192,1,${yellow})`, color: dock < 1 || active || done || yellow ? "#000" : "rgba(0,0,0,.45)",
              opacity: Math.min(1, inP * 1.6), transform: `translate3d(0, ${lerp(24, 0, inP)}px, 0) scale(${active ? 1 + 0.06 * Math.sin(Math.PI * prog(t, i === 0 ? T.mark : T.pending, 360)) : 1})` }}>
            {label}
          </div>
        );
      })}
      {t < T.titleOut + 500 ? (
        <h2 className="absolute inset-x-0 text-center text-[92px] font-bold tracking-[-0.03em] text-ink" style={{ top: 560 - 16 * prog(t, 0, T.dock, EASE.linear), ...rise(t, T.title, { y: 36, blur: 8, dur: 700 }), opacity: Math.min(1, prog(t, T.title, 700) * 1.6) * (1 - titleOut) }}>
          Tick. Then confirm.
        </h2>
      ) : null}
    </>
  );
}

function App({ t }: { t: number }) {
  const [rowRef, rowPt] = useSurfacePoint<HTMLLIElement>(0.5, 0.5);
  const [markRef, markPt] = useSurfacePoint<HTMLSpanElement>(0.5, 0.5);
  const [fileRef] = useSurfacePoint<HTMLSpanElement>(0.5, 0.5);
  const [submitRef, submitPt] = useSurfacePoint<HTMLSpanElement>(0.5, 0.5);
  const [cRowRef, cRowPt] = useSurfacePoint<HTMLLIElement>(0.5, 0.5);
  const [confirmRef, confirmPt] = useSurfacePoint<HTMLSpanElement>(0.5, 0.5);

  // One slow push across the whole student part (no recentring for the dialog: at this gentle scale the
  // centred dialog stays centred, and stacked fast camera moves strobed under motion blur).
  let cam = mixCam(REST, camOn(rowPt, 1.04, [960, 560]), prog(t, T.push, T.swapOut - T.push, EASE.inOut));
  // Each screen keeps its own camera: switching one shared camera mid-crossfade made the fading
  // student screen jump (a one-frame pop at the swap).
  const cCam = mixCam(camOn(cRowPt, 1.1, [960, 470]), camOn(cRowPt, 1.13, [960, 470]), prog(t, T.counsellor, T.out - T.counsellor, EASE.inOut));
  const studentO = swap(t, T.student, T.swapOut);
  const counsellorO = swap(t, T.counsellor);
  const enter = prog(t, T.student, 700);
  const dialog = Math.min(prog(t, T.dialog, 260), 1 - prog(t, T.close, 240, EASE.inOut));

  return (
    <>
      {/* Student */}
      {t < T.swapOut + 500 ? (
        <DesktopSurface camera={{ scale: cam.s, x: cam.x, y: cam.y }} style={{ opacity: studentO, filter: enter < 1 ? `blur(${lerp(10, 0, enter).toFixed(2)}px)` : undefined }}>
          <Shell role="student" active="Roadmap">
            <div className="flex flex-col gap-6">
              <div><p className="text-xs font-bold uppercase tracking-wide text-ink-secondary">Roadmap</p><h1 className="mt-1 text-3xl font-bold tracking-tight text-ink">Your roadmap</h1></div>
              <Card>
                <h2 className="mb-3 text-base font-bold text-ink">{MILESTONE}</h2>
                <ul className="divide-y divide-border-soft">
                  {TASKS.map((task, i) => {
                    const hero = i === HERO; const pending = hero && t >= T.pending;
                    const status: Status | "pending" = pending ? "pending" : task.status;
                    return (
                      <li key={task.title} ref={hero ? rowRef : undefined} className="py-4">
                        <div className="flex items-center gap-3">
                          <div className="min-w-0 flex-1"><p className="text-sm font-medium text-ink">{task.title}</p><p className="text-xs text-ink-tertiary">{task.due}</p></div>
                          {hero ? (
                            <span className="relative inline-flex">
                              <Pill kind="todo" label="To do" style={{ opacity: 1 - prog(t, T.pending, 260) }} />
                              <span className="absolute right-0 top-0" style={{ opacity: prog(t, T.pending + 60, 300) }}><Pill kind="pending" label="Waiting for counsellor review" /></span>
                            </span>
                          ) : <StudentPill status={status as Status} />}
                          {task.status !== "complete" ? <span ref={hero ? markRef : undefined} className="inline-flex" style={hero ? { transform: `scale(${press(t, T.mark)})` } : undefined}><Button size="sm" tabIndex={-1}>Mark done</Button></span> : null}
                        </div>
                        {hero ? (
                          <Collapse p={prog(t, T.pending, 480, EASE.out)} o={prog(t, T.pending + 120, 360)} gap={12}>
                            <div className="flex items-center gap-3"><EvidenceThumb /></div>
                          </Collapse>
                        ) : null}
                      </li>
                    );
                  })}
                </ul>
              </Card>
            </div>
          </Shell>

          {/* Mark done dialog (MarkDoneDialog markup), centred on the 1440×810 viewport over a paper veil */}
          {t >= T.dialog - 20 && t < T.close + 300 ? (
            <>
              <div className="absolute left-0 top-0 h-[1300px] w-[1440px]" style={{ background: "rgba(253,253,253,.78)", opacity: dialog }} />
              <div className="absolute left-[460px] top-[200px] w-[520px] rounded-xl border border-black/[0.08] bg-glass p-6 shadow-glass-float" style={{ opacity: dialog, transform: `scale(${lerp(0.96, 1, prog(t, T.dialog, 320))})` }}>
                <span className="absolute right-4 top-4 text-ink-tertiary"><X className="size-4" aria-hidden /></span>
                <div className="mb-4 flex flex-col gap-1.5">
                  <h2 className="text-xl font-semibold tracking-tight text-ink">Mark done</h2>
                  <p className="text-sm text-ink-secondary">&ldquo;{TASKS[HERO]!.title}&rdquo;. Your counsellor confirms it after review.</p>
                </div>
                <div className="flex flex-col gap-4">
                  <div className="flex flex-col gap-1.5 text-sm font-medium text-ink">
                    <span>Evidence <span className="font-normal text-ink-tertiary">(optional, image or PDF)</span></span>
                    <span className="flex items-center gap-3">
                      <span ref={fileRef} className="rounded-md border border-border-strong bg-surface-muted px-3 py-1.5 text-sm font-semibold text-ink" style={{ transform: `scale(${press(t, T.file)})` }}>Choose File</span>
                      <span className="text-sm font-normal text-ink">{t >= T.fileShown ? <span style={{ opacity: prog(t, T.fileShown, 240) }}>{EVIDENCE_FILE}</span> : <span className="text-ink-tertiary">No file chosen</span>}</span>
                    </span>
                  </div>
                  <div className="flex flex-col gap-1.5 text-sm font-medium text-ink">
                    <span>Comment <span className="font-normal text-ink-tertiary">(optional)</span></span>
                    <div className="h-[76px] w-full rounded-md border border-border-strong bg-surface-raised px-3 py-2.5 text-ink-tertiary">Anything your counsellor should know…</div>
                  </div>
                  <div className="mt-2 flex justify-end gap-2">
                    <Button type="button" variant="tertiary" tabIndex={-1}>Cancel</Button>
                    <span ref={submitRef} className="inline-flex" style={{ transform: `scale(${press(t, T.submit)})` }}><Button tabIndex={-1}>Submit for review</Button></span>
                  </div>
                </div>
              </div>
            </>
          ) : null}
          <Pointer t={t} from={[1000, 700]} show={[T.cursorIn, T.swapOut - 250]} clicks={[T.mark, T.submit]}
            moves={[{ at: T.toMark, dur: 750, to: markPt }, { at: T.toSubmit, dur: 420, to: submitPt }]} />
          <Tap t={t} at={T.mark} pt={markPt} />
          <Tap t={t} at={T.submit} pt={submitPt} />
        </DesktopSurface>
      ) : null}

      {/* Counsellor: the same student's roadmap */}
      {t >= T.counsellor - 20 ? (
        <DesktopSurface camera={{ scale: cCam.s, x: cCam.x, y: cCam.y }} style={{ opacity: counsellorO }}>
          <Shell role="counsellor" active="Students">
            <div className="flex flex-col gap-6">
              <StudentHeader name="Aniruddh Kulkarni" sub="Grade 11 · Economics" tabs={["Overview", "Meeting Notes", "Compass", "Plan", "Roadmap", "Universities", "Shortlist", "Applications", "Documents", "Family"]} active="Roadmap" />
              <div className="flex flex-wrap items-center justify-end gap-2">
                <span className="inline-flex items-center gap-2 rounded-md border border-border-strong bg-surface-raised px-4 py-2 text-sm font-bold text-ink"><Sparkles className="size-4" aria-hidden />Help me generate a roadmap</span>
                <span className="inline-flex items-center gap-1 rounded-md border border-border-strong bg-surface-raised px-4 py-2 text-sm font-bold text-ink"><Plus className="size-4" aria-hidden />Add milestone</span>
                <Button tabIndex={-1}><Plus aria-hidden />Add task</Button>
              </div>
              <Card>
                <div className="mb-3 flex items-center justify-between gap-3"><h2 className="text-base font-bold text-ink">{MILESTONE}</h2><span className="text-xs text-ink-tertiary">{t >= T.complete ? 3 : 2}/{TASKS.length} complete</span></div>
                <div className="mb-4 h-2 overflow-hidden rounded-pill bg-surface-muted"><div className="h-full rounded-pill bg-yellow" style={{ width: `${lerp(2 / 7, 3 / 7, prog(t, T.complete + 100, 700, EASE.draw)) * 100}%` }} /></div>
                <ul className="divide-y divide-border-soft">
                  {TASKS.map((task, i) => {
                    const hero = i === HERO;
                    return (
                      <li key={task.title} ref={hero ? cRowRef : undefined} className="flex items-center gap-3 py-3" style={hero ? { background: `rgba(237,192,1,${0.08 * prog(t, T.complete, 300) * (1 - prog(t, T.complete + 1600, 900))})` } : undefined}>
                        <div className="min-w-0 flex-1"><p className="text-sm font-medium text-ink">{task.title}</p><p className="text-xs text-ink-tertiary">{task.due}</p></div>
                        {hero ? (
                          <span className="relative inline-flex items-center gap-3">
                            <span className="inline-flex items-center gap-3" style={{ opacity: 1 - prog(t, T.complete, 260) }}>
                              <Pill kind="pending" label="Awaiting your review" />
                              <span ref={confirmRef} className="inline-flex rounded-md bg-yellow px-3 py-1.5 text-sm font-bold text-ink" style={{ transform: `scale(${press(t, T.confirm)})`, opacity: t >= T.confirm + 150 ? 0.75 : 1 }}>{t >= T.confirm + 150 ? "Confirming…" : "Confirm"}</span>
                            </span>
                            <span className="absolute right-0" style={{ opacity: prog(t, T.complete + 60, 320), transform: `scale(${lerp(0.85, 1, prog(t, T.complete + 60, 380))})`, transformOrigin: "right center" }}><Pill kind="complete" label="Complete" /></span>
                          </span>
                        ) : <CounsellorPill status={task.status} />}
                      </li>
                    );
                  })}
                </ul>
              </Card>
            </div>
          </Shell>
          <Pointer t={t} from={[1180, 640]} show={[T.cursor2In, T.out - 300]} clicks={[T.confirm]} moves={[{ at: T.toConfirm, dur: 600, to: confirmPt }]} />
          <Tap t={t} at={T.confirm} pt={confirmPt} />
        </DesktopSurface>
      ) : null}
    </>
  );
}

function StudentPill({ status }: { status: Status }) {
  return status === "complete" ? <Pill kind="complete" label="Complete" /> : status === "in_progress" ? <Pill kind="todo" label="In progress" /> : <Pill kind="todo" label="To do" />;
}
function CounsellorPill({ status }: { status: Status }) {
  return status === "complete" ? <Pill kind="complete" label="Complete" /> : status === "in_progress" ? <Pill kind="todo" label="In progress" /> : <Pill kind="notStarted" label="Not started" />;
}

/** The evidence thumbnail (96×72, the app's image thumbnail box): a scan of a report, drawn. */
function EvidenceThumb() {
  return (
    <span className="block h-[72px] w-[96px] overflow-hidden rounded-md border border-border-soft bg-white p-2">
      <span className="block h-2 w-full rounded-sm bg-yellow" />
      <span className="mt-1.5 block h-1 w-4/5 rounded bg-ink/20" /><span className="mt-1 block h-1 w-3/5 rounded bg-ink/20" />
      <span className="mt-1 block h-1 w-4/5 rounded bg-ink/20" /><span className="mt-1 block h-1 w-2/5 rounded bg-ink/20" />
      <span className="mt-1.5 flex items-center gap-1 text-[7px] font-bold text-ink/60"><FileText className="size-2.5" aria-hidden />Term 1</span>
    </span>
  );
}

