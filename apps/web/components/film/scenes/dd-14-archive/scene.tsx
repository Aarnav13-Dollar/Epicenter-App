"use client";
// dd-14-archive (Demo Day, 16:9): file tabs Class of 2024 / 2025 / 2026 slide in like a filing drawer,
// 2026 lifts out in yellow beside "Nothing gets lost.", then opens into the real Graduates Archive
// (counsellor, desktop) → the one graduate's row → his record, held.
// RE-SCOPED with the PO (7 Dec 2026): the app has no class filter, no outcomes view and one graduate. The
// tabs are a title graphic only; the record is shown as the app shows it, "No Graduate Brief yet"
// included (nothing invented). The hold frames the header block: name, Class of 2026 · Political
// Science · UCL, consent.
// Look: film-out/demo-day/reference/14-1-archive.png, 14-2-record.png. Markup: app/counsellor/graduates
// page.tsx and [id]/page.tsx, class for class; real StatusPill, Card, Button. GraduateForm's trigger is
// drawn as its Button (the form opens a live dialog). Film-only counsellor email (dd/cast.ts).
import { ChevronLeft, ChevronRight, Pencil, Plus } from "lucide-react";
import { Button, Card, StatusPill } from "@epicenter/ui";
import { FilmScene } from "@/components/film/timeline";
import { Rings } from "@/components/film/fx";
import { EASE, lerp, prog, rise } from "@/components/film/motion";
import { DepthDrift, DesktopSurface, H, W } from "@/components/film/dd/shared";
import { vo } from "@/components/film/dd/vo";
import { Pointer, Shell, useBox, type Key } from "../dd-12-universities/shell";
import { EMAIL, GRAD, TABS } from "./data";

const V = vo("dd-14-archive");
export const DURATION = V.duration;
const T = {
  drawer: 150, lift: 1150, eyebrow: 700, title: 850, open: 2250,
  app: 2450, pointer: 3700, row: 4400, tapRow: 4600, swap: 4750, record: 4950,
  // The push-in settles on the record before "learns from the last", then holds.
  push: 5600, pushDur: 1100,
};

export function Dd14ArchiveScene() { return <FilmScene duration={DURATION} width={W} height={H}>{(t) => <Frame t={t} />}</FilmScene>; }

export function Frame({ t }: { t: number }) {
  return (
    <DepthDrift t={t} duration={DURATION}>
      {t < T.app + 500 ? <Title t={t} /> : null}
      {t >= T.app ? <App t={t} /> : null}
    </DepthDrift>
  );
}

/** A filing drawer of three class folders; the 2026 folder lifts out in yellow. */
function Title({ t }: { t: number }) {
  const open = prog(t, T.open, 550, EASE.inOut);
  const lift = prog(t, T.lift, 700, EASE.inOut);
  return (
    <div className="absolute inset-0">
      {/* Drawer of folders */}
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
      {/* Words */}
      <div className="absolute left-[1000px] top-1/2 w-[760px] -translate-y-1/2" style={{ opacity: 1 - open, filter: open > 0 ? `blur(${(open * 6).toFixed(2)}px)` : undefined }}>
        <p className="text-[22px] font-bold uppercase tracking-[0.18em] text-ink-secondary" style={rise(t, T.eyebrow, { y: 14, blur: 4 })}>Graduates archive</p>
        <h2 className="mt-6 text-[110px] font-bold leading-[1.0] tracking-tight text-ink">
          <span className="block" style={rise(t, T.title, { y: 40, blur: 8 })}>Nothing</span>
          <span className="block" style={rise(t, T.title + 160, { y: 40, blur: 8 })}>gets lost.</span>
        </h2>
      </div>
    </div>
  );
}

