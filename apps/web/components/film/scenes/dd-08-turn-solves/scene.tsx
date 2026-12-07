"use client";
// dd-08-turn-solves: PUNCH, full-bleed yellow, type only, nothing behind it. 07 ends cleared to white;
// the yellow arrives with a soft 9-frame ease (yellowIn), complete as "Epicenter" is said (take 7).
// Centred, two lines: "Epicenter" huge on its word, then "solves all of this." building on the VO
// (each word at word + 2 frames). Holds the 1.5 s of silence built into the length, then the type
// drifts out and the yellow dissolves to white for 09.
import { FilmScene } from "@/components/film/timeline";
import { EASE, prog } from "@/components/film/motion";
import { DepthDrift, H, PAPER, W, YELLOW } from "@/components/film/dd/shared";
import { vo } from "@/components/film/dd/vo";
import { mixHex } from "../dd-03-turn-heard/mix";
import { SYNC, land, wordStarts, yellowIn } from "../dd-03-turn-heard/words";

const V = vo("dd-08-turn-solves");
export const DURATION = V.duration;
const LINE2 = ["solves", "all", "of", "this."];
const AT = wordStarts(V, ["Epicenter", ...LINE2]);

export function Dd08TurnSolvesScene() { return <FilmScene duration={DURATION} width={W} height={H}>{(t) => <Frame t={t} />}</FilmScene>; }

export function Frame({ t }: { t: number }) {
  const out = prog(t, DURATION - 550, 450, EASE.inOut);
  const ground = out > 0 ? mixHex(YELLOW, PAPER, out) : yellowIn(t, AT[0]! + SYNC);
  return (
    <DepthDrift t={t} duration={DURATION} ground={ground} noIn>
      <div className="absolute inset-0 flex flex-col items-center justify-center text-center font-bold text-ink" style={{ letterSpacing: "-0.045em" }}>
        <p style={{ fontSize: 230, lineHeight: 1, ...land(t, AT[0]!, { dur: 550, y: 44, blur: 10, scale: 0.97 }) }}>Epicenter</p>
        <p style={{ fontSize: 120, lineHeight: 1.1, marginTop: 24 }}>
          {LINE2.map((w, i) => <span key={i} className="inline-block" style={{ ...land(t, AT[i + 1]!, { dur: 380, y: 36, blur: 8 }), marginRight: i < LINE2.length - 1 ? "0.24em" : 0 }}>{w}</span>)}
        </p>
      </div>
    </DepthDrift>
  );
}
