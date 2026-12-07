"use client";
// dd-13-alumni (Demo Day, 16:9): five avatars stack beside "Every student gets access to a whole alumni network."
// (built word by word on the take), then
// multiply outward and land as the avatars of the real Alumni Network grid (desktop, 3 columns) → the
// network scrolls → a demo alumna (Ishita Raghunathan) → Request mentoring (the app's label; the PO
// approved it in place of the shot sheet's "Connect") → the request dialog → Send to counsellor → Requested.
// Look: film-out/demo-day/reference/13-1-grid … 13-5-request-dialog.png.
// Real components: AlumniCard, Avatar, MentoringBadge (components/alumni/alumni-card.tsx), Button, Card.
// The directory header and the profile are AlumniDirectory's and app/student/alumni/[id]'s markup; the
// dialog is RequestMentoring's (the real one needs a live server action and Radix portal).
// No LinkedIn anywhere (linkedin_url is null in data.ts). Modal veil is paper, not the app's 40% black.
import { BookOpen, Calendar, ChevronDown, ChevronLeft, GraduationCap, HandHelping, Landmark, MapPin, School, Search, Share, UserRound, X, type LucideIcon } from "lucide-react";
import { Button, Card, buttonVariants, cn } from "@epicenter/ui";
import { AlumniCard, Avatar, MentoringBadge } from "@/components/alumni/alumni-card";
import { FilmScene } from "@/components/film/timeline";
import { Rings } from "@/components/film/fx";
import { EASE, curve, lerp, prog, rise, tween, typed } from "@/components/film/motion";
import { DepthDrift, DesktopSurface, DESKTOP, H, W } from "@/components/film/dd/shared";
import { vo } from "@/components/film/dd/vo";
import { MAIN, Pointer, Shell, useBox, type Key } from "../dd-12-universities/shell";
import { EMAIL, FILTERS, GRID, ISHITA, ISHITA_INDEX, REQUEST, TOTAL } from "./data";

const V = vo("dd-13-alumni");
export const DURATION = V.duration;
// Driven by take 12 (product section pacing, PO 7 Dec 2026). Every title word lands on its spoken word
// + 2 frames; the avatars multiply out into the grid just after "network"; the grid scrolls through
// "Indus graduates"; the demo alumna opens on "universities"; the request flow (an undescribed step) is
// quick, so "Requested" lands on "ready" and holds (the scene's one hold, ≤2 s) through "to help them"
// until the hand-off. The camera drifts slowly the whole time (no still frames).
const F2 = 67;
const w = (x: string, n = 1) => V.word(x, n) + F2;
const MULTIPLY = w("network") + 250;
// Request mentoring pressed; Requested by "ready". Never before the profile has mounted and its button
// is measured (+500 ms), or the pointer would aim at a fallback point and jump.
const REQ = Math.max(V.word("around") - 250, V.word("universities") + 100 + 500);
const T = {
  stack: 120, title: 250, multiply: MULTIPLY, app: MULTIPLY + 350,
  scroll: V.word("indus"), scrollDur: 1000, pointer: V.word("indus") + 300, card: V.word("universities") - 300, tapCard: V.word("universities") - 250, swap: V.word("universities") - 100, profile: V.word("universities") + 100,
  request: REQ - 30, tapRequest: REQ, dialog: REQ + 130, typing: REQ + 250, send: REQ + 860, tapSend: REQ + 920, close: REQ + 1020, requested: REQ + 1060,
};
const TITLE_WORDS: [string, string][] = [["Every", "every"], ["student", "student"], ["gets", "gets"], ["access", "access"], ["to", "to"], ["a", "a"], ["whole", "whole"], ["alumni", "alumni"], ["network.", "network"]];
const K = DESKTOP.k; // surface px → frame px
const LANDED = 9; // ghost avatars: the first three rows
const STACK_C: [number, number] = [1390, 560]; // frame px, centre of the avatar stack
const GLANCE_ICONS: LucideIcon[] = [Landmark, BookOpen, GraduationCap, School, MapPin, HandHelping];

export function Dd13AlumniScene() { return <FilmScene duration={DURATION} width={W} height={H}>{(t) => <Frame t={t} />}</FilmScene>; }

export function Frame({ t }: { t: number }) {
  return (
    <DepthDrift t={t} duration={DURATION}>
      <Scene t={t} />
    </DepthDrift>
  );
}

