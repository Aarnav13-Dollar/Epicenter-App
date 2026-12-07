"use client";
// 10-parent: parent view, exploded UI. Look: film-out/reference/parent-dashboard-desktop.png.
// The layers are FamilyDashboard's sections (components/family/family-dashboard.tsx): the child's
// header and facts, "Who Aniruddh is", the latest counsellor notes, and the real CompassScores
// (shown only because the counsellor released the Compass). They float apart in depth, then
// assemble into the one read-only page a parent sees.
import { Card, CardHeader, CardTitle } from "@epicenter/ui";
import { CompassScores } from "@/components/compass/compass-scores";
import { FilmScene, PhoneSurface, framed, type Box } from "@/components/film/timeline";
import { EASE, explodeLayer, explodeStage, lerp, prog } from "@/components/film/motion";
import { CHILD, FACTS, INTEREST_SCORES, NOTES, WHO } from "./data";

export const DURATION = 4600;
const T = { in: 0, drift: 600, assemble: 1500 };
const S = 1.25, W = 460;

export function ParentScene() { return <FilmScene duration={DURATION}>{(t) => <Frame t={t} />}</FilmScene>; }

function FrameInner({ t }: { t: number }) {
  const p = prog(t, T.assemble, 1500, EASE.inOut);
  // A slow drift while exploded, so the layers read as floating, not frozen.
  const drift = (1 - p) * Math.sin(t / 700) * 4;
  const layers = [
    <div key="head" className="flex flex-col gap-5">
      <div><p className="text-sm font-semibold text-ink-secondary">{CHILD.grade}</p><h1 className="mt-1 text-3xl font-bold tracking-tight text-ink">{CHILD.name}</h1></div>
      <Card><dl className="grid grid-cols-3 gap-4">{FACTS.map(([k, v]) => <div key={k}><dt className="text-xs font-semibold text-ink-secondary">{k}</dt><dd className="mt-0.5 text-base font-semibold text-ink">{v}</dd></div>)}</dl></Card>
    </div>,
    <Card key="who"><CardTitle>Who {CHILD.first} is</CardTitle><p className="mt-3 text-[15px] leading-[1.65] text-ink">{WHO}</p></Card>,
    <Card key="notes"><CardHeader><CardTitle>Latest notes from the counsellor</CardTitle></CardHeader>
      <ul className="flex flex-col gap-4">{NOTES.map(([d, n], i) => <li key={i}><p className="text-xs font-semibold text-ink-secondary">{d}</p><p className="mt-1 text-sm text-ink">{n}</p></li>)}</ul></Card>,
    <section key="scores" className="film-scores flex flex-col gap-3" aria-label="Assessment scores"><h2 className="text-lg font-bold text-ink">Assessment scores</h2>
      <CompassScores results={[{ assessment_key: "interests", scores: INTEREST_SCORES }]} /></section>,
  ];
  return (
    <PhoneSurface x={(1080 - W * S) / 2 - 40} y={lerp(120, 70, p)} scale={S} width={W}>
      {/* Phone width stacks these sections; the film keeps that one-column order. */}
      <style>{".film-scores>div{grid-template-columns:1fr!important}"}</style>
      <div style={{ perspective: 1800, perspectiveOrigin: "50% 30%", transform: `translate3d(${lerp(-40, 0, p)}px, ${lerp(80, 0, p)}px, 0)` }}>
        <div className="flex flex-col px-2" style={{ ...explodeStage(p), gap: lerp(28, 20, p), transformOrigin: "50% 40%" }}>
          {layers.map((L, i) => {
            const enter = prog(t, T.in + i * 110, 650, EASE.out);
            const e = explodeLayer(p, i, layers.length, 170);
            return (
              <div key={i} style={{ ...e, opacity: enter, transform: `${e.transform} translate3d(0, ${lerp(40, 0, enter) + drift * (i - 1.5)}px, 0)`, boxShadow: undefined, borderRadius: 16 }}>
                <div style={{ boxShadow: e.boxShadow, borderRadius: 16 }}>{L}</div>
              </div>
            );
          })}
        </div>
      </div>
    </PhoneSurface>
  );
}

/** Content box in layout coordinates: centred and scaled to fill the frame (timeline.tsx Reframe). */
export const BOX: Box = { x0: 222, x1: 777, y0: 75, y1: 1458 };
export const Frame = framed(FrameInner, BOX);
