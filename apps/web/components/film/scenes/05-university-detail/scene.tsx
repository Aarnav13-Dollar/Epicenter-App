"use client";
// 05-university-detail: UCL. Look: film-out/reference/student-ucl-{overview,costs}-*.png.
// Markup is UniversityDetail's hero band, tab bar, Epicenter summary and fit card, and the Costs
// chart (components/universities/university-detail.tsx, university-charts.tsx). Real components:
// FitRing, StatusPill, Card, Button; monogram() from lib/university-format. UCL has one cost line,
// so the app draws a single full-width bar and no donut: the film grows that bar.
import { BookOpen, Bookmark, ChevronLeft, CircleDollarSign, FileText, GraduationCap, LayoutList, MapPin, Share, Sparkles, Trophy, Users, type LucideIcon } from "lucide-react";
import { Button, Card, StatusPill, cn } from "@epicenter/ui";
import { FitRing } from "@/components/universities/fit-ring";
import { monogram } from "@/lib/university-format";
import { FilmScene, PhoneSurface, framed, type Box } from "@/components/film/timeline";
import { EASE, countUp, lerp, prog, rise, tween } from "@/components/film/motion";
import { UCL } from "./data";

export const DURATION = 4700;
const T = { band: 0, mono: 150, name: 380, meta: 560, buttons: 800, tabs: 950, overview: 1150, fit: 1350, switch: 2150, costs: 2400, bar: 2650 };
const S = 1.9, W = 440;
const TAB_ICONS: LucideIcon[] = [LayoutList, FileText, CircleDollarSign, Users, BookOpen];
const META_ICONS: LucideIcon[] = [MapPin, GraduationCap, Trophy];

export function UniversityDetailScene() { return <FilmScene duration={DURATION}>{(t) => <Frame t={t} />}</FilmScene>; }

