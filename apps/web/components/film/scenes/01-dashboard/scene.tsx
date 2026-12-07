"use client";
// 01-dashboard: "Good day, Lakshmi". Look: film-out/reference/counsellor-dashboard-desktop.png.
// Real components: AttentionListCard and OverdueCard (components/counsellor), fed Lakshmi's real
// dashboard values (data.ts). The sidebar is Sidebar's markup with Dashboard active (the real one
// reads usePathname, which is /film here). Framing: the desktop shell, reflowed for 9:16: sidebar
// + one main column (header, Today, Awaiting your review, Overdue, the storyboard's widgets, in the
// app's own order); the digest, calendar and plan-deadline cards are left out of the shot.
import { Archive, BarChart3, Calendar, ClipboardList, GraduationCap, Handshake, LayoutDashboard, LogOut, NotebookPen, Sparkles, Users, type LucideIcon } from "lucide-react";
import { Card, cn } from "@epicenter/ui";
import { AttentionListCard } from "@/components/counsellor/attention-list-card";
import { OverdueCard } from "@/components/counsellor/overdue-card";
import { FilmScene, PhoneSurface, framed, type Box } from "@/components/film/timeline";
import { Highlight } from "@/components/film/fx";
import { EASE, lerp, prog, rise, tween, typed } from "@/components/film/motion";
import { AWAITING, EMAIL, EYEBROW, FIRST_NAME, OVERDUE } from "./data";

export const DURATION = 4000;
const T = { sidebar: 80, eyebrow: 650, type: 800, highlight: 1420, push: 1500, today: 1750, awaiting: 1870, overdue: 1990, pop: 2750 };
const NAV: [string, LucideIcon][] = [["Dashboard", LayoutDashboard], ["Students", Users], ["Applications Centre", GraduationCap], ["Internal Notes", NotebookPen], ["Reports", BarChart3], ["Opportunities", Sparkles], ["Graduates Archive", Archive], ["Alumni Network", Handshake], ["Forms", ClipboardList], ["My Calendar", Calendar]];
const MAIN_X = 312, MAIN_W = 470; // CSS px on the stage

export function DashboardScene() { return <FilmScene duration={DURATION}>{(t) => <Frame t={t} />}</FilmScene>; }

function FrameInner({ t }: { t: number }) {
  // Camera: wide on sidebar + greeting, then pushes in on the widget column.
  const p = prog(t, T.push, 1000, EASE.inOut);
  const scale = lerp(1.25, 1.72, p);
  const x = lerp(20, 70 - MAIN_X * 1.72, p);
  const y = lerp(170, 90, p);
  const greet = "Good day, ";
  const typeEnd = T.type + (greet.length + FIRST_NAME.length) * 34;
  const pop = prog(t, T.pop, 420, EASE.out);
  return (
    <PhoneSurface x={x} y={y} scale={scale} width={MAIN_X + MAIN_W + 16}>
      {/* The overdue count pops: the real OverdueCard's row pill, scaled in from the scene. */}
      <style>{`.film-overdue li:first-child summary>span:nth-of-type(3){display:inline-grid;transform:scale(${t < T.pop ? 0 : lerp(0.4, 1, pop)});opacity:${Math.min(1, pop * 2)}}`}</style>
      <div className="relative" style={{ height: 820 }}>
        {/* Sidebar (components/counsellor/sidebar.tsx markup, Dashboard active) */}
        <aside className="absolute left-4 top-4 flex h-[780px] w-[280px] flex-col rounded-xl border border-black/[0.08] bg-glass p-4 shadow-glass"
          style={{ transform: `translate3d(${tween(t, T.sidebar, 750, -330, 0)}px,0,0)`, opacity: prog(t, T.sidebar, 300) }}>
          <div className="mb-6 px-2 pt-2"><p className="text-xs font-semibold uppercase tracking-wide text-ink-tertiary">Counsellor</p></div>
          <nav className="flex flex-1 flex-col gap-1">
            {NAV.map(([label, Icon], i) => {
              const active = i === 0;
              return (
                <span key={label} style={rise(t, T.sidebar + 200 + i * 35, { y: 8, blur: 0, dur: 450 })}
                  className={cn("relative flex items-center gap-3 rounded-md px-3 py-2 text-sm", active ? "border border-black/[0.08] bg-white/85 font-bold text-ink shadow-sm before:absolute before:bottom-2 before:left-0 before:top-2 before:w-1 before:rounded-full before:bg-yellow" : "border border-transparent text-ink-secondary")}>
                  <Icon className="size-4 shrink-0" aria-hidden />{label}
                </span>
              );
            })}
          </nav>
          <div className="mt-4 border-t border-border-soft pt-4">
            <p className="truncate px-2 text-xs text-ink-tertiary">{EMAIL}</p>
            <span className="mt-2 flex w-full items-center gap-3 rounded-md border border-transparent px-3 py-2 text-sm text-ink-secondary"><LogOut className="size-4 shrink-0" aria-hidden />Log out</span>
          </div>
        </aside>

        {/* Main column */}
        <div className="absolute flex flex-col gap-6" style={{ left: MAIN_X, top: 24, width: MAIN_W }}>
          <div>
            <p className="text-xs font-bold uppercase tracking-wide text-ink-tertiary" style={{ opacity: prog(t, T.eyebrow, 400) }}>{EYEBROW}</p>
            <h1 className="mt-1 min-h-[1.2em] text-3xl font-bold tracking-tight text-ink">
              {typed(greet, t, T.type, 34)}
              {t >= T.type + greet.length * 34 ? <Highlight t={t} start={T.highlight} dur={560}>{typed(FIRST_NAME, t, T.type + greet.length * 34, 34)}</Highlight> : null}
              <span aria-hidden className="ml-0.5 inline-block h-[0.9em] w-[2px] translate-y-[0.1em] bg-ink align-middle" style={{ opacity: t < typeEnd + 250 ? (Math.floor(t / 400) % 2 ? 0.25 : 1) : 0 }} />
            </h1>
          </div>
          <div className="flex flex-col gap-4">
            <div style={rise(t, T.today, { y: 40, blur: 8 })}>
              <Card className="p-5">
                <div className="flex items-center justify-between gap-3"><h2 className="text-sm font-semibold text-ink">Today</h2><p className="text-xs text-ink-secondary">0 counselling meetings</p></div>
                <p className="mt-3 text-sm text-ink-secondary">No meetings scheduled today.</p>
              </Card>
            </div>
            <div style={rise(t, T.awaiting, { y: 40, blur: 8 })}>
              <AttentionListCard title="Awaiting your review" description="Open the exact task, requirement, or suggestion." tone="review" items={AWAITING} emptyLabel="Nothing waiting on you." />
            </div>
            <div className="film-overdue" style={rise(t, T.overdue, { y: 40, blur: 8 })}>
              <OverdueCard students={OVERDUE} />
            </div>
          </div>
        </div>
      </div>
    </PhoneSurface>
  );
}

/** Content box in layout coordinates: centred and scaled to fill the frame (timeline.tsx Reframe). */
export const BOX: Box = { x0: 80, x1: 878, y0: 118, y1: 1458 };
export const Frame = framed(FrameInner, BOX);
