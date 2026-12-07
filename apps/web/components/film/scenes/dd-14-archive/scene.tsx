"use client";
// dd-14-archive (Demo Day v2, 16:9). Synced to take 13 (scene 14's line, real VO).
// Title: file tabs Class of 2024 / 2025 / 2026 slide in like a filing drawer, 2026 lifts out in yellow
// on "graduates", "Nothing" lands on "nothing", "is lost." on "is" (the spoken words; the storyboard's
// "gets lost" was not said). The tabs are a title graphic only, never an app filter.
// Then the folder opens into the real Graduates Archive list (counsellor, desktop) on "the graduates
// archive"; the pointer opens the row on "keeps"; the record's sections fill in through "every student
// journey"; the UCL "Offer accepted" row lands on "class" (so each new class…) and holds ≈2.1 s through
// "learns from the last" to the hand-off. The camera drifts slowly the whole time (no still frames).
// FILM-ONLY RECORD (PO, 7 Dec 2026): the real record is empty, which must never appear, so the record is
// an animated screen with invented content (data.ts). It is never written to the database, and the app
// and seed are unchanged. Its shell, header, Card, StatusPill, Button, ApplicationStatusPill and the
// note-visibility pill are the app's own markup and components
// (app/counsellor/graduates/[id]/page.tsx, students/[id]/applications/page.tsx, the notes list); the
// sections the real page doesn't have are laid out in that same vocabulary.
// Deliberately absent: IB score, EE/TOK grades, mentor name, subject list, any empty state.
// Palette: the Accepted pill and row get Epicenter Yellow; offer/interview/not-successful pills are
// neutral (shell.tsx NEUTRAL_CSS), never green.
import { Check, ChevronLeft, ChevronRight, Eye, GraduationCap, Pencil, Plus } from "lucide-react";
import { Button, Card, StatusPill } from "@epicenter/ui";
import { ApplicationStatusPill } from "@/lib/status-display";
import { FilmScene } from "@/components/film/timeline";
import { Rings } from "@/components/film/fx";
import { EASE, lerp, prog, rise } from "@/components/film/motion";
import { DepthDrift, DesktopSurface, H, W } from "@/components/film/dd/shared";
import { vo } from "@/components/film/dd/vo";
import { Pointer, Shell, useBox, type Key } from "../dd-12-universities/shell";
import { APPS, EMAIL, GRAD, MILESTONES, NOTE, TABS } from "./data";

const V = vo("dd-14-archive");
export const DURATION = V.duration;
const F2 = 67; // land on the word + 2 frames
const w = (s: string, n = 1) => V.word(s, n) + F2;
const T = {
  drawer: 120, eyebrow: 300,
  lift: w("graduates"), // "when a class graduates"
  nothing: w("nothing"), isLost: w("is"),
  open: V.word("the") - 150, // the folder opens as "the graduates archive" starts
  app: V.word("the"), row: w("archive"),
  pointer: w("archive") + 100, tapRow: w("keeps"),
  swap: w("keeps") + 200, record: w("keeps") + 320,
  dest: w("every"), apps: w("student"), rows: w("journey"), miles: w("as"), note: w("is", 2),
  push: V.word("is", 2) + 100, pushDur: 800,
  accept: w("class", 2), // "so each new CLASS learns from the last": the one hold, ≈2.1 s to the hand-off
};

export function Dd14ArchiveScene() { return <FilmScene duration={DURATION} width={W} height={H}>{(t) => <Frame t={t} />}</FilmScene>; }

export function Frame({ t }: { t: number }) {
  return (
    <DepthDrift t={t} duration={DURATION}>
      {t < T.open + 700 ? <Title t={t} /> : null}
      {t >= T.app ? <App t={t} /> : null}
    </DepthDrift>
  );
}

