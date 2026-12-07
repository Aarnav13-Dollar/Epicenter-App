"use client";
// 09-approve: AI drafts, counsellor decides. Look: film-out/reference/counsellor-roadmap-draft-*.png,
// counsellor-roadmap-approve-dialog-desktop.png, counsellor-roadmap-approved-desktop.png.
// Markup is RoadmapDraftPanel's (components/counsellor/roadmap-generator.tsx): the yellow-topped
// draft card, editable tasks with Why, "Review and approve N", and the strong confirmation dialog;
// then the roadmap's task rows with the counsellor's TaskStatusBadge styling. The order is the
// product's rule: nothing reaches the student until the counsellor approves.
import { Calendar, Check, Circle, Trash2 } from "lucide-react";
import { Button, Card, CardDescription, CardTitle } from "@epicenter/ui";
import { FilmScene, PhoneSurface, framed, type Box } from "@/components/film/timeline";
import { Cursor, Rings, press, useAnchor } from "@/components/film/fx";
import { EASE, lerp, prog, rise, tween } from "@/components/film/motion";
import { FIRST, MILESTONE, REQUEST, TASKS, WINDOW } from "./data";

export const DURATION = 5000;
const T = { card: 0, sheen: 650, pan: 1050, cursor: 1250, tap1: 2050, dialog: 2180, tap2: 2950, close: 3050, settle: 3150 };
const S = 2.0;
const field = "rounded-md border border-border-strong bg-surface-raised px-3 py-2 text-sm text-ink";

export function ApproveScene() { return <FilmScene duration={DURATION}>{(t) => <Frame t={t} />}</FilmScene>; }

