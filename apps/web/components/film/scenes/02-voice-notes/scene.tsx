"use client";
// 02-voice-notes: Record → summary. The signature shot.
// Look: film-out/reference/student-notes-{idle,recording}-phone.png (the real student Notes page).
// Real primitives: Card, Button, AiBadge (@epicenter/ui) and lucide icons, with the class strings of
// AddUpdate (components/student/add-update.tsx), VoiceRecorder (components/counsellor/voice-recorder.tsx)
// and the Notes list item (app/student/notes/page.tsx). VoiceRecorder itself needs MediaRecorder and
// a live /api/voice call, so its three states are reproduced here, markup for markup.
// Film additions (not in the app): the waveform and its melt into the text, the rings on taps,
// and the text box growing to show the whole draft (the app's box is 3 rows and scrolls).
import { useLayoutEffect, useRef, useState } from "react";
import { Bell, Mic, Pause, Search, Sparkles, Square, Trash2 } from "lucide-react";
import { AiBadge, Button, cn } from "@epicenter/ui";
import { FilmScene, PhoneSurface, framed, type Box } from "@/components/film/timeline";
import { Collapse, Rings, press, useAnchor } from "@/components/film/fx";
import { DUR, EASE, lerp, prog, rand, rise, tween } from "@/components/film/motion";
import { NOTE_LINES, SAVED_DATE } from "./data";

export const DURATION = 5600;
// Beats (ms). Everything is still from ~5050: the last 450ms are the hold for the cut.
const T = { card: 80, rec: 320, tap1: 950, live: 1100, tap2: 2500, writing: 2650, melt: 2700, idle: 3150, banner: 3050, type: 3220, tap3: 4130, settle: 4260, badge: 4700 };
const S = 2.2; // canvas px per CSS px: the 342px card becomes 752px, inside the Reels safe area
const LINE = 20; // text-sm line height
const BARS = 34; const BOX_W = 268; const STEP = BOX_W / BARS;
const IDLE_BOX = 78; const FULL_BOX = NOTE_LINES.length * LINE + 18;

/** Voice-like amplitude, deterministic in (bar, t). */
function amp(i: number, t: number) {
  const a = Math.abs(Math.sin(i * 0.9 + t * 0.011) * Math.sin(i * 0.37 - t * 0.0063 + 1.3));
  const phrase = 0.55 + 0.45 * Math.sin(t * 0.0042 + i * 0.12);
  return (0.18 + 0.82 * a) * phrase * (0.85 + 0.3 * rand(i));
}

export function VoiceNotesScene() {
  return <FilmScene duration={DURATION}>{(t) => <Frame t={t} />}</FilmScene>;
}

