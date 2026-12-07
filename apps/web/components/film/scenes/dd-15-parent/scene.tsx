"use client";
// dd-15-parent (Demo Day, 16:9): the generic email thread of scene 07 (THREAD, dd/shared.tsx) scrolls on
// under "Four things. That's it.", collapses into four tiles, and the tiles fly onto the four items of the
// real parent dashboard (Family view, desktop): Who Aniruddh is, Latest notes from the counsellor, Upcoming
// meetings, Assessment scores. Each item lights in turn, one per beat, after the line; the last holds.
// Look: film-out/demo-day/reference/15-1-dashboard … 15-5-assessment-scores.png.
// Real components: Card, CardHeader, CardTitle (@epicenter/ui), CompassScores. The page is
// FamilyDashboard's markup (components/family/family-dashboard.tsx) with fixed data (data.ts), and the
// parent shell is app/parent/layout.tsx's. The four tiles land on the measured section rects.
import { Mail } from "lucide-react";
import { Card, CardHeader, CardTitle } from "@epicenter/ui";
import { CompassScores } from "@/components/compass/compass-scores";
import { FilmScene } from "@/components/film/timeline";
import { EASE, lerp, motionBlur, prog, rise, tween } from "@/components/film/motion";
import { DepthDrift, DesktopSurface, DESKTOP, H, THREAD, W } from "@/components/film/dd/shared";
import { vo } from "@/components/film/dd/vo";
import { MAIN, Shell, useBox } from "../dd-12-universities/shell";
import { CHILD, FACTS, FOUR, NOTES, SCORES, WHO } from "./data";

const V = vo("dd-15-parent");
export const DURATION = V.duration;
// Driven by take 14 ("Parents got a simple view, just the four things that actually matter.").
// The thread collapses so the four tiles and the title land on "four" (+2 frames); the tiles fly onto the
// dashboard's four items on "things"; the items light in turn and stay lit through "actually matter"
// (the scene's one hold, while the voice says it). The dashboard is framed whole (no scrolling), with a
// slow camera drift.
const FOUR_AT = V.word("four") + 67;
const T = { thread: 0, eyebrow: 300, title: FOUR_AT, collapse: FOUR_AT - 320, tiles: FOUR_AT - 120, fly: V.word("things") + 60, flyDur: 650, app: V.word("things") + 120 };
const LIGHT = [0, 1, 2, 3].map((i) => T.fly + T.flyDur + i * 70 - 120 + i * 180);
// Camera: one continuous scroll brings the fourth item (Assessment scores) into view by ~4.3 s (the shell
// clips its content to the viewport, so a zoom-out can't show it), with a slow push. frame = O + (P − O)·s.
const CAM_O: [number, number] = [W * 0.5, H * 0.5];
const camScale = (t: number) => tween(t, T.app, DURATION - T.app, 1, 1.015, EASE.linear);
const SCROLL_END = DURATION - 600 - 150; // done before the hand-off
const K = DESKTOP.k;
const ROW = 72; // thread row height, frame px
const TILE = { w: 500, h: 132, gap: 24, cx: 960, cy: 690 };

export function Dd15ParentScene() { return <FilmScene duration={DURATION} width={W} height={H}>{(t) => <Frame t={t} />}</FilmScene>; }

export function Frame({ t }: { t: number }) {
  return (
    <DepthDrift t={t} duration={DURATION}>
      <Scene t={t} />
    </DepthDrift>
  );
}

type Box = { x: number; y: number; w: number; h: number } | null;
/** One unbroken scroll from the top to the scores, from the app's entrance to SCROLL_END. */
const scrollAt = (t: number, max: number) => tween(t, T.app, SCROLL_END - T.app, 0, max, EASE.inOut);

function Scene({ t }: { t: number }) {
  const [whoRef, who] = useBox<HTMLDivElement>();
  const [notesRef, notes] = useBox<HTMLDivElement>();
  const [meetRef, meet] = useBox<HTMLDivElement>();
  const [scoresRef, scores] = useBox<HTMLElement>();
  const boxes: Box[] = [who, notes, meet, scores];
  // Scroll so each lit item is in view (main shows ~700 px below its top at y=88).
  const scrollMax = scores ? Math.max(0, scores.y - MAIN.parent.y + Math.min(scores.h, 190) - 690) : 0; // the scores header and first rows
  const scroll = scrollAt(t, scrollMax);
  const appIn = prog(t, T.app, 500, EASE.out);
  return (
    <>
      {t < T.fly + 500 ? <Title t={t} /> : null}
      {t >= T.app - 50 ? (
        <div className="absolute inset-0" style={{ opacity: appIn }}>
          <DesktopSurface camera={{ scale: camScale(t), origin: CAM_O }} style={{ filter: motionBlur((tt) => scrollAt(tt, scrollMax), t, 4) }}>
            <Shell role="parent" active="Dashboard" email="" scrollY={scroll}>
              <Dashboard t={t} refs={[whoRef, notesRef, meetRef, scoresRef]} />
            </Shell>
          </DesktopSurface>
        </div>
      ) : null}
      {t >= T.tiles && t < T.fly + T.flyDur + 400 ? <Tiles t={t} boxes={boxes} scroll={scroll} /> : null}
    </>
  );
}

