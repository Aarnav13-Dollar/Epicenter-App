"use client";
// Demo Day product-scene kit (Agent B: dd-09, dd-10, dd-11). Lives in this scene folder because
// scene agents own only their folders; dd-10 and dd-11 import it from here.
//
// - The counsellor and student app shells at the real desktop layout (1440 CSS px wide, as
//   CounsellorLayout / StudentLayout render them: p-4 grid, 280 px glass sidebar, topbar, main px-6),
//   markup copied from components/counsellor/sidebar.tsx, topbar.tsx and the student equivalents
//   (the real ones read usePathname and server actions, so they can't mount in /film).
// - Palette: white / black ink / Epicenter Yellow only (Demo Day hard rule). The app's tinted
//   surfaces (pink digest, blue/red/pale-yellow cards, the red notification count, the green
//   "Complete" and pink "pending" pills) are neutralised here to white surfaces, black ink and
//   yellow accents, keeping every layout. Logged in docs/DECISIONS_LOG.md by the merge.
// - A human-speed cursor and tap rings drawn inside the surface, positioned from elements' real
//   rects (useSurfacePoint), so camera moves, page scrolls and entrances never desync them.
import { useLayoutEffect, useRef, useState, type CSSProperties, type ReactNode, type Ref } from "react";
import {
  Archive, BarChart3, Bell, Calendar, CalendarDays, CheckCircle2, ClipboardList, Circle, Clock, Compass,
  GraduationCap, Handshake, Home, Landmark, LayoutDashboard, LogOut, NotebookPen, Puzzle, Route, Search,
  Sparkles, User, Users, UsersRound, type LucideIcon,
} from "lucide-react";
import { cn } from "@epicenter/ui";
import { Rings, press } from "@/components/film/fx";
import { EASE, curve, prog } from "@/components/film/motion";
import { COUNSELLOR } from "@/components/film/dd/cast";

export type P = [number, number];

const COUNSELLOR_NAV: [string, LucideIcon][] = [["Dashboard", LayoutDashboard], ["Students", Users], ["Applications Centre", GraduationCap], ["Internal Notes", NotebookPen], ["Reports", BarChart3], ["Opportunities", Sparkles], ["Graduates Archive", Archive], ["Alumni Network", Handshake], ["Forms", ClipboardList], ["My Calendar", Calendar]];
const STUDENT_NAV: [string, LucideIcon][] = [["Home", Home], ["Roadmap", Compass], ["Assessments", Puzzle], ["Profile Builder", Route], ["Notes", NotebookPen], ["Universities", Landmark], ["College Shortlist", GraduationCap], ["Alumni Network", UsersRound], ["My Application", ClipboardList], ["My Calendar", Calendar], ["Family", Users], ["My Profile", User]];
export const STUDENT_EMAIL = "aniruddh.kulkarni@indusdemo.test";

const iconButton = "grid size-10 place-items-center rounded-md border border-border-soft bg-surface-raised text-ink-secondary";

function Sidebar({ role, active, email }: { role: "counsellor" | "student"; active: string; email: string }) {
  const nav = role === "counsellor" ? COUNSELLOR_NAV : STUDENT_NAV;
  return (
    <aside className="flex h-[778px] flex-col rounded-xl border border-black/[0.08] bg-glass p-4 shadow-glass">
      <div className="mb-6 px-2 pt-2"><p className="text-xs font-semibold uppercase tracking-wide text-ink-tertiary">{role === "counsellor" ? "Counsellor" : "Student"}</p></div>
      <nav className="flex flex-1 flex-col gap-1">
        {nav.map(([label, Icon]) => (
          <span key={label} className={cn("relative flex items-center gap-3 rounded-md px-3 py-2 text-sm",
            label === active ? "border border-black/[0.08] bg-white/85 font-bold text-ink shadow-sm before:absolute before:bottom-2 before:left-0 before:top-2 before:w-1 before:rounded-full before:bg-yellow" : "border border-transparent text-ink-secondary")}>
            <Icon className="size-4 shrink-0" aria-hidden />{label}
          </span>
        ))}
      </nav>
      <div className="mt-4 border-t border-border-soft pt-4">
        <p className="truncate px-2 text-xs text-ink-tertiary">{email}</p>
        <span className="mt-2 flex w-full items-center gap-3 rounded-md border border-transparent px-3 py-2 text-sm text-ink-secondary"><LogOut className="size-4 shrink-0" aria-hidden />Log out</span>
      </div>
    </aside>
  );
}

