"use client";
// dd-12-universities (Demo Day v2, 16:9), synced to take 11 (real VO, 13.73 s).
// Title on the spoken words: "Recommendations," / "completely AI-native." → the student's Universities page
// at its desktop layout → the pointer runs Find my best matches (the app's label, PO-approved in place of
// "Recommended") on "read the whole profile" → the run's own "Based on:" line (the whole profile, as the
// app writes it) lands on "profile", the camera pushes in, and its parts are underlined on the words:
// predicted grades on "grades", the Compass on "interests", the intended major on "goals", the
// University & life answers on "context" (word + 2 frames). Then the list scrolls to UCL → UCL →
// "Why this fits you" (its matching reasons shown underlined), while a "One interest test" chip lands on
// "one" over the page header and is struck through on "test". The reasons hold in silence to the end.
// Look: film-out/demo-day/reference/12-1-grid … 12-5-reasons.png (1920×1080 captures).
// Real components: Card, StatusPill, AiBadge, Button (@epicenter/ui), FitRing, Monogram
// (components/universities/fit-ring.tsx). The page markup is UniversitiesBrowser's and UniversityDetail's,
// class for class (both need live data, server actions and the router). Data: data.ts.
// Before the click the list shows no fit (the app's state before a run); the run re-ranks it.
// Underlines start at max(the VO word, the beat the reasons are readable), so placeholder or real
// timings both land after the reasons are on screen.
import {
  Bookmark, BookOpen, Calendar, ChevronLeft, ChevronRight, CircleDollarSign, FileText, Globe, GraduationCap, LayoutList,
  MapPin, Search, Share, Sparkles, Target, Trophy, Users, type LucideIcon,
} from "lucide-react";
import { AiBadge, Button, Card, StatusPill, cn } from "@epicenter/ui";
import { FitRing, Monogram } from "@/components/universities/fit-ring";
import { monogram } from "@/lib/university-format";
import { FilmScene } from "@/components/film/timeline";
import { Rings, Highlight } from "@/components/film/fx";
import { EASE, countUp, depth, lerp, prog, rise, tween } from "@/components/film/motion";
import { DepthDrift, DesktopSurface, H, W } from "@/components/film/dd/shared";
import { vo } from "@/components/film/dd/vo";
import { MAIN, Pointer, Shell, Underline, useBox, type Key } from "./shell";
import { BASED_ON, EMAIL, NOT_VERIFIED, REASONS, UCL, UCL_INDEX, UNIS, type Mark } from "./data";

const V = vo("dd-12-universities");
export const DURATION = V.duration;
const F2 = 67; // word start + 2 frames
const w = (x: string, n = 1) => V.word(x, n) + F2;
const T = {
  eyebrow: 150, line1: w("recommendations"), line2: w("completely"), titleOut: 2450,
  app: 2500, pointer: 2500, chip: V.word("whole") - 120, tap: V.word("whole") + 40, working: V.word("whole") + 190, results: w("profile"),
  push: w("profile") + 300, pushDur: 800, pull: w("context") + 600, pullDur: 700,
  scroll: w("context") + 650, scrollDur: 900, ucl: V.word("one") - 100, tapUcl: V.word("one") - 50, swap: V.word("one") + 120, detail: V.word("one") + 300, focus: V.word("one") + 450, focusDur: 750,
  oneChip: w("one"), strike: w("test"), chipOut: w("anywhere") - 400,
};
const MARKS: Mark[] = ["grades", "interests", "goals", "context"];
const MARK_AT: Record<Mark, number> = Object.fromEntries(MARKS.map((m) => [m, w(m)])) as Record<Mark, number>;
// Which part of the app's own "Based on:" line says each spoken word (data.ts BASED_ON order).
const BASED_MARK: (Mark | null)[] = ["interests", "context", "goals", "grades", null, null, null];
const CHIPS: [string, LucideIcon][] = [["Find my best matches", Sparkles], ["Where am I most competitive?", Trophy], ["Explore my major", GraduationCap]];
const TAB_ICONS: LucideIcon[] = [LayoutList, FileText, CircleDollarSign, Users, BookOpen];
const META_ICONS: LucideIcon[] = [MapPin, GraduationCap, Trophy];
const GLANCE_ICONS: LucideIcon[] = [MapPin, Users, Calendar, Target];
const FILTERS: [string, string][] = [["Country", "All countries"], ["Acceptance rate", "Any acceptance rate"], ["School type", "Any school type"], ["Degrees offered", "Any degree"], ["Application system", "Any system"]];

export function Dd12UniversitiesScene() { return <FilmScene duration={DURATION} width={W} height={H}>{(t) => <Frame t={t} />}</FilmScene>; }

