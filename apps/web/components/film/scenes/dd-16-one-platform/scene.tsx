"use client";
// dd-16-one-platform: STATEMENT, stacked. "One platform for" sets first (on "One"); then
// "every student." / "every counsellor." / "every parent." stack in, each on its noun; the
// highlighter sweeps "parent" only. Left-aligned block, vertically centred.
import { FilmScene } from "@/components/film/timeline";
import { Highlight } from "@/components/film/fx";
import { rise } from "@/components/film/motion";
import { DepthDrift, H, W } from "@/components/film/dd/shared";
import { vo } from "@/components/film/dd/vo";

const V = vo("dd-16-one-platform");
export const DURATION = V.duration;
const T = { lead: V.word("one") - 100, student: V.word("student") - 200, counsellor: V.word("counsellor") - 200, parent: V.word("parent") - 200, sweep: V.word("parent") + 120 };

export function Dd16OnePlatformScene() { return <FilmScene duration={DURATION} width={W} height={H}>{(t) => <Frame t={t} />}</FilmScene>; }

const LINE = { fontSize: 136, lineHeight: 1.04, letterSpacing: "-0.04em" } as const;
const stack = (t: number, at: number) => rise(t, at, { dur: 650, y: 70, blur: 10 });
export function Frame({ t }: { t: number }) {
  return (
    <DepthDrift t={t} duration={DURATION}>
      <div className="absolute font-bold text-ink" style={{ left: 200, top: 200 }}>
        <p className="font-medium" style={{ fontSize: 60, letterSpacing: "-0.02em", marginBottom: 28, ...rise(t, T.lead, { dur: 600, y: 24, blur: 6 }) }}>One platform for</p>
        <p style={{ ...LINE, ...stack(t, T.student) }}>every student.</p>
        <p style={{ ...LINE, ...stack(t, T.counsellor) }}>every counsellor.</p>
        <p style={{ ...LINE, ...stack(t, T.parent) }}>every <Highlight t={t} start={T.sweep} dur={560} inset="0.5em -0.1em 0.06em -0.1em" radius={4}>parent</Highlight>.</p>
      </div>
    </DepthDrift>
  );
}
