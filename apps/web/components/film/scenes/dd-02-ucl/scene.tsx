"use client";
// dd-02-ucl: STATEMENT, editorial. Corner captions type on ("LONDON · UCL" top-left, "CLASS OF 2026"
// top-right, a hairline rule between them), the display line slides up, the second line lands on
// "proud", and the highlighter wipes "Indus alumnus" on "alumnus". White, left-aligned. Text is the
// storyboard card's own copy (no VO captions). Timing: vo("dd-02-ucl").
import { FilmScene } from "@/components/film/timeline";
import { Highlight } from "@/components/film/fx";
import { EASE, prog, rise, typed } from "@/components/film/motion";
import { DepthDrift, H, W } from "@/components/film/dd/shared";
import { vo } from "@/components/film/dd/vo";

const V = vo("dd-02-ucl");
export const DURATION = V.duration;
const T = { caps: 150, rule: 450, line1: V.word("today") - 150, line2: V.word("proud") - 450, sweep: V.word("alumnus") + 60 };

export function Dd02UclScene() { return <FilmScene duration={DURATION} width={W} height={H}>{(t) => <Frame t={t} />}</FilmScene>; }

const CAP = "absolute font-bold uppercase text-ink";
export function Frame({ t }: { t: number }) {
  const ruleP = prog(t, T.rule, 900, EASE.draw);
  return (
    <DepthDrift t={t} duration={DURATION}>
      <p className={CAP} style={{ left: 160, top: 120, fontSize: 24, letterSpacing: "0.16em" }}>{typed("London · UCL", t, T.caps, 45)}</p>
      <p className={CAP} style={{ right: 160, top: 120, fontSize: 24, letterSpacing: "0.16em" }}>{typed("Class of 2026", t, T.caps + 250, 45)}</p>
      <div className="absolute bg-ink" style={{ left: 160, right: 160, top: 172, height: 1.5, transformOrigin: "0 50%", transform: `scaleX(${ruleP})`, opacity: 0.85 }} />
      <div className="absolute font-bold text-ink" style={{ left: 160, top: 380, fontSize: 132, lineHeight: 1.08, letterSpacing: "-0.035em" }}>
        <p style={rise(t, T.line1, { dur: 900, y: 70, blur: 8 })}>Today I&apos;m at UCL.</p>
        <p style={rise(t, T.line2, { dur: 800, y: 60, blur: 8 })}>A proud <Highlight t={t} start={T.sweep} dur={600} inset="0.52em -0.12em 0.04em -0.12em" radius={4}>Indus alumnus.</Highlight></p>
      </div>
    </DepthDrift>
  );
}
