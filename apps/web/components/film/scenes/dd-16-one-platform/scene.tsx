"use client";
// dd-16-one-platform: STATEMENT, stacked. Take 15: "one platform for every student every counselor
// and every parent". "One platform for" lands on "one"; "every student." / "every counsellor." /
// "every parent." stack in on "student", "counselor" and "parent" (word + 2 frames; on-screen spelling
// stays "counsellor"); the highlighter sweeps "parent" only, right after it lands. Left-aligned block.
// The scene is take + 0.8 s, so the drift out is a little shorter (380 ms) to keep a still beat.
import { FilmScene } from "@/components/film/timeline";
import { Highlight } from "@/components/film/fx";
import { DepthDrift, H, W } from "@/components/film/dd/shared";
import { vo } from "@/components/film/dd/vo";
import { SYNC, land } from "../dd-03-turn-heard/words";

const V = vo("dd-16-one-platform");
export const DURATION = V.duration;
const T = { lead: V.word("one"), student: V.word("student"), counsellor: V.word("counselor"), parent: V.word("parent"), sweep: V.word("parent") + SYNC + 90 };

export function Dd16OnePlatformScene() { return <FilmScene duration={DURATION} width={W} height={H}>{(t) => <Frame t={t} />}</FilmScene>; }

const LINE = { fontSize: 136, lineHeight: 1.04, letterSpacing: "-0.04em" } as const;
const stack = (t: number, at: number) => land(t, at, { dur: 420, y: 60, blur: 10 });
export function Frame({ t }: { t: number }) {
  return (
    <DepthDrift t={t} duration={DURATION} outDur={380}>
      <div className="absolute font-bold text-ink" style={{ left: 200, top: 200 }}>
        <p className="font-medium" style={{ fontSize: 60, letterSpacing: "-0.02em", marginBottom: 28, ...land(t, T.lead, { dur: 450, y: 24, blur: 6 }) }}>One platform for</p>
        <p style={{ ...LINE, ...stack(t, T.student) }}>every student.</p>
        <p style={{ ...LINE, ...stack(t, T.counsellor) }}>every counsellor.</p>
        <p style={{ ...LINE, ...stack(t, T.parent) }}>every <Highlight t={t} start={T.sweep} dur={400} inset="0.5em -0.1em 0.06em -0.1em" radius={4}>parent</Highlight>.</p>
      </div>
    </DepthDrift>
  );
}
