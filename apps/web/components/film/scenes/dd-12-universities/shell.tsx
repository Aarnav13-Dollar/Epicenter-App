"use client";
// Agent C's shell for dd-12 … dd-15 (Demo Day, 16:9): the app's real desktop chrome at a 1440×810 laptop
// viewport, drawn inside DesktopSurface (dd/shared.tsx), which scales it 4/3 to fill the 1920×1080 frame.
// Markup is the app's own, class for class: StudentSidebar (components/student/student-sidebar.tsx),
// counsellor Sidebar (components/counsellor/sidebar.tsx), the parent layout (app/parent/layout.tsx +
// ParentNavList), and the topbars. Rebuilt rather than mounted because the real ones read usePathname,
// run server actions and open live panels.
// Film palette (hard rule: white, black, #EDC001 only): the app's semantic tints (complete/target/
// safety/pending/overdue: pale green, blue, rose) are neutralised to white + black ink inside `.dd-c`,
// and "reach" becomes a pale Epicenter Yellow tint with black ink (its own ink is a dark gold). The
// notification bell's red count is left out. Layout is unchanged. Reported for the decisions log (Phase 3).
import { useLayoutEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import {
  Archive, BarChart3, Bell, Calendar, CalendarDays, ClipboardList, Compass, GraduationCap, Handshake, Home, Landmark,
  LayoutDashboard, LogOut, NotebookPen, Puzzle, Route, Search, Sparkles, User, Users, UsersRound, type LucideIcon,
} from "lucide-react";
import { cn } from "@epicenter/ui";
import { EASE, curve, prog } from "@/components/film/motion";
import { press } from "@/components/film/fx";

export const VIEW = { w: 1440, h: 810 } as const;

const TINTS = ["complete", "target", "safety", "pending", "overdue"];
export const NEUTRAL_CSS = [
  TINTS.map((k) => `.dd-c .bg-${k}-bg`).join(",") + "{background-color:#FFFFFF!important}",
  TINTS.map((k) => `.dd-c .border-${k}-border`).join(",") + "{border-color:rgba(0,0,0,.16)!important}",
  TINTS.map((k) => `.dd-c .text-${k}-ink`).join(",") + "{color:#000!important}",
  ".dd-c .bg-reach-bg{background-color:rgba(237,192,1,.18)!important}.dd-c .border-reach-border{border-color:#EDC001!important}.dd-c .text-reach-ink{color:#000!important}",
].join("");

type Nav = [string, LucideIcon];
const NAV: Record<"student" | "counsellor", Nav[]> = {
  student: [["Home", Home], ["Roadmap", Compass], ["Assessments", Puzzle], ["Profile Builder", Route], ["Notes", NotebookPen], ["Universities", Landmark], ["College Shortlist", GraduationCap], ["Alumni Network", UsersRound], ["My Application", ClipboardList], ["My Calendar", Calendar], ["Family", Users], ["My Profile", User]],
  counsellor: [["Dashboard", LayoutDashboard], ["Students", Users], ["Applications Centre", GraduationCap], ["Internal Notes", NotebookPen], ["Reports", BarChart3], ["Opportunities", Sparkles], ["Graduates Archive", Archive], ["Alumni Network", Handshake], ["Forms", ClipboardList], ["My Calendar", Calendar]],
};
const PARENT_NAV: Nav[] = [["Dashboard", LayoutDashboard], ["Profile", User], ["Compass", Compass], ["Counsellor notes", NotebookPen]];

const item = (active: boolean) => cn("relative flex items-center gap-3 rounded-md px-3 py-2 text-sm",
  active ? "border border-black/[0.08] bg-white/85 font-bold text-ink shadow-sm before:absolute before:bottom-2 before:left-0 before:top-2 before:w-1 before:rounded-full before:bg-yellow" : "border border-transparent text-ink-secondary");
const iconBtn = "grid size-10 place-items-center rounded-md border border-border-soft bg-surface-raised text-ink-secondary";

function SideNav({ role, active, email }: { role: "student" | "counsellor"; active: string; email: string }) {
  return (
    <aside className="flex h-[778px] flex-col rounded-xl border border-black/[0.08] bg-glass p-4 shadow-glass">
      <div className="mb-6 px-2 pt-2"><p className="text-xs font-semibold uppercase tracking-wide text-ink-tertiary">{role === "student" ? "Student" : "Counsellor"}</p></div>
      <nav className="flex flex-1 flex-col gap-1">
        {NAV[role].map(([label, Icon]) => <span key={label} className={item(label === active)}><Icon className="size-4 shrink-0" aria-hidden />{label}</span>)}
      </nav>
      <div className="mt-4 border-t border-border-soft pt-4">
        <p className="truncate px-2 text-xs text-ink-tertiary">{email}</p>
        <span className="mt-2 flex w-full items-center gap-3 rounded-md border border-transparent px-3 py-2 text-sm text-ink-secondary"><LogOut className="size-4 shrink-0" aria-hidden />Log out</span>
      </div>
    </aside>
  );
}

function SearchPill({ placeholder }: { placeholder: string }) {
  return (
    <span className="flex w-full max-w-sm items-center gap-2 rounded-md border border-border-soft bg-surface-raised px-3 py-2 text-left text-sm text-ink-tertiary">
      <Search className="size-4 shrink-0" aria-hidden /><span className="flex-1">{placeholder}</span>
      <kbd className="shrink-0 rounded border border-border-soft bg-surface-muted px-1.5 py-0.5 text-[10px] font-semibold text-ink-tertiary">⌘K</kbd>
    </span>
  );
}

/**
 * The app shell. `main` children scroll with `scrollY` (CSS px). `chromeStyle` lets a scene bring the
 * sidebar and topbar in on their own beat.
 */
export function Shell({ role, active, email, scrollY = 0, chromeStyle, mainStyle, children }: {
  role: "student" | "counsellor" | "parent"; active: string; email: string; scrollY?: number; chromeStyle?: CSSProperties; mainStyle?: CSSProperties; children: ReactNode;
}) {
  if (role === "parent") {
    return (
      <div className="dd-c relative overflow-hidden bg-paper" style={{ width: VIEW.w, height: VIEW.h }}>
        <style>{NEUTRAL_CSS}</style>
        <div className="mx-auto grid max-w-[1400px] grid-cols-[240px_minmax(0,1fr)] p-4">
          <aside className="h-[778px] rounded-xl border border-black/[0.08] bg-glass p-4 shadow-glass" style={chromeStyle}>
            <p className="mb-6 px-2 pt-2 text-xs font-semibold uppercase tracking-wide text-ink-secondary">Family view</p>
            <nav className="flex flex-col gap-1">{PARENT_NAV.map(([label, Icon]) => <span key={label} className={item(label === active)}><Icon className="size-4 shrink-0" aria-hidden />{label}</span>)}</nav>
          </aside>
          <div className="flex min-w-0 flex-col">
            <header className="flex items-center justify-end gap-3 px-6 py-4" style={chromeStyle}><span className={iconBtn}><Bell className="size-4" aria-hidden /></span><span className={iconBtn}><LogOut className="size-4" aria-hidden /></span></header>
            <main className="relative h-[700px] min-w-0 overflow-hidden px-6" style={mainStyle}><div style={{ transform: `translate3d(0, ${-scrollY}px, 0)` }}>{children}</div></main>
          </div>
        </div>
      </div>
    );
  }
  return (
    <div className="dd-c relative overflow-hidden bg-paper" style={{ width: VIEW.w, height: VIEW.h }}>
      <style>{NEUTRAL_CSS}</style>
      <div className="grid grid-cols-[280px_minmax(0,1fr)] p-4">
        <div style={chromeStyle}><SideNav role={role} active={active} email={email} /></div>
        <div className="flex min-w-0 flex-col">
          <header className="flex items-center gap-4 px-6 py-4" style={chromeStyle}>
            <SearchPill placeholder={role === "student" ? "Search notes, roadmap, shortlist…" : "Search students, notes, applications…"} />
            <div className="ml-auto flex items-center gap-2">
              <span className={iconBtn}><Bell className="size-4" aria-hidden /></span>
              {role === "counsellor" ? <><span className={iconBtn}><CalendarDays className="size-4" aria-hidden /></span><span className={iconBtn}><User className="size-4" aria-hidden /></span></> : null}
            </div>
          </header>
          <main className="relative h-[704px] min-w-0 overflow-hidden px-6" style={mainStyle}><div style={{ transform: `translate3d(0, ${-scrollY}px, 0)` }}>{children}</div></main>
        </div>
      </div>
    </div>
  );
}

/** Where `main`'s content starts in surface CSS px (p-4 + sidebar 280 + px-6; p-4 + topbar 72). */
export const MAIN = { student: { x: 16 + 280 + 24, y: 16 + 72 }, counsellor: { x: 16 + 280 + 24, y: 16 + 72 }, parent: { x: 16 + 240 + 24, y: 16 + 72 } } as const;

/**
 * A human-speed pointer through waypoints (surface CSS px). Each key is where the pointer *arrives*
 * at `at`; it travels there over `dur` (default 700 ms, EASE.inOut, a slight arc). Taps dip it (press).
 */
export type Key = { at: number; x: number; y: number; dur?: number };
export function pointerAt(t: number, keys: Key[]): [number, number] {
  let pos: [number, number] = [keys[0]!.x, keys[0]!.y];
  for (let i = 1; i < keys.length; i++) {
    const k = keys[i]!; const dur = k.dur ?? 700; const from = pos; const to: [number, number] = [k.x, k.y];
    if (t >= k.at) { pos = to; continue; }
    if (t <= k.at - dur) break;
    const p = prog(t, k.at - dur, dur, EASE.inOut);
    const mid: [number, number] = [(from[0] + to[0]) / 2 + (to[1] - from[1]) * 0.12, (from[1] + to[1]) / 2 - (to[0] - from[0]) * 0.12];
    return curve(p, from, mid, to);
  }
  return pos;
}
export function Pointer({ t, keys, taps = [], show, hide = Infinity }: { t: number; keys: Key[]; taps?: number[]; show: number; hide?: number }) {
  if (t < show - 300 || t > hide + 300) return null;
  const [x, y] = pointerAt(t, keys);
  const s = taps.reduce((m, at) => Math.min(m, press(t, at)), 1);
  const o = prog(t, show - 300, 300) * (1 - prog(t, hide, 300));
  return (
    <svg aria-hidden width={26} height={26} viewBox="0 0 24 24" className="pointer-events-none absolute left-0 top-0 z-50"
      style={{ transform: `translate3d(${x - 5}px, ${y - 3}px, 0) scale(${s})`, transformOrigin: "5px 3px", opacity: o, filter: "drop-shadow(0 4px 10px rgba(0,0,0,.18))" }}>
      <path d="M4 2.5 19.5 12l-7 1.6L9 20.5z" fill="#FFFFFF" stroke="#000" strokeWidth="1.6" strokeLinejoin="round" />
    </svg>
  );
}

/** Layout box of an element in surface CSS px (transforms ignored; scroll offsets are the caller's). */
export function useBox<E extends HTMLElement>() {
  const ref = useRef<E>(null); const [box, setBox] = useState<{ x: number; y: number; w: number; h: number } | null>(null);
  // Every render on purpose (layout can change frame to frame); setBox only on a real change.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useLayoutEffect(() => {
    let el: HTMLElement | null = ref.current; if (!el) return;
    const w = el.offsetWidth, h = el.offsetHeight; let x = 0, y = 0;
    while (el && !el.hasAttribute("data-film-surface")) { x += el.offsetLeft; y += el.offsetTop; el = el.offsetParent as HTMLElement | null; }
    if (!box || Math.abs(box.x - x) > 0.25 || Math.abs(box.y - y) > 0.25 || Math.abs(box.w - w) > 0.25 || Math.abs(box.h - h) > 0.25) setBox({ x, y, w, h });
  });
  return [ref, box] as const;
}

/** A marker underline that sweeps left→right behind text (per line, box-decoration clone). */
export function Underline({ p, children }: { p: number; children: ReactNode }) {
  return (
    <span style={{ backgroundImage: "linear-gradient(#EDC001,#EDC001)", backgroundRepeat: "no-repeat", backgroundSize: `${(p * 100).toFixed(2)}% 0.22em`, backgroundPosition: "0 100%", paddingBottom: "0.08em", WebkitBoxDecorationBreak: "clone", boxDecorationBreak: "clone", color: p > 0 ? "#000" : undefined }}>{children}</span>
  );
}