function Topbar({ role }: { role: "counsellor" | "student" }) {
  return (
    <header className="flex items-center gap-4 px-6 py-4">
      <div className="flex w-full max-w-sm items-center gap-2 rounded-md border border-border-soft bg-surface-raised px-3 py-2 text-left text-sm text-ink-tertiary">
        <Search className="size-4 shrink-0" aria-hidden />
        <span className="flex-1">{role === "counsellor" ? "Search students, notes, applications…" : "Search notes, roadmap, shortlist…"}</span>
        <kbd className="shrink-0 rounded border border-border-soft bg-surface-muted px-1.5 py-0.5 text-[10px] font-semibold text-ink-tertiary">⌘K</kbd>
      </div>
      <div className="ml-auto flex items-center gap-2">
        {/* Count recoloured: the app's red dot becomes yellow with ink (palette rule). */}
        <span className={cn(iconButton, "relative")}><Bell className="size-4" aria-hidden /><span className="absolute -right-1 -top-1 grid size-4 place-items-center rounded-full bg-yellow text-[9px] font-bold leading-none text-ink">3</span></span>
        {role === "counsellor" ? <><span className={iconButton}><CalendarDays className="size-4" aria-hidden /></span><span className={iconButton}><User className="size-4" aria-hidden /></span></> : null}
      </div>
    </header>
  );
}

/**
 * The app shell at the 1440 desktop layout (taller than 810 so push-ins never show its edge). `scroll` moves the main column like a page scroll (the sidebar is
 * sticky in the app, so it stays). `layer` holds anything drawn over the page in surface coords.
 */
export function Shell({ role, active, children, scroll = 0, mainStyle, height = 1300 }: { role: "counsellor" | "student"; active: string; children: ReactNode; scroll?: number; mainStyle?: CSSProperties; height?: number }) {
  return (
    <div className="relative w-[1440px] overflow-hidden bg-paper" style={{ height }}>
      <div className="absolute left-4 top-4 w-[280px]"><Sidebar role={role} active={active} email={role === "counsellor" ? COUNSELLOR.email : STUDENT_EMAIL} /></div>
      <div className="absolute bottom-0 left-[296px] right-4 top-4 overflow-hidden">
        <div style={{ transform: `translate3d(0, ${-scroll}px, 0)` }}>
          <Topbar role={role} />
          <main className="min-w-0 px-6 pb-16" style={mainStyle}>{children}</main>
        </div>
      </div>
    </div>
  );
}

/**
 * A point of an element (dx, dy of its box) in its DesktopSurface's CSS px, from real rects, so every
 * transform between them (camera, scroll, entrance) is accounted for. Re-measured every render and
 * never frozen: frozen anchors depend on seek order (stills seek out of order), so scenes keep the
 * tapped element mounted (faded) instead, and its point stays valid. `selector` measures a
 * descendant (e.g. a real component's count pill).
 */
export function useSurfacePoint<E extends HTMLElement>(dx = 0.5, dy = 0.5, selector?: string) {
  const ref = useRef<E>(null); const [pt, setPt] = useState<P | null>(null);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useLayoutEffect(() => {
    const el = (selector ? ref.current?.querySelector(selector) : ref.current) as HTMLElement | null | undefined;
    const surf = el?.closest("[data-film-surface]") as HTMLElement | null;
    if (!el || !surf) return;
    const r = el.getBoundingClientRect(), s = surf.getBoundingClientRect(); const k = s.width / surf.offsetWidth || 1;
    const next: P = [(r.left - s.left + r.width * dx) / k, (r.top - s.top + r.height * dy) / k];
    if (!pt || Math.abs(pt[0] - next[0]) > 0.2 || Math.abs(pt[1] - next[1]) > 0.2) setPt(next);
  });
  return [ref, pt] as const;
}

export type Move = { at: number; dur: number; to: P | null };
/** Where the cursor is at `t`: rests, then glides each move along a gentle curve (EASE.inOut). */
export function cursorAt(t: number, from: P, moves: Move[]): P {
  let prev = from;
  for (const m of moves) {
    if (!m.to) continue;
    if (t < m.at) return prev;
    if (t < m.at + m.dur) {
      const p = prog(t, m.at, m.dur, EASE.inOut);
      const d = Math.hypot(m.to[0] - prev[0], m.to[1] - prev[1]);
      const ctrl: P = [(prev[0] + m.to[0]) / 2 + d * 0.08, (prev[1] + m.to[1]) / 2 - d * 0.12];
      return curve(p, prev, ctrl, m.to);
    }
    prev = m.to;
  }
  return prev;
}

