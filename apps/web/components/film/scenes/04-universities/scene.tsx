"use client";
// 04-universities: Find my best matches. Look: film-out/reference/student-universities-matches-desktop.png.
// Real components: FitRing and Monogram (components/universities/fit-ring.tsx), StatusPill and Card
// (@epicenter/ui). The header, chips and result card are UniversitiesBrowser's markup, class for
// class. Framing: a 600px column, so the card keeps its desktop arrangement (at 390px the app's
// band pill overlaps the name; the film does not reproduce that).
import { Bookmark, ChevronRight, GraduationCap, MapPin, Sparkles, Trophy, type LucideIcon } from "lucide-react";
import { Card, StatusPill, cn } from "@epicenter/ui";
import { FitRing, Monogram } from "@/components/universities/fit-ring";
import { FilmScene, PhoneSurface, framed, type Box } from "@/components/film/timeline";
import { Rings, press, useAnchor } from "@/components/film/fx";
import { EASE, countUp, depth, prog, rise, tween } from "@/components/film/motion";
import { NOT_VERIFIED, UNIS } from "./data";

export const DURATION = 4700;
const T = { head: 0, chips: 250, tap: 900, working: 1000, cards: 1350, pan: 1250 };
const S = 1.4, W = 600;
const CHIPS: [string, LucideIcon][] = [["Find my best matches", Sparkles], ["Where am I most competitive?", Trophy], ["Explore my major", GraduationCap]];

export function UniversitiesScene() { return <FilmScene duration={DURATION}>{(t) => <Frame t={t} />}</FilmScene>; }

function FrameInner({ t }: { t: number }) {
  const [chipRef, chipAt] = useAnchor<HTMLSpanElement>({ t, at: T.tap });
  const on = t >= T.tap + 120;
  return (
    <PhoneSurface x={50} y={tween(t, T.pan, 1100, 260, -230, EASE.inOut)} scale={S} width={W}>
      <div className="flex flex-col gap-8">
        <div className="mx-auto flex w-full flex-col items-center gap-3 pt-6 text-center">
          <p className="flex items-center gap-1.5 text-sm text-ink-secondary" style={rise(t, T.head)}>University <ChevronRight className="size-4" aria-hidden /> <span className="text-ink">Universities</span></p>
          <h1 className="text-4xl font-bold tracking-tight text-ink" style={rise(t, T.head + 80)}>Find universities that fit you.</h1>
          <div className="mt-2 flex w-full flex-wrap justify-center gap-2">
            {CHIPS.map(([label, Icon], i) => {
              const sel = i === 0 && on;
              const chip = (
                <span className={cn("inline-flex items-center gap-2 rounded-pill border px-4 py-2.5 text-sm", sel ? "border-yellow bg-glass-heavy font-bold text-ink shadow-glass" : "border-border-strong bg-surface-raised text-ink-secondary")}>
                  <Icon className="size-4" aria-hidden />{label}
                </span>
              );
              return <span key={label} ref={i === 0 ? chipRef : undefined} className="inline-flex" style={{ ...rise(t, T.chips + i * 70, { y: 12, blur: 0 }), ...(i === 0 ? { transform: `${rise(t, T.chips, { y: 12, blur: 0 }).transform} scale(${press(t, T.tap)})` } : {}) }}>{chip}</span>;
            })}
          </div>
          <div className="w-full text-left text-sm" style={{ minHeight: 20 }}>
            {t >= T.working && t < T.cards ? <p className="text-ink-secondary" style={{ opacity: prog(t, T.working, 200) }}>Working out the matches…</p> : null}
          </div>
        </div>

        <div className="flex min-w-0 flex-col gap-4" style={{ perspective: 1400 }}>
          <p className="text-sm text-ink-secondary" style={{ opacity: prog(t, T.cards, 400) }}>Fit is guidance on how well a university matches, never a prediction of admission.</p>
          <ul className="flex flex-col gap-4">
            {UNIS.slice(0, 3).map((u, i) => {
              const at = T.cards + i * 130;
              return (
                <li key={u.name} style={depth(t, at, { dur: 850 })}>
                  <Card className="p-5">
                    <div className="flex items-start gap-4">
                      <input type="checkbox" readOnly tabIndex={-1} className="mt-4 size-4 accent-yellow" />
                      <Monogram text={u.mono} />
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-2">
                          {u.rank ? <span className="text-sm text-ink-secondary">{u.rank}.</span> : null}
                          <span className="text-lg font-bold text-ink">{u.name}</span>
                          <Bookmark className="size-5 text-ink-secondary" aria-hidden />
                        </div>
                        <p className="mt-1 flex items-center gap-1 text-sm text-ink-secondary"><MapPin className="size-3.5" aria-hidden />{u.place}</p>
                      </div>
                      <div className="flex items-center gap-3">
                        <span style={{ opacity: prog(t, at + 950, 200), transform: `scale(${tween(t, at + 950, 380, 0.6, 1)})` }}><StatusPill status={u.band} /></span>
                        <FitRing pct={countUp(t, at + 300, u.fit, 1000)} />
                      </div>
                    </div>
                    <dl className="mt-4 grid grid-cols-3 gap-4">
                      {u.stats.map(([k, v]) => <div key={k} className="flex flex-col-reverse"><dt className="text-xs text-ink-secondary">{k}</dt><dd className={v === NOT_VERIFIED ? "text-sm text-ink-tertiary" : "font-semibold text-ink"}>{v}</dd></div>)}
                    </dl>
                    <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-border-soft pt-3 text-sm text-ink-secondary"><span>{u.why}</span></div>
                  </Card>
                </li>
              );
            })}
          </ul>
        </div>
      </div>
      {chipAt ? <Rings t={t} start={T.tap} x={chipAt.x} y={chipAt.y} maxR={90} /> : null}
    </PhoneSurface>
  );
}

/** Content box in layout coordinates: centred and scaled to fill the frame (timeline.tsx Reframe). */
export const BOX: Box = { x0: 52, x1: 884, y0: 4, y1: 1412 };
export const Frame = framed(FrameInner, BOX);
