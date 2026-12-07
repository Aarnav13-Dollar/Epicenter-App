"use client";
// dd-09-dashboard (Demo Day 09, 16:9): "Every counsellor gets one home". Answers pain 02 (5 tools).
// Look: film-out/demo-day/reference/09-1-home.png, 09-2-today.png, 09-3-review.png (1920 viewport);
// laid out here at the app's 1440 desktop layout (sidebar + content) on DesktopSurface.
// Title: an outlined "01" draws its stroke, then "Everything, in one place.". The five tool tags
// from dd-05 (dd/shared TAGS, same positions and tilt) fly along curves onto the real dashboard
// cards and are absorbed into them. Workflow: the dashboard lands; the camera pushes in on Today's
// meetings (cursor hovers the first), then the page scrolls to the review queue and the cursor
// settles on "Awaiting your review" (the app's Pending review queue) with a 2 s hold on its count.
// Real components: AttentionListCard, OverdueCard, AiBadge, Card. Rebuilt (markup copied): sidebar,
// topbar (usePathname/server actions), DigestCard (client state), MiniCalendarCard (reads the
// wall clock). Tinted surfaces neutralised to white (kit.tsx header).
import { Clock, ChevronRight, X } from "lucide-react";
import { AiBadge, Card } from "@epicenter/ui";
import { AttentionListCard } from "@/components/counsellor/attention-list-card";
import { OverdueCard } from "@/components/counsellor/overdue-card";
import { FilmScene } from "@/components/film/timeline";
import { EASE, bezier, curve, lerp, prog, rise } from "@/components/film/motion";
import { DepthDrift, DesktopSurface, DESKTOP, H, TAGS, ToolTag, W } from "@/components/film/dd/shared";
import { COUNSELLOR } from "@/components/film/dd/cast";
import { vo } from "@/components/film/dd/vo";
import { Pointer, Shell, Tap, useSurfacePoint, type P } from "./kit";
import { ATTENTION, AWAITING, DEADLINES, DIGEST, EYEBROW, MEETINGS, OVERDUE } from "./data";

const V = vo("dd-09-dashboard");
export const DURATION = V.duration;
const F2 = 67; // two frames: every beat lands on its word's start + 2 frames
const w = (x: string, n = 1) => V.word(x, n) + F2;
// Beats (ms), from the real take (vo-timings.json, take at 100 ms): every@180 counselor@360 home@1410
// caseload@2430 today's@3160 review@4790 one@5780 place@6060 (ends 6530). Product section pacing: the
// scene ends 0.3 s after the last word plus the 0.6 s overlapping hand-off (OUT). Title on "every";
// tags fly on "home"; the dashboard has landed by "caseload"; the cursor reaches Today's first meeting
// on "today's"; the review count lights on "review" and holds (~1 s) while the voice says "what needs
// review"; the camera pulls back wide on "all in one place" and is settled before OUT. A slow 1.5%
// drift runs under everything, so no frame is ever still.
const REVIEW = w("review");
const T = {
  numeral: 0, title: w("every"), eyebrow: w("counselor"), tagsIn: w("home") - 250, fly: w("home"), titleOut: w("home") + 500,
  dash: w("home") + 200, land: w("home") + 900,
  pushToday: w("today's") - 650, cursorIn: w("today's") - 900, toMeeting: w("today's") - 700,
  scroll: w("today's") + 60, toReview: REVIEW - 800, review: REVIEW,
  pullBack: w("all"), out: DURATION - 600,
};
/** Slow push over the whole scene (1.5%), so holds stay alive. */
const drift = (t: number) => 1 + 0.015 * Math.min(1, Math.max(0, t / DURATION));
const SCROLL = 520;
// The travel from Today down to the review row starts right after "today's" and lands just before
// "review": the longest window the voice allows, on a gentle curve (peak speed ~1.5× average, not 2×),
// at a lower zoom, so the motion blur reads as blur instead of strobing copies.
const SCROLL_DUR = 1520;
const GLIDE = bezier(0.42, 0, 0.58, 1); // CSS px: brings the Requires attention / Overdue / Awaiting row into view

export function Dd09DashboardScene() { return <FilmScene duration={DURATION} width={W} height={H}>{(t) => <Frame t={t} />}</FilmScene>; }