/** A filing drawer of three class folders; the 2026 folder lifts out in yellow, then opens. */
function Title({ t }: { t: number }) {
  const open = prog(t, T.open, 600, EASE.inOut);
  const lift = prog(t, T.lift, 700, EASE.inOut);
  return (
    <div className="absolute inset-0">
      <div className="absolute" style={{ left: 230, top: 300, width: 680, height: 460, opacity: 1 - open }}>
        {TABS.map((label, i) => {
          const front = i === 2;
          const s = prog(t, T.drawer + i * 140, 750, EASE.out);
          const y = lerp(260, 0, s) + i * 70 + (front ? lerp(0, -56, lift) : 0);
          const fill = front ? `rgba(237,192,1,${lift.toFixed(3)})` : "#FDFDFD";
          const grow = front ? lerp(1, 1.5, open) : 1;
          return (
            <div key={label} className="absolute left-0 top-0" style={{ transform: `translate3d(${i * 16 + (front ? lerp(0, 44, lift) : 0)}px, ${y}px, 0) rotate(${front ? lerp(0, -2, lift) : 0}deg) scale(${grow})`, transformOrigin: "50% 40%", opacity: Math.min(1, s * 1.6), zIndex: i }}>
              <div className="relative" style={{ width: 600, height: 300 }}>
                <span className="absolute flex h-[58px] items-center rounded-t-[16px] px-6 text-[26px] font-bold text-ink"
                  style={{ left: 24 + i * 176, top: 0, background: fill, border: "1.5px solid #000", borderBottom: "none" }}>{label}</span>
                <div className="absolute inset-x-0 bottom-0 rounded-[20px] shadow-[0_8px_30px_rgba(0,0,0,.06)]" style={{ top: 56, background: fill, border: "1.5px solid #000" }} />
              </div>
            </div>
          );
        })}
      </div>
      <div className="absolute left-[1000px] top-1/2 w-[760px] -translate-y-1/2" style={{ opacity: 1 - open, filter: open > 0 ? `blur(${(open * 6).toFixed(2)}px)` : undefined }}>
        <p className="text-[22px] font-bold uppercase tracking-[0.18em] text-ink-secondary" style={rise(t, T.eyebrow, { y: 14, blur: 4 })}>Graduates archive</p>
        <h2 className="mt-6 text-[110px] font-bold leading-[1.0] tracking-tight text-ink">
          <span className="block" style={rise(t, T.nothing - 60, { y: 40, blur: 8, dur: 450 })}>Nothing</span>
          <span className="block" style={rise(t, T.isLost - 60, { y: 40, blur: 8, dur: 450 })}>is lost.</span>
        </h2>
      </div>
    </div>
  );
}

function App({ t }: { t: number }) {
  const [rowRef, row] = useBox<HTMLDivElement>();
  const enter = prog(t, T.app, 700, EASE.out);
  const swap = prog(t, T.swap, 260, EASE.inOut);
  const push = prog(t, T.push, T.pushDur, EASE.inOut);
  const rowAt: [number, number] = row ? [row.x + row.w * 0.3, row.y + row.h / 2] : [600, 260];
  const keys: Key[] = [{ at: T.pointer, x: 1150, y: 620 }, { at: T.tapRow, x: rowAt[0], y: rowAt[1], dur: 700 }];
  const tap = t >= T.tapRow && t < T.tapRow + 360 ? lerp(0.985, 1, prog(t, T.tapRow + 180, 180)) : 1;
  const rowIn = rise(t, T.row - 250, { y: 40, blur: 6, dur: 700 });
  return (
    <div className="absolute inset-0" style={{ opacity: Math.min(1, enter * 1.6), transform: `translate3d(0, ${lerp(30, 0, enter)}px, ${lerp(-160, 0, enter)}px)`, filter: enter < 1 ? `blur(${lerp(8, 0, enter).toFixed(2)}px)` : undefined }}>
      {/* The whole record stays in frame (5% overscan): the app sits at 0.92 and eases to 0.94 before the
          "Accepted" hold; the emphasis is the yellow row, not a crop. */}
      <DesktopSurface camera={{ scale: lerp(0.92, 0.935, prog(t, T.app, DURATION - T.app, EASE.linear)) + 0.01 * push, origin: [W / 2, H * 0.55] }}>
        <Shell role="counsellor" active="Graduates Archive" email={EMAIL}>
          <div className="relative">
            {t < T.swap + 300 ? (
              <div className="flex flex-col gap-6" style={{ opacity: 1 - swap, transform: `translate3d(0, ${lerp(0, -20, swap)}px, 0)` }}>
                <div className="flex flex-wrap items-end justify-between gap-3">
                  <div><h1 className="text-3xl font-bold tracking-tight text-ink">Graduates Archive</h1><p className="mt-1 max-w-2xl text-sm text-ink-secondary">Where past students went, and how they got there, kept for future students with their consent.</p></div>
                  <Button size="sm" tabIndex={-1}><Plus aria-hidden />Add a graduate</Button>
                </div>
                <div ref={rowRef} style={{ ...rowIn, transform: `${rowIn.transform} scale(${tap})` }}>
                  <Card className="p-0">
                    <div className="grid min-h-16 grid-cols-[minmax(0,1.2fr)_70px_minmax(0,1.6fr)_minmax(0,1.2fr)_auto_20px] items-center gap-x-5 gap-y-1 px-5 py-3">
                      <span className="font-semibold text-ink">{GRAD.name}</span><span className="text-sm text-ink-secondary">{GRAD.year}</span>
                      <span className="text-sm text-ink">{GRAD.destination.course}, {GRAD.destination.university}</span><span className="text-sm text-ink-secondary" />
                      <StatusPill status="complete" label="Consent recorded" /><ChevronRight className="size-4 text-ink-tertiary" aria-hidden />
                    </div>
                  </Card>
                </div>
              </div>
            ) : null}
            {t >= T.record ? <Record t={t} /> : null}
          </div>
        </Shell>
        <Rings t={t} start={T.tapRow} x={rowAt[0]} y={rowAt[1]} maxR={56} />
        <Pointer t={t} keys={keys} taps={[T.tapRow]} show={T.pointer} hide={T.swap + 100} />
      </DesktopSurface>
    </div>
  );
}

