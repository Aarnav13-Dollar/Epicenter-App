"use client";
// dd-03-turn-heard: PUNCH, full-bleed yellow (one of the three: 03, 08, 17). Judgement call (logged):
// the scene opens on white as "I've" rises, then HARD CUTS to yellow on "spoken" (one frame, the
// storyboard's cut), so the cut lands on the word inside the scene, not on the scene boundary.
// The line builds word by word on the VO, a black rule draws under it after "beyond", then
// "This is what I heard." builds word by word and is complete on "heard". Left-aligned, large.
// At the end the type drifts out and the yellow dissolves to white (450 ms) for the white 04.
import { FilmScene } from "@/components/film/timeline";
import { EASE, prog, rise } from "@/components/film/motion";
import { DepthDrift, H, PAPER, W, YELLOW } from "@/components/film/dd/shared";
import { vo } from "@/components/film/dd/vo";
import { mixHex } from "./mix";
import { wordStarts } from "./words";

const V = vo("dd-03-turn-heard");
export const DURATION = V.duration;
const LINE = ["I've", "spoken", "to", "counsellors", "at", "Indus", "and", "beyond."];
const SUB = ["This", "is", "what", "I", "heard."];
const AT = wordStarts(V, [...LINE, ...SUB]);
const T = { cut: V.word("spoken"), rule: V.wordEnd("beyond") + 80 };

export function Dd03TurnHeardScene() { return <FilmScene duration={DURATION} width={W} height={H}>{(t) => <Frame t={t} />}</FilmScene>; }

const wordIn = (t: number, at: number) => rise(t, at - 60, { dur: 450, y: 40, blur: 8 });
export function Frame({ t }: { t: number }) {
  const out = prog(t, DURATION - 550, 450, EASE.inOut);
  const ground = t < T.cut ? PAPER : mixHex(YELLOW, PAPER, out);
  const ruleP = prog(t, T.rule, 800, EASE.draw);
  return (
    <DepthDrift t={t} duration={DURATION} ground={ground}>
      <div className="absolute font-bold text-ink" style={{ left: 160, right: 160, top: 330, fontSize: 104, lineHeight: 1.1, letterSpacing: "-0.03em" }}>
        <p>{LINE.map((w, i) => <span key={i} className="inline-block" style={{ ...wordIn(t, AT[i]!), marginRight: "0.24em" }}>{w}</span>)}</p>
      </div>
      <div className="absolute bg-ink" style={{ left: 160, width: 1080, top: 590, height: 5, transformOrigin: "0 50%", transform: `scaleX(${ruleP})` }} />
      <p className="absolute font-medium text-ink" style={{ left: 160, top: 650, fontSize: 64, letterSpacing: "-0.015em" }}>
        {SUB.map((w, i) => <span key={i} className="inline-block" style={{ ...wordIn(t, AT[LINE.length + i]!), marginRight: "0.24em" }}>{w}</span>)}
      </p>
    </DepthDrift>
  );
}