type Cam = { s: number; x: number; y: number };
const O: P = [W / 2, H / 2];
const mix = (a: Cam, b: Cam, p: number): Cam => ({ s: lerp(a.s, b.s, p), x: lerp(a.x, b.x, p), y: lerp(a.y, b.y, p) });
const toFrame = (q: P, c: Cam): P => [O[0] + c.x + c.s * (DESKTOP.k * q[0] - O[0]), O[1] + c.y + c.s * (DESKTOP.k * q[1] - O[1])];

export function Frame({ t }: { t: number }) {
  return (
    <DepthDrift t={t} duration={DURATION} noIn>
      <Title t={t} />
      <Dashboard t={t} />
    </DepthDrift>
  );
}

function Title({ t }: { t: number }) {
  if (t > T.titleOut + 500) return null;
  const draw = prog(t, T.numeral, 1300, EASE.draw);
  const out = prog(t, T.titleOut, 380, EASE.in);
  return (
    <div className="absolute inset-0" style={{ opacity: 1 - out, transform: `translate3d(0, ${-50 * out}px, 0) scale(${drift(t)})`, transformOrigin: "50% 50%", filter: out ? `blur(${(out * 6).toFixed(2)}px)` : undefined }}>
      {/* Outlined numeral: Satoshi Bold outline drawn by its stroke; a faint yellow fill settles in after. */}
      <svg aria-hidden className="absolute" style={{ left: 170, top: 265, overflow: "visible" }} width={640} height={520}>
        <text x={0} y={470} fontSize={560} fontWeight={700} letterSpacing={-30} fill="none" stroke="#000" strokeWidth={3.5} strokeDasharray={1300} strokeDashoffset={1300 * (1 - draw)} style={{ fontFamily: "inherit" }}>01</text>
      </svg>
      <div className="absolute" style={{ left: 900, top: 380, width: 860 }}>
        <p className="text-[22px] font-bold uppercase tracking-[0.14em] text-ink-secondary" style={rise(t, T.eyebrow, { y: 18, blur: 4, dur: 600 })}>Counsellor dashboard</p>
        <h2 className="mt-5 text-[96px] font-bold leading-[1.02] tracking-[-0.03em] text-ink">
          <span className="block" style={rise(t, T.title, { y: 40, blur: 8, dur: 700 })}>Everything,</span>
          <span className="block" style={rise(t, w("one"), { y: 40, blur: 8, dur: 700 })}>in one place.</span>
        </h2>
      </div>
    </div>
  );
}

