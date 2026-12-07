"use client";
// dd-03-turn-heard: PUNCH, full-bleed yellow (one of the three: 03, 08, 17). The scene opens on white
// as "I've" lands, then the yellow ARRIVES ON "spoken" with a soft 9-frame ease (yellowIn), not a hard
// flash. The line builds word by word on the VO (take 2: "I've spoken to Counsellors at Indus and
// beyond and this is what I've heard"), a black rule draws under it after "beyond", then "This is
// what I've heard." builds on its words and is complete on "heard" (spoken "I've heard", so the card
// says so). At the end the type drifts out and the yellow dissolves to white (450 ms) for 04.
import { FilmScene } from "@/components/film/timeline";
import { EASE, prog } from "@/components/film/motion";
import { DepthDrift, H, PAPER, W, YELLOW } from "@/components/film/dd/shared";
import { vo } from "@/components/film/dd/vo";
import { mixHex } from "./mix";
import { SYNC, land, wordStarts, yellowIn } from "./words";

const V = vo("dd-03-turn-heard");
export const DURATION = V.duration;
const LINE = ["I've", "spoken", "to", "counsellors", "at", "Indus", "and", "beyond."];
const SUB = ["This", "is", "what", "I've", "heard."];
const AT = wordStarts(V, [...LINE, ...SUB]);
const T = { yellow: V.word("spoken") + SYNC, rule: V.wordEnd("beyond") + 40 };

export function Dd03TurnHeardScene() { return <FilmScene duration={DURATION} width={W} height={H}>{(t) => <Frame t={t} />}</FilmScene>; }

const wordIn = (t: number, at: number) => land(t, at, { dur: 360, y: 34, blur: 8 });
export function Frame({ t }: { t: number }) {
  const out = prog(t, DURATION - 550, 450, EASE.inOut);
  const ground = out > 0 ? mixHex(YELLOW, PAPER, out) : yellowIn(t, T.yellow);
  const ruleP = prog(t, T.rule, 700, EASE.draw);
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