function Scene({ t }: { t: number }) {
  const [gridRef, grid] = useBox<HTMLUListElement>();
  const [ishRef, ish] = useBox<HTMLLIElement>();
  const [reqRef, req] = useBox<HTMLSpanElement>();
  const [sendRef, send] = useBox<HTMLSpanElement>();
  const scrollTarget = ish ? Math.max(0, ish.y - MAIN.student.y - 200) : 560;
  const scroll = tween(t, T.scroll, T.scrollDur, 0, scrollTarget, EASE.inOut);
  const appIn = prog(t, T.app, 600, EASE.out);
  const swap = prog(t, T.swap, 280, EASE.inOut);
  const pIn = prog(t, T.profile, 450, EASE.out);
  const profile = t >= T.profile;
  // Card avatar centres (surface px): li origin + p-5 (20) + half the 72 px avatar. Cards are 3 to a row.
  const colW = grid ? (grid.w - 2 * 20) / 3 : 340;
  const cardH = 236; // fixed row height: fits the tallest card (the app equalises each row)
  const avatar = (i: number): [number, number] => grid ? [grid.x + (i % 3) * (colW + 20) + 20 + 36, grid.y + Math.floor(i / 3) * (cardH + 20) + 20 + 36] : [500 + (i % 3) * 360, 520 + Math.floor(i / 3) * 234];
  const ishCard: [number, number] = ish ? [ish.x + 150, ish.y + 40 - scrollTarget] : [520, 330];
  const keys: Key[] = [
    { at: T.pointer, x: 1180, y: 640 },
    { at: T.card, x: ishCard[0], y: ishCard[1], dur: 650 },
    { at: T.request, x: req ? req.x + req.w / 2 : 420, y: req ? req.y + req.h / 2 : 300, dur: 450 }, // starts after the profile mounts (its button is measured)
    { at: T.send, x: send ? send.x + send.w / 2 : 800, y: send ? send.y + send.h / 2 : 520, dur: 600 },
  ];
  return (
    <>
      {t < T.multiply + 600 ? <Title t={t} /> : null}
      {t >= T.app - 50 ? (
        <div className="absolute inset-0" style={{ opacity: Math.min(1, appIn * 1.4) }}>
          <DesktopSurface camera={{ scale: tween(t, T.app, DURATION - T.app, 1, 1.02, EASE.linear), origin: [W * 0.5, H * 0.45] }}>
            <Shell role="student" active="Alumni Network" email={EMAIL}>
              <div className="relative">
                {t < T.swap + 300 ? (
                  <div style={{ opacity: 1 - swap, transform: `translate3d(0, ${lerp(0, -24, swap) - scroll}px, 0)` }}>
                    <Directory t={t} gridRef={gridRef} ishRef={ishRef} />
                  </div>
                ) : null}
                {profile ? (
                  <div className="absolute inset-x-0 top-0" style={{ opacity: pIn, transform: `translate3d(0, ${lerp(20, 0, pIn)}px, 0)` }}>
                    <Profile t={t} reqRef={reqRef} />
                  </div>
                ) : null}
              </div>
            </Shell>
            {t >= T.dialog && t < T.close + 300 ? <Dialog t={t} sendRef={sendRef} /> : null}
            <Rings t={t} start={T.tapCard} x={ishCard[0]} y={ishCard[1]} maxR={56} />
            {req ? <Rings t={t} start={T.tapRequest} x={req.x + req.w / 2} y={req.y + req.h / 2} maxR={56} /> : null}
            {send ? <Rings t={t} start={T.tapSend} x={send.x + send.w / 2} y={send.y + send.h / 2} maxR={56} /> : null}
            <Pointer t={t} keys={keys} taps={[T.tapCard, T.tapRequest, T.tapSend]} show={T.pointer} hide={T.requested + 300} />
          </DesktopSurface>
        </div>
      ) : null}
      {t < T.multiply + 1600 ? <Ghosts t={t} to={(i) => { const [x, y] = avatar(i); return [x * K, y * K]; }} /> : null}
    </>
  );
}

