"use client";
// dd-08-turn-solves: PUNCH, full-bleed yellow, type only, nothing behind it. 07 ends cleared to white;
// this scene cuts straight to clean yellow (the storyboard's "snaps away to clean yellow"). Centred,
// two lines: "Epicenter" huge, then "solves all of this." building word by word on the VO.
// Holds ~1.5 s of silence, then the type drifts out and the yellow dissolves to white for 09.
import { FilmScene } from "@/components/film/timeline";
import { EASE, prog, rise } from "@/components/film/motion";
import { DepthDrift, H, PAPER, W, YELLOW } from "@/components/film/dd/shared";
import { vo } from "@/components/film/dd/vo";
import { mixHex } from "../dd-03-turn-heard/mix";
import { wordStarts } from "../dd-03-turn-heard/words";

const V = vo("dd-08-turn-solves");
export const DURATION = V.duration;
const LINE2 = ["solves", "all", "of", "this."];
const AT = wordStarts(V, ["Epicenter", ...LINE2]);

export function Dd08TurnSolvesScene() { return <FilmScene duration={DURATION} width={W} height={H}>{(t) => <Frame t={t} />}</FilmScene>; }

export function Frame({ t }: { t: number }) {
  const out = prog(t, DURATION - 550, 450, EASE.inOut);
  return (
    <DepthDrift t={t} duration={DURATION} ground={mixHex(YELLOW, PAPER, out)} noIn>
      <div className="absolute inset-0 flex flex-col items-center justify-center text-center font-bold text-ink" style={{ letterSpacing: "-0.045em" }}>
        <p style={{ fontSize: 230, lineHeight: 1, ...rise(t, AT[0]! - 150, { dur: 800, y: 50, blur: 10, scale: 0.97 }) }}>Epicenter</p>
        <p style={{ fontSize: 120, lineHeight: 1.1, marginTop: 24 }}>
          {LINE2.map((w, i) => <span key={i} className="inline-block" style={{ ...rise(t, AT[i + 1]! - 60, { dur: 450, y: 40, blur: 8 }), marginRight: i < LINE2.length - 1 ? "0.24em" : 0 }}>{w}</span>)}
        </p>
      </div>
    </DepthDrift>
  );
}