function FrameInner({ t }: { t: number }) {
  const [reviewRef, reviewAt] = useAnchor<HTMLSpanElement>({ t, at: T.tap1 });
  const [approveRef, approveAt] = useAnchor<HTMLSpanElement>({ t, at: T.tap2 });
  const dOpen = Math.min(prog(t, T.dialog, 260), 1 - prog(t, T.close, 220));
  const panY = tween(t, T.pan, 900, 140, -520, EASE.inOut); // the roadmap appears where the eye already is
  // Canvas position of a surface point, for the cursor (drawn outside the surface).
  const toCanvas = (p: { x: number; y: number }): [number, number] => [64 - 24 * S + p.x * S, panY + p.y * S];
  return (
    <>
      <PhoneSurface x={64 - 24 * S} y={panY} scale={S}>
        <div className="relative px-6">
          {/* The draft */}
          <div style={{ ...rise(t, T.card, { y: 50, blur: 8, dur: 750 }), ...(t >= T.settle ? { opacity: 1 - prog(t, T.settle, 250), filter: `blur(${(prog(t, T.settle, 250) * 6).toFixed(2)}px)` } : {}) }}>
            <Card className="relative overflow-hidden border-t-4 border-t-yellow">
              <Sheen t={t} />
              <CardTitle>Draft roadmap: {WINDOW.label}</CardTitle>
              <CardDescription>&ldquo;{REQUEST}&rdquo;. {WINDOW.from} to {WINDOW.to}. {FIRST} can&rsquo;t see this draft.</CardDescription>
              <p className="mt-3 text-xs text-ink-secondary">Built from rules and the student&rsquo;s record.</p>
              <div className="mt-5"><div className={`${field} w-full font-bold`}>{MILESTONE}</div>
                <ul className="mt-2 flex flex-col divide-y divide-border-soft">{TASKS.map((task, i) => (
                  <li key={task.title} className="flex gap-3 py-3" style={rise(t, T.card + 250 + i * 90, { y: 16, blur: 0 })}>
                    <span className="mt-2.5 grid size-4 shrink-0 place-items-center rounded-[3px] bg-yellow"><Check className="size-3 text-ink" strokeWidth={3} aria-hidden /></span>
                    <div className="flex min-w-0 flex-1 flex-col gap-2">
                      <div className={field}>{task.title}</div>
                      <div className={`${field} inline-flex w-fit items-center gap-6`}>{task.due}<Calendar className="size-4" aria-hidden /></div>
                      <p className="text-sm text-ink-secondary"><span className="font-semibold text-ink">Why: </span>{task.why}</p>
                      <span className="w-fit text-xs text-ink-secondary underline underline-offset-2">Based on</span>
                    </div>
                  </li>
                ))}</ul>
              </div>
              <div className="mt-5 flex flex-wrap items-center gap-2 border-t border-border-soft pt-4">
                <span ref={reviewRef} className="inline-flex" style={{ transform: `scale(${press(t, T.tap1)})` }}><Button tabIndex={-1}><Check aria-hidden />Review and approve {TASKS.length}</Button></span>
                <Button variant="ghost" tabIndex={-1}><Trash2 aria-hidden />Discard draft</Button>
              </div>
            </Card>
          </div>

          {/* After approval: the tasks on Aniruddh's roadmap */}
          {t >= T.settle ? (
            <div className="absolute inset-x-6 top-[380px]" style={{ opacity: prog(t, T.settle + 180, 380), transform: `translate3d(0, ${tween(t, T.settle + 180, 600, 30, 0)}px, 0)` }}>
              <p className="text-xs font-bold uppercase tracking-wide text-ink-secondary">Roadmap</p>
              <Card className="mt-3"><h2 className="text-lg font-bold text-ink">{MILESTONE}</h2>
                <ul className="mt-2 flex flex-col divide-y divide-border-soft">{TASKS.map((task, i) => (
                  <li key={task.title} className="flex flex-wrap items-center gap-3 py-4" style={{ opacity: prog(t, T.settle + 320 + i * 110, 400), transform: `translate3d(0, ${tween(t, T.settle + 320 + i * 110, 600, 26, 0)}px, 0)` }}>
                    <div className="min-w-0 flex-1"><p className="text-sm font-medium text-ink">{task.title}</p><p className="text-xs text-ink-secondary">{task.dueShort}</p></div>
                    <span className="inline-flex items-center gap-1.5 rounded-pill border border-border-strong bg-surface-muted px-2.5 py-1 text-xs font-semibold text-ink-secondary"><Circle className="size-3.5" aria-hidden />Not started</span>
                  </li>
                ))}</ul>
              </Card>
            </div>
          ) : null}
        </div>
        {reviewAt ? <Rings t={t} start={T.tap1} x={reviewAt.x} y={reviewAt.y} maxR={90} /> : null}

        {/* The confirmation (strong, centred), over a paper veil: the film is white-only */}
        {t >= T.dialog && t < T.close + 240 ? (<>
          <div className="absolute -inset-x-20 -top-[400px] h-[2400px]" style={{ background: "rgba(253,253,253,.8)", opacity: dOpen }} />
          <div className="absolute inset-x-4" style={{ top: (reviewAt?.y ?? 900) - 300, opacity: dOpen, transform: `scale(${lerp(0.97, 1, prog(t, T.dialog, 300))})` }}>
            <div className="rounded-xl border border-black/[0.08] bg-glass-heavy p-6 shadow-glass-float">
              <h2 className="text-lg font-semibold text-ink">Add {TASKS.length} tasks to {FIRST}&rsquo;s roadmap?</h2>
              <p className="mt-2 text-sm text-ink-secondary">{FIRST} sees the task names, dates and what you left in &ldquo;What {FIRST} reads&rdquo;, and is notified. Each one still needs your confirmation when it&rsquo;s done.</p>
              <div className="mt-5 flex justify-end gap-2">
                <Button variant="tertiary" tabIndex={-1}>Keep editing</Button>
                <span ref={approveRef} className="inline-flex" style={{ transform: `scale(${press(t, T.tap2)})` }}><Button tabIndex={-1}>Approve and add</Button></span>
              </div>
            </div>
          </div>
          {approveAt ? <Rings t={t} start={T.tap2} x={approveAt.x} y={approveAt.y} maxR={80} dur={700} /> : null}
        </>) : null}
      </PhoneSurface>

      {/* The counsellor's pointer */}
      {reviewAt && t < T.settle + 200 ? (() => {
        const a = toCanvas(reviewAt), b = approveAt ? toCanvas(approveAt) : a;
        const toB = t >= T.tap1 + 300;
        return <div style={{ opacity: 1 - prog(t, T.close, 300) }}>
          <Cursor t={t} path={toB ? { start: T.tap1 + 350, dur: 450, from: [a[0], a[1]], to: [b[0], b[1]], bend: 40 } : { start: T.cursor, dur: 700, from: [980, 1500], to: [a[0], a[1]], bend: 60 }} tapAt={toB ? T.tap2 : T.tap1} size={56} />
        </div>;
      })() : null}
    </>
  );
}

/** A single, faint light sweep across the draft: "this was drafted for you", factual, not magical. */
function Sheen({ t }: { t: number }) {
  const p = prog(t, T.sheen, 1100, EASE.inOut);
  if (p <= 0 || p >= 1) return null;
  return <span aria-hidden className="pointer-events-none absolute inset-y-0 w-1/3" style={{ left: `${lerp(-40, 110, p)}%`, background: "linear-gradient(100deg, transparent, rgba(237,192,1,.10), transparent)" }} />;
}

/** Content box in layout coordinates: centred and scaled to fill the frame (timeline.tsx Reframe). */
export const BOX: Box = { x0: 64, x1: 747, y0: 60, y1: 1340 };
export const Frame = framed(FrameInner, BOX);