/** Title: left-aligned line; the five avatars stack on the right. */
function Title({ t }: { t: number }) {
  const out = prog(t, T.multiply, 450, EASE.inOut);
  const words = TITLE_WORDS.map(([d]) => d);
  return (
    <div className="absolute left-[150px] top-1/2 w-[920px]" style={{ opacity: 1 - out, transform: `translate3d(${lerp(0, -40, out)}px, -50%, 0) scale(${tween(t, 0, T.multiply + 450, 1, 1.025, EASE.linear).toFixed(4)})`, transformOrigin: "0 50%", filter: out > 0 ? `blur(${(out * 6).toFixed(2)}px)` : undefined }}>
      <p className="text-[22px] font-bold uppercase tracking-[0.18em] text-ink-secondary" style={rise(t, T.title - 150, { y: 14, blur: 4 })}>Alumni network</p>
      <h2 className="mt-6 text-[96px] font-bold leading-[1.02] tracking-tight text-ink">
        {words.map((word, i) => <span key={i} className="mr-[0.24em] inline-block" style={rise(t, w(TITLE_WORDS[i]![1]) - 60, { y: 40, blur: 8, dur: 450 })}>{word === "network." ? <span className="relative inline-block"><span aria-hidden className="absolute inset-x-[-0.08em] bottom-[0.06em] h-[0.34em] rounded-md bg-yellow" style={{ transformOrigin: "0 50%", transform: `scaleX(${prog(t, T.multiply - 250, 380, EASE.inOut)})` }} /><span className="relative">{word}</span></span> : word}</span>)}
      </h2>
    </div>
  );
}

/** The avatars: five stack in, then multiply out and land on the grid cards' own avatars. */
function Ghosts({ t, to }: { t: number; to: (i: number) => [number, number] }) {
  const S0 = 132, S1 = 72 * K;
  return (
    <div aria-hidden className="pointer-events-none absolute inset-0">
      {Array.from({ length: LANDED }, (_, i) => {
        const k = i % 5; const born = i < 5;
        const from: [number, number] = [STACK_C[0] + (k - 2) * 84, STACK_C[1]];
        const inP = born ? prog(t, T.stack + k * 110, 600, EASE.out) : 1;
        const start = T.multiply + 120 + i * 45;
        const p = prog(t, start, 850, EASE.inOut);
        if (!born && p <= 0) return null;
        const dest = to(i);
        const [x, y] = curve(p, from, [(from[0] + dest[0]) / 2, Math.min(from[1], dest[1]) - 140], dest);
        const size = lerp(S0, S1, p) * (born ? 1 : lerp(0.3, 1, Math.min(1, p * 2.5)));
        const land = start + 850;
        const o = (born ? Math.min(1, inP * 1.6) : Math.min(1, p * 3)) * (1 - prog(t, land + 60, 260));
        return (
          <span key={i} className="absolute flex items-center justify-center rounded-full border border-border-soft bg-surface-muted text-ink-tertiary shadow-[0_8px_30px_rgba(0,0,0,.06)]"
            style={{ left: x - size / 2, top: y - size / 2 + (born ? lerp(30, 0, inP) : 0), width: size, height: size, opacity: o, zIndex: 10 - k }}>
            <UserRound style={{ width: size / 2, height: size / 2 }} strokeWidth={1.5} />
          </span>
        );
      })}
    </div>
  );
}