export function Frame({ t }: { t: number }) {
  return (
    <DepthDrift t={t} duration={DURATION}>
      {t < T.app + 300 ? <Title t={t} /> : null}
      {t >= T.app - 100 ? <App t={t} /> : null}
    </DepthDrift>
  );
}

/** Title on the spoken words: "Recommendations, completely AI-native." */
function Title({ t }: { t: number }) {
  const out = prog(t, T.titleOut, 400, EASE.inOut);
  return (
    <div className="absolute inset-0 flex flex-col items-center justify-center text-center" style={{ opacity: 1 - out, transform: `translate3d(0, ${lerp(0, -50, out)}px, 0) scale(${lerp(1, 0.98, out)})`, filter: out > 0 ? `blur(${(out * 6).toFixed(2)}px)` : undefined }}>
      <p className="text-[22px] font-bold uppercase tracking-[0.18em] text-ink-secondary" style={rise(t, T.eyebrow, { y: 14, blur: 4 })}>Universities</p>
      <p className="mt-8 text-[104px] font-bold leading-none tracking-tight text-ink" style={rise(t, T.line1 - 60, { y: 40, blur: 8, dur: 450 })}>Recommendations,</p>
      <p className="mt-8 text-[112px] font-bold leading-none tracking-tight text-ink" style={rise(t, T.line2 - 60, { y: 40, blur: 8, dur: 450 })}>
        completely <Highlight t={t} start={w("ai")} dur={300}>AI-native.</Highlight>
      </p>
    </div>
  );
}

function App({ t }: { t: number }) {
  const [chipRef, chip] = useBox<HTMLSpanElement>();
  const [uclRef, ucl] = useBox<HTMLSpanElement>();
  const [whyRef, why] = useBox<HTMLElement>();
  const [basedRef, based] = useBox<HTMLDivElement>();
  const enter = prog(t, T.app, 700, EASE.out);
  const swap = prog(t, T.swap, 280, EASE.inOut); // list out, then the detail: ~80 ms overlap, never a double exposure
  const dIn = prog(t, T.detail, 450, EASE.out); // detail in, camera still
  // List scroll: brings UCL (8th of the run) up under the pointer. Measured, not guessed.
  const listTarget = ucl ? Math.max(0, ucl.y - MAIN.student.y - 540) : 900;
  const listScroll = tween(t, T.scroll, T.scrollDur, 0, listTarget, EASE.inOut);
  // Detail scroll + push-in: the "Why this fits you" section comes up and the camera settles on it.
  const f = prog(t, T.focus, T.focusDur, EASE.inOut);
  const whyTarget = why ? Math.max(0, why.y - MAIN.student.y - 4) : 420;
  const detailScroll = lerp(0, whyTarget, f);
  const uclAt: [number, number] = ucl ? [ucl.x + ucl.w * 0.35, ucl.y + ucl.h / 2 - listTarget] : [760, 420];
  const keys: Key[] = [
    { at: T.pointer, x: 1180, y: 700 },
    { at: T.chip, x: chip ? chip.x + chip.w * 0.55 : 690, y: chip ? chip.y + chip.h / 2 : 300, dur: 620 },
    { at: T.results + 300, x: 1240, y: 560, dur: 700 },
    { at: T.scroll + T.scrollDur - 400, x: 1240, y: 560, dur: 700 },
    { at: T.ucl, x: uclAt[0], y: uclAt[1], dur: 750 },
  ];
  const detail = t >= T.detail;
  // Push in on the "Based on:" line while it's underlined, then back out for the scroll to UCL.
  const pIn = prog(t, T.push, T.pushDur, EASE.inOut) * (1 - prog(t, T.pull, T.pullDur, EASE.inOut));
  const K = 4 / 3; // surface CSS px → frame px
  const bc: [number, number] = based ? [(based.x + based.w / 2) * K, (based.y + based.h / 2) * K] : [760, 520];
  const cam = lerp(1, 1.42, pIn) * (1 + 0.04 * f);
  return (
    <div className="absolute inset-0" style={{ opacity: Math.min(1, enter * 1.6), transform: `translate3d(0, ${lerp(36, 0, enter)}px, ${lerp(-160, 0, enter)}px)`, filter: enter < 1 ? `blur(${lerp(8, 0, enter).toFixed(2)}px)` : undefined }}>
      <DesktopSurface camera={pIn > 0 ? { scale: cam, origin: bc, x: (W * 0.5 - bc[0]) * pIn, y: (H * 0.48 - bc[1]) * pIn } : { scale: cam, origin: [W * 0.47, H * 0.62] }}>
        <Shell role="student" active="Universities" email={EMAIL}>
          <div className="relative">
            {t < T.swap + 300 ? (
              <div style={{ opacity: 1 - swap, transform: `translate3d(0, ${lerp(0, -24, swap) - listScroll}px, 0)` }}>
                <Browser t={t} chipRef={chipRef} uclRef={uclRef} basedRef={basedRef} />
              </div>
            ) : null}
            {detail ? (
              <div className="absolute inset-x-0 top-0" style={{ opacity: dIn, transform: `translate3d(0, ${lerp(20, 0, dIn) - detailScroll}px, 0)` }}>
                <Detail t={t} whyRef={whyRef} />
              </div>
            ) : null}
          </div>
        </Shell>
        {chip ? <Rings t={t} start={T.tap} x={chip.x + chip.w * 0.55} y={chip.y + chip.h / 2} maxR={56} /> : null}
        <Rings t={t} start={T.tapUcl} x={uclAt[0]} y={uclAt[1]} maxR={56} />
        <Pointer t={t} keys={keys} taps={[T.tap, T.tapUcl]} show={T.pointer} hide={T.swap} />
      </DesktopSurface>
      <OneTestChip t={t} />
    </div>
  );
}

