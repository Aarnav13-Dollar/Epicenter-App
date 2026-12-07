"use client";
// 06-profile-builder: search → add → roadmap. Look: film-out/reference/student-builder-search-phone.png,
// student-builder-added-toast-*.png, student-roadmap-phone.png.
// Real components: OpportunityCard (components/opportunities/opportunity-card.tsx), TrackControl
// (components/builder/builder-browse.tsx), Button, Card, StatusPill. The search box is
// OpportunityFilters' input; the toast is components/shared/toast.tsx's markup (the real one is a
// timed provider); the roadmap row is app/student/roadmap's row with the "Check" button.
// The app shows the toast bottom-centre; the film places it above the Reels unsafe zone.
import { Check, Circle, ExternalLink, Plus, Search, X } from "lucide-react";
import { Button, Card, StatusPill } from "@epicenter/ui";
import { OpportunityCard } from "@/components/opportunities/opportunity-card";
import { TrackControl } from "@/components/builder/builder-browse";
import { FilmScene, PhoneSurface, framed, type Box, unframe } from "@/components/film/timeline";
import { Rings, press, useAnchor } from "@/components/film/fx";
import { EASE, curve, lerp, motionBlur, prog, rise, tween, typed } from "@/components/film/motion";
import { ECONOMETRICS, EXISTING, MILESTONE, QUERY } from "./data";

export const DURATION = 4900;
const T = { search: 0, type: 300, results: 1150, tap: 1950, toast: 2080, swap: 2450, fly: 2550, land: 3400, check: 3500 };
const S = 2.2;

export function ProfileBuilderScene() { return <FilmScene duration={DURATION}>{(t) => <Frame t={t} />}</FilmScene>; }

function FrameInner({ t }: { t: number }) {
  const [addRef, addAt] = useAnchor<HTMLSpanElement>({ t, at: T.tap });
  const [slotRef, slotAt] = useAnchor<HTMLDivElement>({ t, at: T.fly });
  const added = t >= T.tap + 140;
  const swap = prog(t, T.swap, 700, EASE.inOut); // browse page out, roadmap in
  const landed = t >= T.land;
  return (
    <>
      <PhoneSurface x={64 - 24 * S} y={120} scale={S}>
        <div className="relative px-6" style={{ height: 1000 }}>
          {/* Browse everything: search, then the matching card */}
          <div className="absolute inset-x-6 top-0 flex flex-col gap-4" style={{ opacity: 1 - swap, transform: `translate3d(0, ${lerp(0, -80, swap)}px, 0) scale(${lerp(1, 0.96, swap)})`, filter: swap > 0 && swap < 1 ? `blur(${(swap * 5).toFixed(2)}px)` : undefined }}>
            <label className="relative" style={rise(t, T.search)}>
              <Search className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-ink-tertiary" aria-hidden />
              <span className="block w-full rounded-md border border-border-strong bg-surface-raised py-2 pl-9 pr-3 text-sm text-ink">
                {typed(QUERY, t, T.type, 42) || <span className="text-ink-tertiary">Search opportunities</span>}
                {t >= T.type && t < T.results + 200 ? <span className="ml-px inline-block h-[1em] w-px translate-y-[2px] bg-ink" style={{ opacity: Math.floor(t / 350) % 2 ? 0.2 : 1 }} /> : null}
              </span>
            </label>
            <p className="text-sm text-ink-secondary" style={rise(t, T.results, { dur: 420, y: 8, blur: 0 })}>Matching “{QUERY}”</p>
            <div style={rise(t, T.results + 80, { y: 50, blur: 10, dur: 700 })}>
              <OpportunityCard o={ECONOMETRICS}>
                <TrackControl id={ECONOMETRICS.id} title={ECONOMETRICS.title} selfDirected={false} initial={null} />
                <div className="flex w-full flex-wrap items-center gap-3">
                  {added ? <span style={{ opacity: prog(t, T.tap + 140, 200) }}><StatusPill status="pending" label="On your roadmap" /></span>
                    : <span ref={addRef} className="inline-flex" style={{ transform: `scale(${press(t, T.tap)})` }}><Button size="sm" variant="tertiary" tabIndex={-1}><Plus aria-hidden />Add to my plan</Button></span>}
                  <span className="ml-auto inline-flex items-center gap-1 text-sm font-semibold text-ink underline underline-offset-4">Sign up on the official page<ExternalLink className="size-3.5" aria-hidden /></span>
                </div>
              </OpportunityCard>
            </div>
          </div>

          {/* Roadmap: the Profile Builder milestone the item lands in */}
          {t >= T.swap ? (
            <div className="absolute inset-x-6 top-10" style={{ opacity: swap, transform: `translate3d(0, ${lerp(120, 0, swap)}px, 0)` }}>
              <p className="text-xs font-bold uppercase tracking-wide text-ink-secondary">Roadmap</p>
              <h1 className="mb-5 mt-1 text-3xl font-bold tracking-tight text-ink">Your roadmap</h1>
              <Card>
                <h2 className="text-lg font-bold text-ink">{MILESTONE}</h2>
                <ul className="mt-2 flex flex-col divide-y divide-border-soft">
                  <Row title={EXISTING.title} due={EXISTING.due} />
                  <li className="py-4" style={{ opacity: landed ? prog(t, T.land, 260) : 0 }}>
                    <div ref={slotRef} className="flex flex-wrap items-center gap-3">
                      <div className="min-w-0 flex-1"><p className="text-sm font-medium text-ink">{ECONOMETRICS.title}</p><p className="text-xs text-ink-secondary">Start any time</p></div>
                      <ToDo />
                      <span className="inline-flex" style={{ transform: `scale(${tween(t, T.check, 380, 0.7, 1)})`, opacity: prog(t, T.check, 200) }}>
                        <Button size="sm" tabIndex={-1}><DrawnCheck p={prog(t, T.check + 150, 450, EASE.draw)} />Check</Button>
                      </span>
                    </div>
                  </li>
                </ul>
              </Card>
            </div>
          ) : null}
        </div>
        {addAt ? <Rings t={t} start={T.tap} x={addAt.x} y={addAt.y} maxR={90} /> : null}
        {addAt && slotAt ? <FlyingItem t={t} from={addAt} to={slotAt} /> : null}
      </PhoneSurface>

      {/* Toast (components/shared/toast.tsx), above the unsafe bottom band */}
      {t >= T.toast && t < T.land + 360 ? (<div style={unframe(BOX)}>
        <div className="absolute inset-x-0 flex justify-center px-10" style={{ top: 1450, opacity: Math.min(prog(t, T.toast, 320), 1 - prog(t, T.land, 360)), transform: `translate3d(0, ${tween(t, T.toast, 450, -24, 0)}px, 0)` }}>
          <div className="flex max-w-xl origin-top items-center gap-3 rounded-lg border border-black/[0.08] bg-glass-heavy px-4 py-3 text-sm text-ink shadow-glass-float" style={{ transform: "scale(2)" }}>
            <span className="grid size-7 shrink-0 place-items-center rounded-pill bg-yellow text-ink"><Check className="size-4" aria-hidden /></span>
            <p>Added to your roadmap under <em className="font-semibold not-italic">{MILESTONE}</em></p>
            <span className="shrink-0 font-semibold underline underline-offset-4">View or move</span>
            <span className="grid size-8 shrink-0 place-items-center rounded-md text-ink-secondary"><X className="size-4" aria-hidden /></span>
          </div>
        </div>
      </div>) : null}
    </>
  );
}