function App({ t }: { t: number }) {
  const [rowRef, row] = useBox<HTMLDivElement>();
  const enter = prog(t, T.app, 700, EASE.out);
  const swap = prog(t, T.swap, 260, EASE.inOut);
  const rIn = prog(t, T.record, 450, EASE.out);
  const push = prog(t, T.push, T.pushDur, EASE.inOut);
  const rowAt: [number, number] = row ? [row.x + row.w * 0.3, row.y + row.h / 2] : [600, 260];
  const keys: Key[] = [{ at: T.pointer, x: 1150, y: 620 }, { at: T.row, x: rowAt[0], y: rowAt[1], dur: 700 }];
  const tap = t >= T.tapRow && t < T.tapRow + 360 ? lerp(0.985, 1, prog(t, T.tapRow + 180, 180)) : 1;
  return (
    <div className="absolute inset-0" style={{ opacity: Math.min(1, enter * 1.6), transform: `translate3d(0, ${lerp(30, 0, enter)}px, ${lerp(-160, 0, enter)}px)`, filter: enter < 1 ? `blur(${lerp(8, 0, enter).toFixed(2)}px)` : undefined }}>
      <DesktopSurface camera={{ scale: lerp(1, 1.05, push), origin: [W * 0.55, H * 0.1] }}>
        <Shell role="counsellor" active="Graduates Archive" email={EMAIL}>
          <div className="relative">
            {t < T.swap + 300 ? (
              <div className="flex flex-col gap-6" style={{ opacity: 1 - swap, transform: `translate3d(0, ${lerp(0, -20, swap)}px, 0)` }}>
                <div className="flex flex-wrap items-end justify-between gap-3">
                  <div><h1 className="text-3xl font-bold tracking-tight text-ink">Graduates Archive</h1><p className="mt-1 max-w-2xl text-sm text-ink-secondary">Where past students went, and how they got there, kept for future students with their consent.</p></div>
                  <Button size="sm" tabIndex={-1}><Plus aria-hidden />Add a graduate</Button>
                </div>
                <div ref={rowRef} style={{ ...rise(t, T.app + 250, { y: 40, blur: 6, dur: 800 }), transform: `${rise(t, T.app + 250, { y: 40, blur: 6, dur: 800 }).transform} scale(${tap})` }}>
                  <Card className="p-0">
                    <div className="grid min-h-16 grid-cols-[minmax(0,1.2fr)_70px_minmax(0,1.6fr)_minmax(0,1.2fr)_auto_20px] items-center gap-x-5 gap-y-1 px-5 py-3">
                      <span className="font-semibold text-ink">{GRAD.name}</span><span className="text-sm text-ink-secondary">{GRAD.year}</span>
                      <span className="text-sm text-ink">{GRAD.course}, {GRAD.university}</span><span className="text-sm text-ink-secondary" />
                      <StatusPill status="complete" label="Consent recorded" /><ChevronRight className="size-4 text-ink-tertiary" aria-hidden />
                    </div>
                  </Card>
                </div>
              </div>
            ) : null}
            {t >= T.record ? (
              <div className="absolute inset-x-0 top-0 flex flex-col gap-6" style={{ opacity: rIn, transform: `translate3d(0, ${lerp(20, 0, rIn)}px, 0)` }}>
                <div><span className="inline-flex items-center gap-1 text-sm text-ink-secondary"><ChevronLeft className="size-4" aria-hidden />Graduates Archive</span>
                  <div className="mt-2 flex flex-wrap items-end justify-between gap-3">
                    <div><h1 className="text-3xl font-bold tracking-tight text-ink">{GRAD.name}</h1><p className="mt-1 text-sm text-ink-secondary">Class of {GRAD.year} · {GRAD.course} · {GRAD.university}</p></div>
                    <div className="flex flex-wrap items-center gap-3"><StatusPill status="complete" label={`Consent recorded ${GRAD.consentOn}`} /><Button size="sm" variant="tertiary" tabIndex={-1}><Pencil aria-hidden />Edit</Button></div>
                  </div>
                </div>
                <Card className="py-12 text-center"><h2 className="text-xl font-bold text-ink">No Graduate Brief yet</h2><p className="mx-auto mt-2 max-w-md text-sm text-ink-secondary">Add a PDF or a link with Edit.</p></Card>
              </div>
            ) : null}
          </div>
        </Shell>
        <Rings t={t} start={T.tapRow} x={rowAt[0]} y={rowAt[1]} maxR={56} />
        <Pointer t={t} keys={keys} taps={[T.tapRow]} show={T.pointer} hide={T.swap + 100} />
      </DesktopSurface>
    </div>
  );
}