/** One frame of the scene. A component (not an inline render prop) so its hooks can read t. */
function FrameInner({ t }: { t: number }) {
  const [recRef, recAt] = useAnchor<HTMLSpanElement>({ t, at: T.tap1 });
  const [stopRef, stopAt] = useAnchor<HTMLSpanElement>({ t, at: T.tap2 });
  const [shareRef, shareAt] = useAnchor<HTMLSpanElement>({ t, at: T.tap3 });
  // Measured once: each draft line's real rendered width, so skeleton lines match the text.
  const lineRefs = useRef<(HTMLSpanElement | null)[]>([]); const [widths, setWidths] = useState<number[]>([]);
  useLayoutEffect(() => { void document.fonts.ready.then(() => setWidths(lineRefs.current.map((el) => el?.offsetWidth ?? 0))); }, []);

    const recording = t >= T.live && t < T.writing;
    const writing = t >= T.writing && t < T.idle;
    const pSettle = prog(t, T.settle, 620, EASE.out); // collapse starts fast so no gap opens
    const fadeOut = 1 - prog(t, T.settle - 160, 260); // ≥8 frames at 30fps: no pop // composer-only parts leave before they collapse
    const settled = t >= T.settle;
    // Camera: centred on the card, rises as the draft grows, recentres on the saved note.
    const camY = t < T.settle ? tween(t, T.melt, 800, 250, -40, EASE.inOut) : tween(t, T.settle, 800, -40, 170, EASE.inOut);
    // The topbar parallaxes out faster than the page and fades while the draft needs the room.
    const barOut = t < T.settle ? prog(t, T.melt, 700, EASE.inOut) : 1 - prog(t, T.settle + 200, 600, EASE.inOut);
    const camS = S * (t < T.settle ? tween(t, T.live, 1500, 1, 1.025, EASE.inOut) : tween(t, T.settle, 750, 1.025, 1, EASE.inOut));
    const camX = 64 - 24 * camS;
    // Controls block: idle button (34) → three recording rows (118) → "Writing up" (20) → idle again.
    const ctrlH = t < T.live ? 34 : t < T.writing ? tween(t, T.live, 320, 34, 118) : t < T.idle ? tween(t, T.writing, 260, 118, 20) : tween(t, T.idle, 300, 20, 34);
    const boxH = tween(t, T.melt, 600, IDLE_BOX, FULL_BOX, EASE.inOut);
    const hasText = t >= T.type;
    const waveOn = prog(t, T.live, 300);

    return (<>
      <PhoneSurface x={camX} y={camY} scale={camS}>
        {/* Student topbar (search + notifications), as rendered at phone width */}
        <header className="flex items-center gap-4 px-6 py-4" style={{ ...rise(t, 0, { y: 10, blur: 0 }), opacity: Math.min(prog(t, 0, 600) * 1.6, 1) * (1 - barOut), transform: `translate3d(0, ${-24 * barOut}px, 0)` }}>
          <div className="flex w-full max-w-sm items-center gap-2 rounded-md border border-border-soft bg-surface-raised px-3 py-2 text-left text-sm text-ink-tertiary">
            <Search className="size-4 shrink-0" aria-hidden /><span className="flex-1">Search notes, roadmap, shortlist…</span>
          </div>
          <div className="ml-auto flex items-center gap-2">
            <span className="relative grid size-10 place-items-center rounded-md border border-border-soft bg-surface-raised text-ink-secondary">
              <Bell className="size-4" aria-hidden />
              <span className="absolute right-1.5 top-1.5 grid size-4 place-items-center rounded-full bg-overdue-ink text-[9px] font-bold leading-none text-white">1</span>
            </span>
          </div>
        </header>
        <main className="flex min-w-0 flex-col gap-6 px-6 pb-16">
          <div style={rise(t, 0, { y: 14 })}>
            <p className="text-xs font-bold uppercase tracking-wide text-ink-secondary">Notes</p>
            <h1 className="mt-1 text-3xl font-bold tracking-tight text-ink">Notes</h1>
          </div>

          {/* AddUpdate's Card, which settles into the Notes list item it becomes */}
          <div
            className="rounded-lg border border-border-soft bg-surface-raised"
            style={{
              ...rise(t, T.card, { dur: 750, y: 40, blur: 8, scale: 0.98 }),
              padding: lerp(24, 16, pSettle),
              boxShadow: `0 8px 30px rgba(0,0,0,${lerp(0.06, 0.035, pSettle)}), 0 30px 80px rgba(0,0,0,${0.05 * (1 - pSettle) + 0.03 * prog(t, T.badge, 600)})`,
            }}
          >
            {/* Label row: "Add an update" → the saved note's date, type and AI badge */}
            <div className="relative" style={{ height: settled ? lerp(20, 24, pSettle) : 20 }}>
              <span className="absolute inset-x-0 top-0 text-sm font-semibold text-ink" style={{ opacity: 1 - prog(t, T.settle - 160, 260) }}>Add an update</span>
              {settled ? (
                <div className="absolute inset-x-0 top-0 flex flex-wrap items-center gap-2" style={{ opacity: prog(t, T.settle + 80, 280), transform: `translate3d(0, ${tween(t, T.settle + 80, 420, 8, 0)}px, 0)` }}>
                  <span className="text-sm font-bold text-ink">{SAVED_DATE}</span>
                  <span className="text-xs capitalize text-ink-secondary">Your update</span>
                  <span className="relative inline-flex" style={{ opacity: prog(t, T.badge, 220), transform: `scale(${tween(t, T.badge, 420, 0.6, 1)})`, transformOrigin: "left center" }}>
                    <AiBadge />
                  </span>
                </div>
              ) : null}
            </div>

            {/* VoiceRecorder states + helper text */}
            <Collapse p={1 - pSettle} o={fadeOut}>
              <div className="flex flex-col gap-1.5">
                <div className="relative" style={{ height: ctrlH }}>
                  {t < T.tap1 + 280 || t >= T.idle ? (
                    <div className="absolute left-0 top-0" style={t < T.idle ? { ...rise(t, T.rec, { dur: 520, y: 10, scale: 0.9, blur: 0 }), opacity: Math.min(prog(t, T.rec, 400), 1 - prog(t, T.tap1 + 60, 220, EASE.inOut)) } : { opacity: prog(t, T.idle, 260) }}>
                      <span ref={recRef} className="relative inline-flex" style={{ transform: `scale(${press(t, T.tap1)})` }}>
                        <Button type="button" size="sm" variant="secondary" tabIndex={-1}><Mic aria-hidden />Record meeting</Button>
                      </span>
                    </div>
                  ) : null}
                  {recording || (t >= T.writing && t < T.writing + 240) ? (
                    <div className="absolute left-0 top-0 flex w-full flex-col items-start gap-2" style={{ opacity: t >= T.writing ? 1 - prog(t, T.writing, 240, EASE.inOut) : 1 }}>
                      <div className="flex items-center gap-2" style={rise(t, T.live, { dur: 420, y: 8, blur: 0 })}>
                        <span role="status" className="inline-flex items-center gap-2 rounded-pill border border-error-border bg-error-bg px-3 py-1.5 text-sm font-bold text-error-ink">
                          <span className="size-2.5 rounded-full bg-error-ink" style={{ opacity: 0.55 + 0.45 * Math.cos(((t - T.live) / 2000) * Math.PI * 2) }} aria-hidden />
                          Recording <span aria-hidden>{`0:0${Math.max(0, Math.floor((t - T.live) / 1000))}`}</span>
                        </span>
                        <Button type="button" size="sm" variant="tertiary" tabIndex={-1}><Pause aria-hidden />Pause</Button>
                      </div>
                      <span className="relative inline-flex" style={{ ...rise(t, T.live + 60, { dur: 420, y: 8, blur: 0 }), transform: `${rise(t, T.live + 60, { dur: 420, y: 8, blur: 0 }).transform} scale(${press(t, T.tap2)})` }}>
                        <span ref={stopRef} className="inline-flex"><Button type="button" size="sm" tabIndex={-1}><Square aria-hidden />Stop and summarise</Button></span>
                      </span>
                      <span style={rise(t, T.live + 120, { dur: 420, y: 8, blur: 0 })}><Button type="button" size="sm" variant="ghost" tabIndex={-1}><Trash2 aria-hidden />Discard</Button></span>
                    </div>
                  ) : null}
                  {writing ? <p role="status" className="absolute left-0 top-0 text-sm text-ink-secondary" style={{ opacity: Math.min(prog(t, T.writing + 60, 200), 1 - prog(t, T.idle - 220, 220)) }}>Writing up your meeting…</p> : null}
                </div>
                <p className="text-xs text-ink-secondary">In a meeting with your counsellor? Record it and get a draft note. Once you share it, you both see it.</p>
              </div>
            </Collapse>

            {/* AI draft banner (AddUpdate, recorded = true) */}
            <Collapse p={Math.min(prog(t, T.banner, 450, EASE.inOut), 1 - pSettle)} o={Math.min(prog(t, T.banner + 100, 350), fadeOut)}>
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-border-soft bg-surface-muted px-3 py-2">
                <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-ink"><Sparkles className="size-3.5" aria-hidden />AI draft from your meeting. Check it and edit it, then share.</span>
                <span className="text-xs font-semibold text-ink-secondary underline">Revert to what I wrote</span>
              </div>
            </Collapse>

            {/* The textarea: waveform while recording, then the draft. Becomes the note body. */}
            <div style={{ height: lerp(12, 8, pSettle) }} />
            <div
              className="relative w-full overflow-hidden rounded-md border bg-surface-raised text-sm text-ink"
              style={{ height: lerp(boxH, FULL_BOX - 18, pSettle), borderColor: `rgba(215,215,207,${1 - pSettle})` }}
            >
              <span className="absolute left-3 top-2 text-sm text-ink-tertiary" style={{ opacity: 1 - waveOn }}>Share progress or a question with your counsellor…</span>
              {/* Draft text, line by line, wiping on over its skeleton */}
              <div className="absolute top-2" style={{ left: lerp(12, 0, pSettle), top: lerp(8, 0, pSettle) }}>
                {NOTE_LINES.map((line, j) => {
                  const order = NOTE_LINES.slice(0, j).filter(Boolean).length;
                  const w = prog(t, T.type + order * 75, 340, EASE.draw);
                  return (
                    <div key={j} className="h-5 whitespace-pre leading-5">
                      <span ref={(el) => { lineRefs.current[j] = el; }} className={cn(line.endsWith("steps") || line === "Decisions" ? "text-ink" : "")} style={hasText ? { clipPath: `inset(-2px ${(1 - w) * 100}% -2px -2px)`, opacity: Math.min(1, w * 3) } : { opacity: 0 }}>{line}</span>
                    </div>
                  );
                })}
              </div>
              {/* Waveform → skeleton lines (the melt) */}
              {t >= T.live && widths.length ? <Waveform t={t} widths={widths} offsetX={lerp(12, 0, pSettle)} on={waveOn} /> : null}
            </div>

            {/* Clean up / Share update */}
            <Collapse p={1 - pSettle} o={fadeOut}>
              <div className="flex items-center gap-2">
                <Button type="button" variant="tertiary" size="sm" disabled={!hasText} tabIndex={-1}><Sparkles className="size-4" aria-hidden />Clean up with AI</Button>
                <span ref={shareRef} className="relative inline-flex" style={{ transform: `scale(${press(t, T.tap3)})` }}>
                  <Button type="button" size="sm" disabled={!hasText} tabIndex={-1}>Share update</Button>
                </span>
              </div>
            </Collapse>
          </div>
        </main>
        {/* Tap rings: their own layer, so they outlive the buttons that fade on the tap */}
        {recAt ? <Rings t={t} start={T.tap1} x={recAt.x} y={recAt.y} maxR={90} /> : null}
        {stopAt ? <Rings t={t} start={T.tap2} x={stopAt.x} y={stopAt.y} maxR={90} /> : null}
        {shareAt ? <Rings t={t} start={T.tap3} x={shareAt.x} y={shareAt.y} maxR={80} dur={700} /> : null}
      </PhoneSurface>
    </>);
}

