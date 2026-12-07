"use client";
// dd-02-ucl: STATEMENT, editorial. Corner captions type on ("LONDON · UCL" top-left, "CLASS OF 2026"
// top-right, a hairline rule between them), then the two display lines land on the voice (take 1:
// "Today I am at UCL as a proud Indus alumnus"): "Today I am at UCL." on "Today", "A proud Indus
// alumnus." on "a", and the highlighter sweeps "Indus alumnus." from "Indus" through "alumnus".
// Card text follows the spoken words ("I am", not the storyboard's "I'm"). Timing: vo("dd-02-ucl").
import { FilmScene } from "@/components/film/timeline";
import { Highlight } from "@/components/film/fx";
import { EASE, prog, typed } from "@/components/film/motion";
import { DepthDrift, H, W } from "@/components/film/dd/shared";
import { vo } from "@/components/film/dd/vo";
import { SYNC, land } from "../dd-03-turn-heard/words";

const V = vo("dd-02-ucl");
export const DURATION = V.duration;
const T = {
  caps: 120, rule: 380, line1: V.word("today"), line2: V.word("a"),
  sweep: V.word("indus") + SYNC, sweepDur: Math.max(420, V.word("alumnus") + SYNC + 260 - (V.word("indus") + SYNC)),
};

export function Dd02UclScene() { return <FilmScene duration={DURATION} width={W} height={H}>{(t) => <Frame t={t} />}</FilmScene>; }

const CAP = "absolute font-bold uppercase text-ink";
export function Frame({ t }: { t: number }) {
  const ruleP = prog(t, T.rule, 800, EASE.draw);
  return (
    <DepthDrift t={t} duration={DURATION}>
      <p className={CAP} style={{ left: 160, top: 120, fontSize: 24, letterSpacing: "0.16em" }}>{typed("London · UCL", t, T.caps, 40)}</p>
      <p className={CAP} style={{ right: 160, top: 120, fontSize: 24, letterSpacing: "0.16em" }}>{typed("Class of 2026", t, T.caps + 200, 40)}</p>
      <div className="absolute bg-ink" style={{ left: 160, right: 160, top: 172, height: 1.5, transformOrigin: "0 50%", transform: `scaleX(${ruleP})`, opacity: 0.85 }} />
      <div className="absolute font-bold text-ink" style={{ left: 160, top: 380, fontSize: 132, lineHeight: 1.08, letterSpacing: "-0.035em" }}>
        <p style={land(t, T.line1, { dur: 500, y: 60, blur: 8 })}>Today I am at UCL.</p>
        <p style={land(t, T.line2, { dur: 450, y: 50, blur: 8 })}>A proud <Highlight t={t} start={T.sweep} dur={T.sweepDur} inset="0.52em -0.12em 0.04em -0.12em" radius={4}>Indus alumnus.</Highlight></p>
      </div>
    </DepthDrift>
  );
}