function FrameInner({ t }: { t: number }) {
  const sw = prog(t, T.switch, 700, EASE.inOut); // Overview → Costs
  const costsOn = t >= T.switch + 120;
  // Parallax scroll: the hero moves up slower than the content below it.
  const heroY = lerp(0, -170, sw), contentY = heroY; // tabs dock, the hero scrolls away under them
  const gbp = countUp(t, T.bar, UCL.tuitionGBP, 1000);
  return (
    <PhoneSurface x={60} y={150} scale={S} width={W}>
      <div className="flex flex-col px-6">
        <header className="-mx-6 rounded-xl bg-[radial-gradient(60%_120%_at_85%_0%,rgba(237,192,1,.20),transparent_70%),linear-gradient(to_bottom,#F5F5F2,#FDFDFD)] px-6 pb-8 pt-5"
          style={{ opacity: prog(t, T.band, 500) * (1 - sw), transform: `translate3d(0, ${heroY}px, 0)` }}>
          <span className="inline-flex items-center gap-1 text-sm text-ink-secondary" style={{ opacity: prog(t, T.band + 150, 400) }}><ChevronLeft className="size-4" aria-hidden />Back to universities</span>
          <div className="mt-7 flex flex-wrap items-start gap-5">
            <span aria-hidden className="flex size-20 shrink-0 items-center justify-center rounded-lg border border-black/[0.08] bg-glass-heavy text-2xl font-bold text-ink shadow-glass"
              style={{ opacity: prog(t, T.mono, 300), transform: `scale(${tween(t, T.mono, 600, 0.6, 1)})` }}>{monogram(UCL.name)}</span>
            <div className="min-w-0 flex-1 basis-60">
              <h1 className="text-4xl font-bold tracking-tight text-ink" style={rise(t, T.name, { y: 16 })}>{UCL.name}</h1>
              <ul className="mt-3 flex flex-wrap gap-x-5 gap-y-1.5 text-sm text-ink-secondary">{UCL.meta.map((m, i) => {
                const Icon = META_ICONS[i]!; const p = prog(t, T.meta + i * 70, 500);
                return <li key={m} className="inline-flex items-center gap-1.5" style={{ opacity: p, transform: `translate3d(${lerp(-18, 0, p)}px,0,0)` }}><Icon className="size-4" aria-hidden />{m}</li>;
              })}</ul>
            </div>
            <div className="flex gap-2" style={rise(t, T.buttons, { y: 10, blur: 0 })}>
              <Button type="button" tabIndex={-1}><Bookmark aria-hidden />Add to list</Button>
              <Button type="button" variant="tertiary" tabIndex={-1}><Share aria-hidden />Share</Button>
            </div>
          </div>
        </header>

        <div style={{ transform: `translate3d(0, ${contentY}px, 0)` }}>
          <nav aria-label="University sections" className="-mx-2 flex gap-1 overflow-hidden rounded-xl bg-glass-heavy p-1.5" style={rise(t, T.tabs, { y: 12, blur: 0 })}>
            {UCL.tabs.map((label, i) => {
              const Icon = TAB_ICONS[i]!; const on = costsOn ? i === 2 : i === 0;
              return <span key={label} className={cn("inline-flex shrink-0 items-center gap-2 rounded-pill border px-4 py-2 text-sm", on ? "border-ink/25 bg-glass-heavy font-bold text-ink shadow-glass" : "border-transparent text-ink-secondary")}
                style={i === 2 ? { transform: `scale(${t >= T.switch && t < T.switch + 360 ? lerp(0.96, 1, prog(t, T.switch + 180, 180)) : 1})` } : undefined}><Icon className={cn("size-4", on && "fill-yellow/40")} aria-hidden />{label}</span>;
            })}
          </nav>

          <div className="relative mt-6">
            {/* Overview */}
            <div className="flex flex-col gap-9" style={{ opacity: 1 - prog(t, T.switch, 300), filter: sw > 0 && sw < 1 ? `blur(${(sw * 4).toFixed(2)}px)` : undefined, position: costsOn ? "absolute" : undefined, inset: 0 }}>
              <div style={rise(t, T.overview)}>
                <Card className="flex gap-5"><span aria-hidden className="flex size-12 shrink-0 items-center justify-center rounded-md bg-yellow"><Sparkles className="size-5 text-ink" /></span>
                  <div><h2 className="text-lg font-bold text-ink">Epicenter summary</h2><p className="mt-2 leading-relaxed text-ink">{UCL.summary}</p>
                    <Button type="button" variant="secondary" className="mt-4" tabIndex={-1}>See my fit</Button></div></Card>
              </div>
              <section style={rise(t, T.fit)}>
                <h2 className="mb-4 text-2xl font-bold tracking-tight text-ink">Why this fits you</h2>
                <Card><div className="flex flex-wrap items-start gap-5"><FitRing pct={countUp(t, T.fit + 200, UCL.fit, 900)} />
                  <div className="min-w-0 flex-1 basis-60"><StatusPill status={UCL.band} />
                    <ul className="mt-3 list-disc pl-5 text-sm text-ink-secondary">{UCL.reasons.map((r) => <li key={r}>{r}</li>)}</ul></div></div></Card>
              </section>
            </div>
            {/* Costs */}
            {costsOn ? (
              <section style={{ ...rise(t, T.costs, { y: 60, blur: 8, dur: 700 }) }}>
                <h2 className="mb-4 text-2xl font-bold tracking-tight text-ink">Tuition and living costs</h2>
                <Card><div className="flex flex-col gap-4">
                  <div className="w-full rounded-md border border-border-strong bg-surface-raised px-3 py-2.5 text-sm text-ink">{UCL.costYear}</div>
                  <div>
                    <div className="mb-1.5 flex items-center justify-between gap-3 text-sm"><span className="inline-flex items-center gap-2 text-ink-secondary"><GraduationCap className="size-4" aria-hidden />Tuition</span>
                      <span className="text-right font-semibold text-ink">£{gbp.toLocaleString("en-GB")}<span className="block text-xs font-normal text-ink-tertiary" style={{ opacity: prog(t, T.bar + 800, 300) }}>{UCL.tuitionINR}</span></span></div>
                    <div className="h-2 overflow-hidden rounded-pill bg-surface-muted"><div className="h-full rounded-pill" style={{ width: `${prog(t, T.bar, 1000, EASE.draw) * 100}%`, background: "#EDC001" }} /></div>
                  </div>
                  <p className="text-xs text-ink-secondary" style={{ opacity: prog(t, T.bar + 900, 400) }}>{UCL.costNote}</p>
                </div></Card>
              </section>
            ) : null}
          </div>
        </div>
      </div>
    </PhoneSurface>
  );
}

/** Content box in layout coordinates: centred and scaled to fill the frame (timeline.tsx Reframe). */
export const BOX: Box = { x0: 92, x1: 861, y0: 150, y1: 1500 };
export const Frame = framed(FrameInner, BOX);