function Dashboard({ t }: { t: number }) {
  // Targets (surface CSS px), measured from the real elements.
  const [digestRef, digestPt] = useSurfacePoint<HTMLDivElement>(0.12, 0.2);
  const [digestRef2, digestPt2] = useSurfacePoint<HTMLDivElement>(0.62, 0.55);
  const [todayRef, todayPt] = useSurfacePoint<HTMLDivElement>(0.16, 0.12);
  const [calRef, calPt] = useSurfacePoint<HTMLDivElement>(0.3, 0.1);
  const [planRef, planPt] = useSurfacePoint<HTMLDivElement>(0.1, 0.25);
  const [meetRef, meetPt] = useSurfacePoint<HTMLLIElement>(0.35, 0.5);
  const [rowRef] = useSurfacePoint<HTMLDivElement>(0.6, 0.42);
  const [reviewRef, reviewPt] = useSurfacePoint<HTMLDivElement>(0.5, 0.5, "[role=region] > div:first-child > span");

  // Camera: identity → push on Today's meetings → follow the scroll to the review row → hold → pull back.
  const scroll = lerp(0, SCROLL, prog(t, T.scroll, SCROLL_DUR, GLIDE));
  const base: Cam = { s: 0.9, x: 0, y: 0 }; // at rest the whole app sits inside the 5% overscan margin
  // Near-rest framing: Today is readable without a deep push, so the travel down to the review row is
  // mostly the page's own scroll at one scale (calm, and slow enough to read as blur, not copies).
  // The camera holds still while the page scrolls (it never chases a moving target: that doubled the
  // speed and strobed even the sidebar). The sidebar stays put, as in the app.
  const today = { s: 0.97, x: 20, y: 30 };
  const row = today;
  let cam = mix(base, today, prog(t, T.pushToday, 1000, EASE.inOut));
  cam = mix(cam, row, prog(t, T.scroll, SCROLL_DUR, GLIDE));
  // "all in one place": a gentle pull back that keeps the review row where it is (a small move, so no
  // strobing), settled before the hand-off.
  cam = mix(cam, { s: 0.92, x: 20, y: 30 }, prog(t, T.pullBack, T.out - T.pullBack - 40, EASE.inOut)); // a pure zoom-out: no sideways slide
  cam = { ...cam, s: cam.s * drift(t) };

  const enter = prog(t, T.dash, 800, EASE.out);
  const absorb = (i: number) => prog(t, T.land + i * 70, 320); // card accepts the tag
  const tagTargets: (P | null)[] = [planPt, calPt, digestPt2, digestPt, todayPt]; // forms→plan deadlines, outlook→calendar, drive→digest, email→digest title, unrecorded→Today // forms, outlook, drive, email, unrecorded
  const hoverMeeting = t >= T.toMeeting + 700 && t < T.scroll + 200;
  const reviewOn = prog(t, T.review + 80, 360);

  return (
    <>
      <DesktopSurface camera={{ scale: cam.s, x: cam.x, y: cam.y, origin: O }} style={{ opacity: Math.min(1, enter * 1.5), filter: enter < 1 ? `blur(${lerp(10, 0, enter).toFixed(2)}px)` : undefined }}>
        <div className="dd09" style={{ transform: `scale(${lerp(0.965, 1, enter)})`, transformOrigin: "50% 40%" }}>
          {/* Neutralise the app's tinted attention cards to white (palette rule); count pill turns yellow on the hover. */}
          <style>{`.dd09 [role=region]{background:#FDFDFD!important;border-color:rgba(0,0,0,.08)!important}
.dd09 [role=region] [class*="-ink"]{color:#000!important}
.dd09-review [role=region]{box-shadow:0 0 0 ${2 * reviewOn}px rgba(237,192,1,${reviewOn}),0 8px 30px rgba(0,0,0,.06)!important}
.dd09-review [role=region]>div:first-child>span{background:rgba(237,192,1,${reviewOn})!important;transform:scale(${1 + 0.12 * Math.sin(Math.PI * prog(t, T.review + 80, 420))})}`}</style>
          <Shell role="counsellor" active="Dashboard" scroll={scroll}>
            <div className="flex flex-col gap-6">
              <div>
                <p className="text-xs font-bold uppercase tracking-wide text-ink-tertiary">{EYEBROW}</p>
                <h1 className="mt-1 text-3xl font-bold tracking-tight text-ink">Good day, {COUNSELLOR.first}</h1>
              </div>
              <div className="flex flex-col gap-6">
                {/* DigestCard markup (white surface instead of its pink gradient) */}
                <div className="relative rounded-lg border border-border-soft bg-surface-raised p-6 shadow-glass">
                  <div ref={digestRef} className="pointer-events-none absolute inset-0" />
                  <div ref={digestRef2} className="pointer-events-none absolute inset-0" />
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-center gap-2"><h2 className="text-base font-bold text-ink">Daily digest</h2><AiBadge label="AI-generated" /></div>
                    <span className="rounded-md p-1 text-ink-tertiary"><X className="size-4" aria-hidden /></span>
                  </div>
                  <ul className="mt-3 flex flex-col gap-1.5">{DIGEST.map((l) => <li key={l} className="text-sm text-ink-secondary">{l}</li>)}</ul>
                </div>
                <div className="grid grid-cols-3 gap-4">
                  <div ref={todayRef} className="col-span-2">
                    <Card className="h-full">
                      <div className="flex items-center justify-between gap-3"><h2 className="text-sm font-semibold text-ink">Today</h2><p className="text-xs text-ink-secondary">{MEETINGS.length} counselling meetings</p></div>
                      <ul className="mt-3 flex flex-col divide-y divide-border-soft">
                        {MEETINGS.map((m, i) => (
                          <li key={m.name} ref={i === 0 ? meetRef : undefined}>
                            <span className={`-mx-1 flex items-center gap-3 rounded-md px-1 py-2 text-sm ${i === 0 && hoverMeeting ? "bg-surface-muted" : ""}`}>
                              <Clock className="size-4 shrink-0 text-ink-tertiary" aria-hidden />
                              <span className="w-16 shrink-0 font-semibold text-ink">{m.time}</span>
                              <span className="text-ink">{m.name}</span>
                            </span>
                          </li>
                        ))}
                      </ul>
                    </Card>
                  </div>
                  <div ref={calRef}><MiniCalendar /></div>
                </div>
                <div ref={planRef}>
                  <AttentionListCard title="Plan deadlines" description="Closing in the next three weeks on your students' plans." tone="review" items={DEADLINES} emptyLabel="" />
                </div>
                <div ref={rowRef} className="grid items-start gap-4 grid-cols-3">
                  <AttentionListCard title="Requires attention" description="Prioritised by risk and stalled progress." tone="overdue" items={ATTENTION} emptyLabel="" />
                  <OverdueCard students={OVERDUE} />
                  <div ref={reviewRef} className="dd09-review">
                    <AttentionListCard title="Awaiting your review" description="Open the exact task, requirement, or suggestion." tone="review" items={AWAITING} emptyLabel="" />
                  </div>
                </div>
              </div>
            </div>
          </Shell>
          <Pointer t={t} from={[980, 700]} show={[T.cursorIn, Infinity]}
            moves={[{ at: T.toMeeting, dur: 700, to: meetPt }, { at: T.toReview, dur: 750, to: reviewPt }]} />
          <Tap t={t} at={T.review} pt={reviewPt} />
        </div>
      </DesktopSurface>

      {/* The five tool tags from dd-05, flying onto the cards that replace them */}
      {t < T.land + 900 ? TAGS.map((tag, i) => {
        const target = tagTargets[i];
        const appear = prog(t, T.tagsIn + i * 60, 420);
        const p = prog(t, T.fly + i * 80, 900, EASE.inOut);
        const end: P = target ? toFrame(target, cam) : [tag.end[0], tag.end[1]];
        const ctrl: P = [(tag.end[0] + end[0]) / 2 + (i % 2 ? 120 : -120), Math.min(tag.end[1], end[1]) - 160];
        const [x, y] = curve(p, [tag.end[0], tag.end[1]], ctrl, end);
        const gone = absorb(i);
        return (
          <div key={tag.id} className="pointer-events-none absolute left-0 top-0" style={{ transform: `translate3d(${x}px, ${y}px, 0)` }}>
            <ToolTag label={tag.label} dashed={tag.dashed} style={{
              transform: `translate(-50%, -50%) rotate(${lerp(tag.rot, 0, p)}deg) scale(${lerp(1, 0.5, p) * (1 - 0.06 * Math.sin(Math.PI * gone))})`,
              opacity: appear * (1 - gone),
              filter: appear < 1 ? `blur(${lerp(6, 0, appear).toFixed(2)}px)` : p > 0.05 && p < 0.95 ? "blur(0.6px)" : undefined,
            }} />
          </div>
        );
      }) : null}
    </>
  );
}