function Directory({ t, gridRef, ishRef }: { t: number; gridRef: React.Ref<HTMLUListElement>; ishRef: React.Ref<HTMLLIElement> }) {
  const tap = t >= T.tapCard && t < T.tapCard + 360 ? lerp(0.97, 1, prog(t, T.tapCard + 180, 180)) : 1;
  return (
    <div className="flex flex-col gap-7">
      <div className="mx-auto flex w-full max-w-3xl flex-col items-center gap-4 pt-6 text-center" style={rise(t, T.app, { y: 16, blur: 4 })}>
        <h1 className="text-5xl font-bold leading-tight tracking-tight text-ink"><span className="box-decoration-clone rounded-xl bg-yellow px-4 py-1">Alumni Network</span></h1>
        <p className="text-lg text-ink-secondary">Learn from Indus students who&rsquo;ve been where you&rsquo;re going.</p>
        <span className="relative mt-2 block w-full rounded-xl border border-black/[0.08] bg-glass p-2 shadow-glass">
          <Search className="absolute left-6 top-1/2 size-5 -translate-y-1/2 text-ink-tertiary" aria-hidden />
          <span className="block w-full rounded-lg bg-surface-muted py-3.5 pl-12 pr-4 text-left text-ink-tertiary">Search by name, university, course or country</span></span>
      </div>
      <div className="grid grid-cols-4 gap-4" style={rise(t, T.app + 100, { y: 16, blur: 4 })}>
        {FILTERS.map(([label, any]) => (
          <span key={label} className="flex flex-col gap-1.5 text-left text-sm font-medium text-ink">{label}
            <span className="flex items-center justify-between rounded-md border border-border-strong bg-surface-raised px-3 py-2.5 text-sm font-normal text-ink">{any}<ChevronDown className="size-4 text-ink-secondary" aria-hidden /></span></span>
        ))}
      </div>
      <div className="flex items-center justify-between gap-2 text-sm text-ink-secondary" style={rise(t, T.app + 150, { y: 12, blur: 0 })}>
        <span className="inline-flex items-center gap-2"><input type="checkbox" readOnly tabIndex={-1} className="size-4 accent-yellow" />Open to mentoring</span>
        <span>{TOTAL} people</span>
      </div>
      <ul ref={gridRef} className="grid grid-cols-3 gap-5">
        {GRID.map((a, i) => {
          // Cards appear as their ghost avatar lands (first three rows); later rows were already there.
          const land = T.multiply + 120 + Math.min(i, LANDED - 1) * 45 + 850;
          const o = prog(t, land - 120, 320);
          return (
            <li key={a.id} ref={i === ISHITA_INDEX ? ishRef : undefined} className="h-[236px]" style={{ opacity: o, transform: i === ISHITA_INDEX ? `scale(${tap})` : undefined }}>
              <AlumniCard a={a} />
            </li>
          );
        })}
      </ul>
    </div>
  );
}

function Profile({ t, reqRef }: { t: number; reqRef: React.Ref<HTMLSpanElement> }) {
  const requested = t >= T.requested;
  const press = t >= T.tapRequest && t < T.tapRequest + 360 ? lerp(0.96, 1, prog(t, T.tapRequest + 180, 180)) : 1;
  const h2 = "mb-4 text-2xl font-bold tracking-tight text-ink";
  return (
    <div className="flex flex-col">
      <header className="-mx-6 rounded-xl bg-[radial-gradient(60%_120%_at_85%_0%,rgba(237,192,1,.20),transparent_70%),linear-gradient(to_bottom,#F5F5F2,#FDFDFD)] px-6 pb-10 pt-5">
        <span className="inline-flex items-center gap-1 text-sm text-ink-secondary"><ChevronLeft className="size-4" aria-hidden />Back to Alumni Network</span>
        <div className="mt-7 flex flex-wrap items-center gap-6">
          <Avatar url={null} className="size-32 bg-glass-heavy shadow-glass" />
          <div className="min-w-0 flex-1 basis-80">
            <div className="flex flex-wrap items-center gap-3"><h1 className="text-4xl font-bold tracking-tight text-ink">{ISHITA.name}</h1><span className="rounded-pill border border-border-strong bg-surface-muted px-2.5 py-1 text-xs text-ink-secondary">Demo profile</span></div>
            <p className="mt-2 text-lg text-ink">{ISHITA.line}</p>
            <ul className="mt-2 flex flex-wrap gap-x-5 gap-y-1.5 text-sm text-ink-secondary"><li className="inline-flex items-center gap-1.5"><School className="size-4" aria-hidden />{ISHITA.school}</li><li className="inline-flex items-center gap-1.5"><MapPin className="size-4" aria-hidden />{ISHITA.country}</li></ul>
          </div>
        </div>
        <div className="mt-6 flex flex-wrap gap-2">
          <span ref={reqRef} className="inline-flex" style={{ transform: `scale(${press})` }}><Button type="button" tabIndex={-1} disabled={requested}><HandHelping aria-hidden />{requested ? "Requested" : "Request mentoring"}</Button></span>
          <span className={cn(buttonVariants({ variant: "tertiary" }))}><Landmark aria-hidden />View university</span>
          <span className={cn(buttonVariants({ variant: "tertiary" }))}><Share aria-hidden />Share profile</span>
        </div>
      </header>
      <div className="mt-2 grid gap-8 grid-cols-[minmax(0,1fr)_290px]">
        <div className="flex min-w-0 flex-col gap-9">
          <section><h2 className={h2}>Overview</h2><Card className="flex flex-col gap-6">
            <p className="text-lg leading-relaxed text-ink">{ISHITA.bio}</p>
            <div><h3 className="text-sm font-semibold text-ink">Ask me about</h3><ul className="mt-2 flex flex-wrap gap-2">{ISHITA.topics.map((x) => <li key={x} className="rounded-pill border border-border-soft bg-surface-subtle px-3 py-1.5 text-sm text-ink">{x}</li>)}</ul></div>
            <div><MentoringBadge /></div>
          </Card></section>
          <section><h2 className={h2}>Education</h2><Card><ol className="flex flex-col">
            {ISHITA.education.map(([n, d], i) => { const Icon = i ? GraduationCap : School; return (
              <li key={n} className="relative flex gap-4 pb-8 last:pb-0">{i === 0 ? <span aria-hidden className="absolute left-5 top-10 h-[calc(100%-2.5rem)] w-0.5 bg-yellow" /> : null}<span aria-hidden className={cn("z-10 flex size-10 shrink-0 items-center justify-center rounded-full", i ? "bg-yellow text-ink" : "border border-border-strong bg-surface-raised text-ink")}><Icon className="size-5" /></span><div><p className="font-semibold text-ink">{n}</p><p className="text-sm text-ink-secondary">{d}</p></div></li>); })}
          </ol></Card></section>
        </div>
        <aside><Card className="p-5"><h2 className="text-lg font-bold tracking-tight text-ink">At a glance</h2><ul className="mt-4 flex flex-col gap-3 text-sm">{ISHITA.glance.map(([l, v], i) => { const Icon = GLANCE_ICONS[i] ?? Calendar; return <li key={l} className="flex gap-2.5"><Icon className="mt-0.5 size-4 shrink-0 text-ink-secondary" aria-hidden /><span className="text-ink-secondary">{l}: <strong className="text-ink">{v}</strong></span></li>; })}</ul></Card></aside>
      </div>
    </div>
  );
}

