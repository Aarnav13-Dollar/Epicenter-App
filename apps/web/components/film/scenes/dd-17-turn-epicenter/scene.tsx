"use client";
// dd-17-turn-epicenter: PUNCH, the last yellow card. 16 ends cleared to white; the yellow arrives with
// a soft 9-frame ease (yellowIn), complete as "This" lands (take 16: "This is Epicenter"). "This is"
// small on "This", "Epicenter." huge on "Epicenter" (word + 2 frames), bottom-left inside the 5% safe
// area, then the 2 s hold built into the length. No depth-drift out: 18 opens on exactly this scene's
// last frame and crossfades from it.
import { FilmScene } from "@/components/film/timeline";
import { DepthDrift, H, W, YELLOW } from "@/components/film/dd/shared";
import { vo } from "@/components/film/dd/vo";
import { SYNC, land, yellowIn } from "../dd-03-turn-heard/words";

const V = vo("dd-17-turn-epicenter");
export const DURATION = V.duration;
const T = { small: V.word("this"), big: V.word("epicenter") };

export function Dd17TurnEpicenterScene() { return <FilmScene duration={DURATION} width={W} height={H}>{(t) => <Frame t={t} />}</FilmScene>; }

export function Frame({ t }: { t: number }) {
  const ground = t >= DURATION ? YELLOW : yellowIn(t, T.small + SYNC);
  return (
    <DepthDrift t={t} duration={DURATION} ground={ground} noIn noOut>
      <div className="absolute font-bold text-ink" style={{ left: 150, bottom: 110 }}>
        <p className="font-medium" style={{ fontSize: 72, letterSpacing: "-0.02em", lineHeight: 1, marginLeft: 10, ...land(t, T.small, { dur: 420, y: 28, blur: 6 }) }}>This is</p>
        <p style={{ fontSize: 330, letterSpacing: "-0.055em", lineHeight: 0.92, ...land(t, T.big, { dur: 650, y: 70, blur: 12 }) }}>Epicenter.</p>
      </div>
    </DepthDrift>
  );
}
