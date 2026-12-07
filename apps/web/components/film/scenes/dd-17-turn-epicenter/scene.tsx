"use client";
// dd-17-turn-epicenter: PUNCH, the last yellow card. A hard cut from 16's white to full-bleed yellow.
// "This is" small, "Epicenter." huge, bottom-left (inside the 5% safe area), then a 2 s hold.
// No depth-drift out: 18 opens on exactly this scene's last frame and crossfades from it.
import { FilmScene } from "@/components/film/timeline";
import { rise } from "@/components/film/motion";
import { DepthDrift, H, W, YELLOW } from "@/components/film/dd/shared";
import { vo } from "@/components/film/dd/vo";

const V = vo("dd-17-turn-epicenter");
export const DURATION = V.duration;
const T = { small: V.word("this") - 100, big: V.word("epicenter") - 200 };

export function Dd17TurnEpicenterScene() { return <FilmScene duration={DURATION} width={W} height={H}>{(t) => <Frame t={t} />}</FilmScene>; }

export function Frame({ t }: { t: number }) {
  return (
    <DepthDrift t={t} duration={DURATION} ground={YELLOW} noIn noOut>
      <div className="absolute font-bold text-ink" style={{ left: 150, bottom: 110 }}>
        <p className="font-medium" style={{ fontSize: 72, letterSpacing: "-0.02em", lineHeight: 1, marginLeft: 10, ...rise(t, T.small, { dur: 600, y: 30, blur: 6 }) }}>This is</p>
        <p style={{ fontSize: 330, letterSpacing: "-0.055em", lineHeight: 0.92, ...rise(t, T.big, { dur: 900, y: 80, blur: 12 }) }}>Epicenter.</p>
      </div>
    </DepthDrift>
  );
}