/** Title over the endless thread; the thread collapses at T.collapse. */
function Title({ t }: { t: number }) {
  const out = prog(t, T.fly, 420, EASE.inOut);
  const col = prog(t, T.collapse, 600, EASE.inOut);
  const rows = [...THREAD, ...THREAD, ...THREAD];
  const offset = (t * 0.045) % (ROW * THREAD.length); // slow, endless upward scroll
  return (
    <div className="absolute inset-0" style={{ opacity: 1 - out, filter: out > 0 ? `blur(${(out * 5).toFixed(2)}px)` : undefined }}>
      <div className="absolute inset-x-0 top-[150px] flex flex-col items-center text-center">
        <p className="text-[22px] font-bold uppercase tracking-[0.18em] text-ink-secondary" style={rise(t, T.eyebrow, { y: 14, blur: 4 })}>Parent view</p>
        <h2 className="mt-5 text-[100px] font-bold leading-none tracking-tight text-ink" style={rise(t, T.title - 60, { y: 40, blur: 8, dur: 450 })}>Four things. That&rsquo;s it.</h2>
      </div>
      {/* The thread: a generic inbox list, no names or addresses */}
      <div className="absolute left-1/2 top-[420px] h-[520px] w-[1040px] overflow-hidden rounded-[24px] border border-black/[0.08] bg-[#FFFFFF] shadow-[0_30px_80px_rgba(0,0,0,.05)]"
        style={{ opacity: Math.min(prog(t, T.thread, 500), 1 - col), transform: `translateX(-50%) scale(${lerp(1, 0.6, col)}, ${lerp(1, 0.25, col)})`, transformOrigin: "50% 50%",
          WebkitMaskImage: "linear-gradient(to bottom, transparent 0, #000 70px, #000 450px, transparent 520px)", maskImage: "linear-gradient(to bottom, transparent 0, #000 70px, #000 450px, transparent 520px)" }}>
        <div style={{ transform: `translate3d(0, ${-offset}px, 0)` }}>
          {rows.map((r, i) => (
            <div key={i} className="flex items-center gap-5 border-b border-black/[0.06] px-8" style={{ height: ROW }}>
              <Mail className="size-6 shrink-0 text-ink-tertiary" aria-hidden />
              <span className="w-[180px] shrink-0 truncate text-[20px] font-bold text-ink">{r.from}</span>
              <span className="shrink-0 text-[20px] text-ink">{r.subject}</span>
              <span className="truncate text-[20px] text-ink-tertiary">{r.preview}</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

/** Four tiles grow from the collapsed thread, then fly onto the dashboard's four items. */
function Tiles({ t, boxes, scroll }: { t: number; boxes: Box[]; scroll: number }) {
  const fly = (i: number) => prog(t, T.fly + i * 70, T.flyDur, EASE.inOut);
  return (
    <div aria-hidden className="pointer-events-none absolute inset-0">
      {FOUR.map((label, i) => {
        const grow = prog(t, T.tiles + i * 90, 600, EASE.out);
        const x0 = TILE.cx + (i % 2 ? TILE.gap / 2 : -TILE.gap / 2 - TILE.w);
        const y0 = TILE.cy + (i < 2 ? -TILE.gap / 2 - TILE.h : TILE.gap / 2);
        const b = boxes[i];
        const sc = camScale(t); const cam = (v: number, o: number) => o + (v - o) * sc;
        const to = b ? { x: cam(b.x * K, CAM_O[0]), y: cam((b.y - scroll) * K, CAM_O[1]), w: b.w * K * sc, h: Math.min(b.h, 340) * K * sc } : { x: x0, y: y0, w: TILE.w, h: TILE.h };
        const p = fly(i);
        const x = lerp(x0, to.x, p), y = lerp(y0, to.y, p), w = lerp(TILE.w, to.w, p), h = lerp(TILE.h, to.h, p);
        const fade = 1 - prog(t, T.fly + T.flyDur + i * 70 - 120, 300);
        const label0 = 1 - prog(t, T.fly + i * 70 + 300, 300);
        return (
          <div key={label} className="absolute flex items-center rounded-[20px] border-[1.5px] border-ink bg-[#FFFFFF] px-8 shadow-[0_8px_30px_rgba(0,0,0,.06)]"
            style={{ left: x, top: y, width: w, height: h, opacity: Math.min(1, grow * 1.6) * fade, transform: `scale(${lerp(0.6, 1, grow)})`, transformOrigin: "50% 50%", background: `rgba(255,255,255,${lerp(1, 0.2, p).toFixed(3)})` }}>
            <span className="text-[30px] font-bold leading-tight text-ink" style={{ opacity: label0 }}><span className="mr-3 text-ink-tertiary">0{i + 1}</span>{label}</span>
          </div>
        );
      })}
    </div>
  );
}

function Lit({ t, i, children, innerRef }: { t: number; i: number; children: React.ReactNode; innerRef: React.Ref<HTMLDivElement> }) {
  const on = prog(t, LIGHT[i]!, 350, EASE.out); // items stay lit: all four together is the hold
  return (
    <div ref={innerRef} className="rounded-lg" style={{ boxShadow: on > 0 ? `0 0 0 ${(3 * on).toFixed(2)}px rgba(237,192,1,${on.toFixed(3)}), 0 18px 50px rgba(0,0,0,${(0.08 * on).toFixed(3)})` : undefined, transform: `translate3d(0, ${(-4 * on).toFixed(2)}px, 0)` }}>
      {children}
    </div>
  );
}

function Dashboard({ t, refs }: { t: number; refs: [React.Ref<HTMLDivElement>, React.Ref<HTMLDivElement>, React.Ref<HTMLDivElement>, React.Ref<HTMLElement>] }) {
  const [whoRef, notesRef, meetRef, scoresRef] = refs;
  const scoresOn = prog(t, LIGHT[3]!, 350, EASE.out);
  return (
    <div className="flex flex-col gap-6">
      <div><p className="text-sm font-semibold text-ink-secondary">{CHILD.grade}</p><h1 className="mt-1 text-3xl font-bold tracking-tight text-ink">{CHILD.name}</h1></div>
      <Card><dl className="grid grid-cols-3 gap-5">{FACTS.map(([k, v]) => <div key={k}><dt className="text-xs font-semibold text-ink-secondary">{k}</dt><dd className="mt-0.5 text-base font-semibold text-ink">{v}</dd></div>)}</dl></Card>
      <div className="grid grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)] items-start gap-5">
        <div className="flex flex-col gap-5">
          <Lit t={t} i={0} innerRef={whoRef}><Card><CardTitle>Who {CHILD.first} is</CardTitle><p className="mt-3 max-w-[68ch] text-[17px] leading-[1.7] text-ink">{WHO}</p></Card></Lit>
          <Lit t={t} i={1} innerRef={notesRef}><Card><CardHeader><CardTitle>Latest notes from the counsellor</CardTitle></CardHeader>
            <ul className="flex flex-col gap-5">{NOTES.map(([d, n], i) => <li key={i}><div className="mb-1 flex items-center justify-between gap-2"><span className="text-xs font-semibold text-ink-secondary">{d}</span></div><p className="max-w-[70ch] whitespace-pre-wrap text-sm leading-relaxed text-ink">{n}</p></li>)}</ul></Card></Lit>
        </div>
        <div className="flex flex-col gap-5">
          <Lit t={t} i={2} innerRef={meetRef}><Card><CardHeader><CardTitle>Upcoming meetings</CardTitle></CardHeader><p className="text-sm text-ink-secondary">No meetings booked.</p></Card></Lit>
        </div>
      </div>
      <section ref={scoresRef} aria-label="Assessment scores" className="flex flex-col gap-3 rounded-lg"
        style={{ outline: scoresOn > 0 ? `${(3 * scoresOn).toFixed(2)}px solid rgba(237,192,1,${scoresOn.toFixed(3)})` : undefined, outlineOffset: 10, borderRadius: 20 }}>
        <h2 className="text-lg font-bold text-ink">Assessment scores</h2>
        <CompassScores results={SCORES} />
      </section>
      <div className="h-24" />
    </div>
  );
}