/** RequestMentoring's dialog, centred in the viewport over a paper veil. */
function Dialog({ t, sendRef }: { t: number; sendRef: React.Ref<HTMLSpanElement> }) {
  const o = Math.min(prog(t, T.dialog, 260), 1 - prog(t, T.close, 250));
  const sIn = prog(t, T.dialog, 320, EASE.out);
  const field = "w-full rounded-md border border-border-strong bg-surface-raised px-3 py-2.5 text-sm font-normal text-ink";
  const press = t >= T.tapSend && t < T.tapSend + 360 ? lerp(0.96, 1, prog(t, T.tapSend + 180, 180)) : 1;
  const why = typed(REQUEST.why, t, T.typing, 32);
  return (
    <>
      <div className="absolute inset-0" style={{ background: "rgba(253,253,253,.82)", opacity: o }} />
      {/* Centred in the 1440×810 viewport by position (not a translate), so useBox measures the Send button where it is. */}
      <div className="absolute w-[512px]" style={{ left: (1440 - 512) / 2, top: 205, opacity: o, transform: `translate3d(0, ${lerp(14, 0, sIn)}px, 0) scale(${lerp(0.97, 1, sIn)})` }}>
        <div className="relative flex flex-col gap-4 rounded-xl border border-black/[0.08] bg-glass-heavy p-6 shadow-glass-float">
          <X className="absolute right-4 top-4 size-4 text-ink-secondary" aria-hidden />
          <div><h2 className="text-lg font-semibold text-ink">Ask {ISHITA.first} to mentor you</h2>
            <p className="mt-1 text-sm text-ink-secondary">Your counsellor reviews this and arranges any introduction. Your contact details aren&rsquo;t shared.</p></div>
          <span className="flex flex-col gap-1.5 text-sm font-semibold text-ink">What would you like help with?
            <span className={cn(field, "flex items-center justify-between")}>{t >= T.typing - 150 ? REQUEST.topic : "Choose a topic"}<ChevronDown className="size-4 text-ink-secondary" aria-hidden /></span></span>
          <span className="flex flex-col gap-1.5 text-sm font-semibold text-ink">Why {ISHITA.first}?
            <span className={cn(field, "min-h-[96px] ring-2 ring-yellow")}>{why}<span aria-hidden className="ml-px inline-block h-[1em] w-px translate-y-[2px] bg-ink" style={{ opacity: t < T.send ? 1 : 0 }} /></span></span>
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="tertiary" tabIndex={-1}>Cancel</Button>
            <span ref={sendRef} className="inline-flex" style={{ transform: `scale(${press})` }}><Button type="button" tabIndex={-1} disabled={why.length === 0}>Send to counsellor</Button></span>
          </div>
        </div>
      </div>
    </>
  );
}