/** MiniCalendarCard markup for December 2026 with Monday 7th as today (the app reads the clock; white, not reach-bg). */
function MiniCalendar() {
  const start = 29; // Sun 29 Nov
  const cells = Array.from({ length: 42 }, (_, i) => { const d = i < 2 ? start + i : i - 1 <= 31 ? i - 1 : i - 32; const inMonth = i >= 2 && i - 1 <= 31; return { d, inMonth, today: inMonth && d === 7, event: inMonth && d === 11 }; });
  return (
    <div className="flex h-full flex-col rounded-lg border border-border-soft bg-surface-raised p-5 shadow-glass">
      <div className="flex items-center justify-between gap-2"><h2 className="text-sm font-semibold text-ink">December 2026</h2><ChevronRight className="size-4 shrink-0 text-ink-tertiary" /></div>
      <div className="mt-3 grid grid-cols-7 gap-y-1 text-center">
        {["S", "M", "T", "W", "T", "F", "S"].map((d, i) => <span key={i} className="text-[11px] font-semibold uppercase text-ink-tertiary">{d}</span>)}
        {cells.map((c, i) => (
          <div key={i} className="flex flex-col items-center gap-0.5 py-0.5">
            <span className={c.today ? "grid size-6 place-items-center rounded-full border border-ink/25 bg-glass-heavy text-xs font-bold text-ink shadow-glass" : `grid size-6 place-items-center text-xs ${c.inMonth ? "text-ink" : "text-ink-tertiary"}`}>{c.d}</span>
            <span className={`size-1 rounded-full ${c.event ? "bg-ink/60" : "bg-transparent"}`} />
          </div>
        ))}
      </div>
    </div>
  );
}