/**
 * Live bars (deterministic amplitude), then each bar flies to a segment of a text line and
 * flattens to a skeleton bar; the text wipes on over it. Coordinates are CSS px in the box.
 */
function Waveform({ t, widths, offsetX, on }: { t: number; widths: number[]; offsetX: number; on: number }) {
  const lines = widths.map((w, j) => ({ j, w })).filter((l) => NOTE_LINES[l.j]);
  // Spread bars across lines in proportion to line length.
  const total = lines.reduce((s, l) => s + l.w, 0);
  const targets: { x: number; y: number; w: number; j: number; order: number }[] = [];
  let acc = 0;
  lines.forEach((l, order) => {
    const n = Math.max(1, Math.round((l.w / total) * BARS));
    for (let k = 0; k < n && targets.length < BARS; k++) targets.push({ x: (l.w / n) * k, y: 8 + LINE * l.j + 10, w: l.w / n - 2, j: l.j, order });
    acc += n;
  });
  while (targets.length < BARS) targets.push(targets[targets.length - 1]!);
  const freeze = Math.min(t, T.melt);
  return (
    <div aria-hidden className="absolute inset-0" style={{ filter: t > T.melt && t < T.melt + 600 ? `blur(${(Math.sin(prog(t, T.melt, 600, EASE.linear) * Math.PI) * 0.45).toFixed(2)}px)` : undefined }}>
      {Array.from({ length: BARS }, (_, i) => {
        const g = targets[i]!;
        const pm = prog(t, T.melt + i * 5, 480, EASE.inOut);
        const h0 = (4 + amp(i, freeze) * 50) * on;
        const x0 = 12 + i * STEP + (STEP - 4) / 2;
        const lineWipe = prog(t, T.type + g.order * 75, 340, EASE.draw);
        // Segment hides as the text wipe passes it.
        const segRight = g.x + g.w; const wipeX = lineWipe * (widths[g.j] ?? 0);
        const fade = pm >= 1 ? Math.max(0, Math.min(1, (segRight - wipeX) / 18)) : 1;
        const x = lerp(x0, offsetX + g.x, pm); const y = lerp(39, g.y, pm);
        const w = lerp(4, g.w, pm); const h = lerp(h0, 7, pm);
        return <span key={i} className="absolute rounded-full" style={{ left: x, top: y - h / 2, width: w, height: h, background: "#000", opacity: fade * lerp(0.88, 0.1, pm) /* lands as a #E6E6E6-looking skeleton, no colour jump */ }} />;
      })}
    </div>
  );
}

/** Content box in layout coordinates: centred and scaled to fill the frame (timeline.tsx Reframe). */
export const BOX: Box = { x0: 64, x1: 816, y0: 172, y1: 1516 };
export const Frame = framed(FrameInner, BOX);