/** Callback to scene 06: "One interest test" lands on "one" over the page header (never over the reasons)
 *  and is struck through on "test". */
function OneTestChip({ t }: { t: number }) {
  if (t < T.oneChip - 100 || t > T.chipOut + 500) return null;
  const inP = prog(t, T.oneChip - 60, 450, EASE.out); const out = prog(t, T.chipOut, 450, EASE.inOut);
  const strike = prog(t, T.strike, 420, EASE.draw);
  return (
    <div className="absolute left-1/2 top-[86px] -translate-x-1/2" style={{ opacity: Math.min(1, inP * 1.6) * (1 - out), transform: `translate3d(-50%, ${lerp(24, 0, inP) + lerp(0, -30, out)}px, 0)`, filter: inP < 1 ? `blur(${lerp(6, 0, inP).toFixed(2)}px)` : undefined }}>
      <span className="relative inline-flex items-center rounded-full border-[1.5px] border-ink bg-[#FDFDFD] px-8 py-3.5 text-[40px] font-bold leading-none text-ink shadow-[0_8px_30px_rgba(0,0,0,.08)]">
        One interest test
        <span aria-hidden className="absolute left-6 right-6 top-1/2 h-[5px] -translate-y-1/2 rounded-full bg-ink" style={{ transformOrigin: "0 50%", transform: `scaleX(${strike})` }} />
      </span>
    </div>
  );
}