function ToDo() {
  return <span className="inline-flex items-center gap-1.5 rounded-pill border border-border-strong bg-surface-muted px-2.5 py-1 text-xs font-semibold text-ink-secondary"><Circle className="size-3.5" aria-hidden />To do</span>;
}

function Row({ title, due }: { title: string; due: string }) {
  return (
    <li className="py-4"><div className="flex flex-wrap items-center gap-3">
      <div className="min-w-0 flex-1"><p className="text-sm font-medium text-ink">{title}</p><p className="text-xs text-ink-secondary">{due}</p></div>
      <ToDo /><Button size="sm" tabIndex={-1}><Check aria-hidden />Check</Button>
    </div></li>
  );
}

/** lucide's Check path, drawn on. */
function DrawnCheck({ p }: { p: number }) {
  return <svg viewBox="0 0 24 24" className="size-4" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d="M20 6 9 17l-5-5" pathLength={1} strokeDasharray={1} strokeDashoffset={1 - p} /></svg>;
}

/** The added item as a chip, flying on a curve from the Add button into its roadmap slot. */
function FlyingItem({ t, from, to }: { t: number; from: { x: number; y: number }; to: { x: number; y: number } }) {
  if (t < T.fly || t >= T.land + 240) return null;
  const at = (tt: number) => prog(tt, T.fly, T.land - T.fly, EASE.inOut);
  const ctrl: [number, number] = [(from.x + to.x) / 2 + 120, Math.min(from.y, to.y) - 140];
  const [x, y] = curve(at(t), [from.x, from.y], ctrl, [to.x, to.y]);
  const blur = motionBlur((tt) => curve(at(tt), [from.x, from.y], ctrl, [to.x, to.y])[1], t, 1.2);
  return (
    <div className="absolute left-0 top-0" style={{ transform: `translate3d(${x - 90}px, ${y - 18}px, 0) scale(${lerp(1.05, 0.92, at(t))})`, filter: blur, opacity: 1 - prog(t, T.land, 220) }}>
      <span className="inline-flex h-9 w-[180px] items-center gap-2 rounded-md border border-border-soft bg-surface-raised px-3 text-sm font-medium text-ink shadow-glass-float">
        <span className="size-2 rounded-full bg-yellow" aria-hidden />{ECONOMETRICS.title}
      </span>
    </div>
  );
}

/** Content box in layout coordinates: centred and scaled to fill the frame (timeline.tsx Reframe). */
export const BOX: Box = { x0: 64, x1: 816, y0: 216, y1: 1400 };
export const Frame = framed(FrameInner, BOX);