const fill = (t: number, at: number) => rise(t, at, { y: 18, blur: 4, dur: 600 });

/** Film-only record: header (real page markup), then destination, applications, milestones, shared note. */
function Record({ t }: { t: number }) {
  const rIn = prog(t, T.record, 450, EASE.out);
  const acc = prog(t, T.accept, 520, EASE.inOut);
  return (
    <div className="absolute inset-x-0 top-0 flex flex-col gap-5" style={{ opacity: rIn, transform: `translate3d(0, ${lerp(20, 0, rIn)}px, 0)` }}>
      <style>{`.dd14-acc .bg-complete-bg{background-color:rgba(237,192,1,${(0.18 + 0.82 * acc).toFixed(3)})!important;border-color:#EDC001!important}`}</style>
      <div>
        <span className="inline-flex items-center gap-1 text-sm text-ink-secondary"><ChevronLeft className="size-4" aria-hidden />Graduates Archive</span>
        <div className="mt-2 flex flex-wrap items-end justify-between gap-3">
          <div><h1 className="text-3xl font-bold tracking-tight text-ink">{GRAD.name}</h1><p className="mt-1 text-sm text-ink-secondary">Class of {GRAD.year} · {GRAD.school}</p></div>
          <div className="flex flex-wrap items-center gap-3"><StatusPill status="complete" label={`Consent recorded ${GRAD.consentOn}`} /><Button size="sm" variant="tertiary" tabIndex={-1}><Pencil aria-hidden />Edit</Button></div>
        </div>
      </div>
      <div className="grid grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)] gap-5">
        <div className="flex flex-col gap-5">
          <div style={fill(t, T.dest)}>
            <Card className="flex items-center gap-4 py-4">
              <span className="grid size-11 place-items-center rounded-md border border-border-soft bg-surface-muted text-ink"><GraduationCap className="size-5" aria-hidden /></span>
              <div className="min-w-0"><p className="text-xs font-semibold uppercase tracking-wide text-ink-tertiary">Final destination</p>
                <p className="mt-0.5 text-lg font-bold text-ink">{GRAD.destination.university} · {GRAD.destination.course}</p></div>
              <p className="ml-auto text-sm text-ink-secondary">{GRAD.destination.city}</p>
            </Card>
          </div>
          <div style={fill(t, T.apps)}>
            <Card className="py-4">
              <div className="mb-1 flex items-center justify-between"><h2 className="text-base font-bold text-ink">Applications</h2><span className="text-xs text-ink-tertiary">{APPS.length} universities</span></div>
              <ul className="divide-y divide-border-soft">
                {APPS.map((a, i) => (
                  <li key={a.university} className={a.accepted ? "dd14-acc relative -mx-3 flex items-center gap-3 rounded-md px-3 py-2.5" : "flex items-center gap-3 py-2.5"}
                    style={{ ...rise(t, T.rows + i * 110, { y: 12, blur: 3, dur: 500 }), ...(a.accepted ? { background: `rgba(237,192,1,${(0.14 * acc).toFixed(3)})`, boxShadow: acc > 0 ? `inset 3px 0 0 rgba(237,192,1,${acc.toFixed(3)})` : undefined } : {}) }}>
                    <div className="min-w-0 flex-1"><p className="truncate text-sm font-bold text-ink">{a.university}</p><p className="truncate text-xs text-ink-secondary">{a.meta}</p></div>
                    <ApplicationStatusPill status={a.status} decision={a.decision ?? null} />
                  </li>
                ))}
              </ul>
            </Card>
          </div>
        </div>
        <div className="flex flex-col gap-5">
          <div style={fill(t, T.miles)}>
            <Card className="py-4">
              <h2 className="mb-2 text-base font-bold text-ink">Milestones</h2>
              <ul className="flex flex-col gap-2.5">
                {MILESTONES.map((m, i) => (
                  <li key={m} className="flex items-center gap-2.5 text-sm text-ink" style={rise(t, T.miles + 150 + i * 90, { y: 8, blur: 2, dur: 450 })}>
                    <span className="grid size-5 shrink-0 place-items-center rounded-full bg-ink text-white"><Check className="size-3" strokeWidth={3} aria-hidden /></span>{m}
                  </li>
                ))}
              </ul>
            </Card>
          </div>
          <div style={fill(t, T.note)}>
            <Card className="py-4">
              <div className="mb-2 flex flex-wrap items-center gap-2">
                <span className="text-sm font-bold text-ink">{NOTE.date}</span>
                <span className="text-xs text-ink-tertiary">Counsellor note</span>
                <span className="ml-auto inline-flex items-center gap-1 rounded-pill border border-border-strong bg-surface-muted px-2.5 py-1 text-[11px] font-bold text-ink-secondary"><Eye className="size-3" aria-hidden /> Shared</span>
              </div>
              <p className="text-sm leading-relaxed text-ink">{NOTE.text}</p>
            </Card>
          </div>
        </div>
      </div>
    </div>
  );
}