function Browser({ t, chipRef, uclRef, basedRef }: { t: number; chipRef: React.Ref<HTMLSpanElement>; uclRef: React.Ref<HTMLSpanElement>; basedRef: React.Ref<HTMLDivElement> }) {
  const ran = t >= T.results;
  const on = t >= T.tap + 120;
  const working = t >= T.working && t < T.results;
  return (
    <div className="flex flex-col gap-8">
      <div className="mx-auto flex w-full max-w-4xl flex-col items-center gap-3 pt-6 text-center">
        <p className="flex items-center gap-1.5 text-sm text-ink-secondary">University <ChevronRight className="size-4" aria-hidden /> <span className="text-ink">Universities</span></p>
        <h1 className="text-4xl font-bold tracking-tight text-ink">Find universities that fit you.</h1>
        <p className="text-ink-secondary">Explore universities, compare the options, and build a list that feels right.</p>
        <div className="mt-3 flex w-full gap-2 rounded-xl border border-black/[0.08] bg-glass p-2 shadow-glass">
          <span className="relative flex-1"><Search className="absolute left-4 top-1/2 size-5 -translate-y-1/2 text-ink-tertiary" aria-hidden />
            <span className="block w-full rounded-lg bg-surface-muted py-3.5 pl-12 pr-4 text-left text-ink-tertiary">Search universities, cities, and countries</span></span>
          <Button type="button" tabIndex={-1} className="min-h-[52px] px-6">Search</Button>
        </div>
        <div className="flex w-full flex-wrap gap-2">
          {CHIPS.map(([label, Icon], i) => (
            <span key={label} ref={i === 0 ? chipRef : undefined} className="inline-flex" style={i === 0 ? { transform: `scale(${t >= T.tap && t < T.tap + 360 ? lerp(0.96, 1, prog(t, T.tap + 180, 180)) : 1})` } : undefined}>
              <span className={cn("inline-flex items-center gap-2 rounded-pill border px-4 py-2.5 text-sm", i === 0 && on ? "border-yellow bg-glass-heavy font-bold text-ink shadow-glass" : "border-border-strong bg-surface-raised text-ink-secondary")}>
                <Icon className="size-4" aria-hidden />{label}
              </span>
            </span>
          ))}
        </div>
        <div className="w-full text-left text-sm" style={{ minHeight: 20 }}>
          {working ? <p className="text-ink-secondary" style={{ opacity: prog(t, T.working, 220) }}>Working out the matches…</p> : null}
        </div>
      </div>

      <div className="grid gap-8 grid-cols-[minmax(0,1fr)_260px]">
        <div className="flex min-w-0 flex-col gap-4">
          {ran ? (
            <div ref={basedRef} className="text-sm text-ink-secondary" style={rise(t, T.results - 60, { y: 12, blur: 4, dur: 450 })}>
              <p><strong className="font-semibold text-ink">Based on:</strong> {BASED_ON.map(([b, rest], i) => { const m = BASED_MARK[i]; const body = <><strong className="font-semibold text-ink">{b}</strong>{rest}</>; return <span key={b}>{m ? <Underline p={prog(t, MARK_AT[m], 420, EASE.inOut)}>{body}</Underline> : body}</span>; })}</p>
              <p>Fit is guidance on how well a university matches, never a prediction of admission.</p>
            </div>
          ) : null}
          <ul className="flex flex-col gap-4" style={{ perspective: 1400 }}>
            {UNIS.map((u, i) => {
              const at = T.results + 120 + Math.min(i, 4) * 70;
              const style = ran ? depth(t, at, { dur: 800, z: -300, blur: 10 }) : { opacity: working ? lerp(1, 0.45, prog(t, T.working, 300)) : 1 };
              return (
                <li key={u.name} style={style}>
                  <Card className="p-5">
                    <div className="flex items-start gap-4">
                      <input type="checkbox" readOnly tabIndex={-1} className="mt-4 size-4 accent-yellow" />
                      <Monogram text={monogram(u.name)} />
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-2">
                          {u.rank ? <span className="text-sm text-ink-secondary">{u.rank}.</span> : null}
                          <span ref={i === UCL_INDEX ? uclRef : undefined} className="text-lg font-bold text-ink">{u.name}</span>
                          <Bookmark className="size-5 text-ink-secondary" aria-hidden />
                        </div>
                        <p className="mt-1 flex items-center gap-1 text-sm text-ink-secondary"><MapPin className="size-3.5" aria-hidden />{u.place}</p>
                      </div>
                      {ran ? <div className="flex items-center gap-3"><StatusPill status={u.band} /><FitRing pct={countUp(t, at + 250, u.fit, 1000)} /></div> : null}
                    </div>
                    <dl className="mt-4 grid grid-cols-3 gap-4">
                      {(["Acceptance", "Students", "Tuition (international)"] as const).map((k, j) => { const v = u.stats[j]!; return (
                        <div key={k} className="flex flex-col-reverse"><dt className="text-xs text-ink-secondary">{k}</dt><dd className={v === NOT_VERIFIED ? "text-sm text-ink-tertiary" : "font-semibold text-ink"}>{v}</dd></div>); })}
                    </dl>
                    {ran ? <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-border-soft pt-3 text-sm text-ink-secondary"><AiBadge label="AI-generated" /><span>{u.line}</span></div> : null}
                  </Card>
                </li>
              );
            })}
          </ul>
        </div>
        <aside className="flex flex-col gap-4">
          {FILTERS.map(([label, v]) => (
            <div key={label} className="flex flex-col gap-1.5 text-sm font-medium text-ink">{label}
              <span className="flex items-center justify-between rounded-md border border-border-strong bg-surface-raised px-3 py-2 font-normal text-ink">{v}<ChevronRight className="size-4 rotate-90 text-ink-secondary" aria-hidden /></span></div>
          ))}
        </aside>
      </div>
    </div>
  );
}

function Detail({ t, whyRef }: { t: number; whyRef: React.Ref<HTMLElement> }) {
  return (
    <div className="flex flex-col">
      <header className="-mx-6 rounded-xl bg-[radial-gradient(60%_120%_at_85%_0%,rgba(237,192,1,.20),transparent_70%),linear-gradient(to_bottom,#F5F5F2,#FDFDFD)] px-6 pb-8 pt-5">
        <span className="inline-flex items-center gap-1 text-sm text-ink-secondary"><ChevronLeft className="size-4" aria-hidden />Back to universities</span>
        <div className="mt-7 flex flex-wrap items-start gap-5">
          <span aria-hidden className="flex size-20 shrink-0 items-center justify-center rounded-lg border border-black/[0.08] bg-glass-heavy text-2xl font-bold text-ink shadow-glass">{monogram(UCL.name)}</span>
          <div className="min-w-0 flex-1 basis-80"><h1 className="text-4xl font-bold tracking-tight text-ink">{UCL.name}</h1>
            <ul className="mt-3 flex flex-wrap gap-x-5 gap-y-1.5 text-sm text-ink-secondary">{UCL.meta.map((m, i) => { const Icon = META_ICONS[i]!; return <li key={m} className="inline-flex items-center gap-1.5"><Icon className="size-4" aria-hidden />{m}</li>; })}</ul></div>
          <div className="flex gap-2"><Button type="button" tabIndex={-1}><Bookmark aria-hidden />Add to list</Button><Button type="button" variant="tertiary" tabIndex={-1}><Share aria-hidden />Share</Button></div>
        </div>
      </header>
      <nav className="-mx-2 flex gap-1 rounded-xl bg-glass-heavy p-1.5">
        {UCL.tabs.map((label, i) => { const Icon = TAB_ICONS[i]!; const on = i === 0; return (
          <span key={label} className={cn("inline-flex shrink-0 items-center gap-2 rounded-pill border px-4 py-2 text-sm", on ? "border-ink/25 bg-glass-heavy font-bold text-ink shadow-glass" : "border-transparent text-ink-secondary")}><Icon className={cn("size-4", on && "fill-yellow/40")} aria-hidden />{label}</span>); })}
      </nav>
      <div className="mt-6 grid gap-8 grid-cols-[minmax(0,1fr)_290px]">
        <div className="flex min-w-0 flex-col gap-9">
          <Card className="flex gap-5"><span aria-hidden className="flex size-12 shrink-0 items-center justify-center rounded-md bg-yellow"><Sparkles className="size-5 text-ink" /></span>
            <div><h2 className="text-lg font-bold text-ink">Epicenter summary</h2><p className="mt-2 leading-relaxed text-ink">{UCL.summary}</p>
              <Button type="button" variant="secondary" className="mt-4" tabIndex={-1}>See my fit</Button></div></Card>
          <section ref={whyRef}>
            <h2 className="mb-4 text-2xl font-bold tracking-tight text-ink">Why this fits you</h2>
            <Card><div className="flex flex-wrap items-start gap-5"><FitRing pct={UCL.fit} />
              <div className="min-w-0 flex-1 basis-72">
                <div className="flex flex-wrap gap-2"><StatusPill status="reach" /><AiBadge label="AI-generated" /></div>
                <p className="mt-3 text-ink">{UCL.paragraph}</p>
                <ul className="mt-3 flex list-disc flex-col gap-1 pl-5 text-sm text-ink-secondary">
                  {REASONS.map((r) => <li key={r.text}>{r.mark ? <Underline p={1}>{r.text}</Underline> : r.text}</li>)}
                </ul>
                <p className="mt-3 text-xs text-ink-tertiary">Guidance on match, never a prediction of admission.</p>
              </div></div></Card>
          </section>
        </div>
        <aside className="flex flex-col gap-5">
          <Card className="p-5"><h2 className="text-lg font-bold tracking-tight text-ink">At a glance</h2><ul className="mt-4 flex flex-col gap-3 text-sm">{UCL.glance.map(([l, v], i) => { const Icon = GLANCE_ICONS[i]!; return <li key={l} className="flex gap-2.5"><Icon className="mt-0.5 size-4 shrink-0 text-ink-secondary" aria-hidden /><span className="text-ink-secondary">{l}: <strong className="text-ink">{v}</strong></span></li>; })}</ul></Card>
          <Card className="p-5"><h2 className="text-lg font-bold tracking-tight text-ink">Rankings</h2><ul className="mt-4 flex flex-col gap-3 text-sm">{UCL.rankings.map(([p, y, r]) => <li key={p} className="flex gap-2.5"><Trophy className="mt-0.5 size-4 shrink-0 text-ink-secondary" aria-hidden /><span className="flex-1 text-ink">{p} <span className="text-ink-tertiary">{y}</span></span><strong>{r}</strong></li>)}</ul></Card>
          <Card className="p-5"><h2 className="text-lg font-bold tracking-tight text-ink">Contact</h2><ul className="mt-4 flex flex-col gap-3 text-sm"><li className="inline-flex items-center gap-2.5 text-ink"><Globe className="size-4 text-ink-secondary" aria-hidden />Official website</li></ul></Card>
        </aside>
      </div>
    </div>
  );
}