/** The pointer (white arrow, ink outline), drawn in surface CSS px; dips on each click. */
export function Pointer({ t, from, moves, clicks = [], show, size = 26 }: { t: number; from: P; moves: Move[]; clicks?: number[]; show: [number, number]; size?: number }) {
  const o = Math.min(prog(t, show[0], 300), 1 - prog(t, show[1], 300));
  if (o <= 0) return null;
  const [x, y] = cursorAt(t, from, moves);
  const s = clicks.reduce((a, c) => a * press(t, c), 1);
  return (
    <svg aria-hidden width={size} height={size} viewBox="0 0 24 24" className="pointer-events-none absolute left-0 top-0 z-50" style={{ transform: `translate3d(${x - size * 0.16}px, ${y - size * 0.1}px, 0) scale(${s})`, transformOrigin: "16% 10%", opacity: o, filter: "drop-shadow(0 4px 10px rgba(0,0,0,.18))" }}>
      <path d="M4 2.5 19.5 12l-7 1.6L9 20.5z" fill="#FFFFFF" stroke="#000" strokeWidth="1.6" strokeLinejoin="round" />
    </svg>
  );
}

/** Tap rings in surface px (the film's approved tap feedback), sized for the desktop surface. */
export function Tap({ t, at, pt }: { t: number; at: number; pt: P | null }) {
  return pt ? <div className="pointer-events-none absolute inset-0 z-40"><Rings t={t} start={at} x={pt[0]} y={pt[1]} maxR={36} dur={800} width={1.5} /></div> : null;
}

/** Status pills, neutralised to the film palette: pending = white + ink + clock, done = yellow. */
export type PillKind = "todo" | "pending" | "complete" | "notStarted";
export function Pill({ kind, label, style }: { kind: PillKind; label: string; style?: CSSProperties }) {
  const Icon = kind === "complete" ? CheckCircle2 : kind === "pending" ? Clock : Circle;
  return (
    <span style={style} className={cn("inline-flex items-center gap-1.5 whitespace-nowrap rounded-pill border px-2.5 py-1 text-[11px] font-bold",
      kind === "complete" ? "border-yellow bg-yellow text-ink" : kind === "pending" ? "border-ink/40 bg-surface-raised text-ink" : "border-border-strong bg-surface-muted text-ink-secondary")}>
      <Icon className="size-3.5 shrink-0" aria-hidden />{label}
    </span>
  );
}

/** Opacity of a screen in a sequence of whole-screen swaps (≥200 ms fades, ~100 ms overlap). */
export const swap = (t: number, inAt: number, outAt = Infinity, dur = 320) => Math.min(prog(t, inAt, dur, EASE.out), 1 - prog(t, outAt, dur, EASE.inOut));

/** Cameras on a DesktopSurface (frame px). camOn puts surface point q at frame point F with scale s. */
export type Cam = { s: number; x: number; y: number };
export const ORIGIN: P = [960, 540];
const K = 1920 / 1440;
export const camOn = (q: P | null, s: number, F: P = ORIGIN): Cam => (q ? { s, x: F[0] - ORIGIN[0] - s * (K * q[0] - ORIGIN[0]), y: F[1] - ORIGIN[1] - s * (K * q[1] - ORIGIN[1]) } : { s, x: 0, y: 0 });
export const mixCam = (a: Cam, b: Cam, p: number): Cam => ({ s: a.s + (b.s - a.s) * p, x: a.x + (b.x - a.x) * p, y: a.y + (b.y - a.y) * p });
/** At rest the whole app sits inside the projector's 5% overscan margin. */
export const REST: Cam = { s: 0.9, x: 0, y: 0 };

/** The student workspace header (app/counsellor/students/[id]/layout.tsx + StudentTabs markup). */
export function StudentHeader({ name, sub, tabs, active, tabRef }: { name: string; sub: string; tabs: string[]; active: string; tabRef?: (label: string) => Ref<HTMLSpanElement> | undefined }) {
  return (
    <div className="flex flex-col gap-6">
      <div>
        <span className="inline-flex items-center gap-1 text-sm text-ink-secondary"><ChevronLeftIcon />Students</span>
        <h1 className="mt-2 text-3xl font-bold tracking-tight text-ink">{name}</h1>
        <p className="mt-1 min-h-5 text-sm text-ink-secondary">{sub}</p>
      </div>
      <nav className="flex flex-wrap gap-2 border-b border-border-soft pb-3">
        {tabs.map((l) => (
          <span key={l} ref={tabRef?.(l)} className={cn("relative rounded-pill px-3.5 py-1.5 text-sm", l === active ? "bg-glass-heavy font-bold text-ink shadow-glass after:absolute after:inset-x-3 after:bottom-0.5 after:h-[3px] after:rounded-pill after:bg-yellow" : "text-ink-secondary")}>{l}</span>
        ))}
      </nav>
    </div>
  );
}
function ChevronLeftIcon() { return <svg aria-hidden width={16} height={16} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round"><path d="m15 18-6-6 6-6" /></svg>; }
