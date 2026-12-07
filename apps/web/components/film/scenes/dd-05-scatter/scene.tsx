"use client";
// dd-05-scatter: EVIDENCE, scatter. "PAIN 02" eyebrow. Take 4 says "Their work is spread across many
// workspaces and most meetings are never recorded at all": it names no tools, so the five text-only
// ToolTags (dd/shared) are the picture of "many workspaces" (they also feed scene 09). The four solid
// tags drop on "spread", "across", "many" and "workspaces"; the dashed "Unrecorded meeting" on
// "never"; "No single record." lands on "recorded". Each tag enters at word + 2 frames, falls ~150 px
// with a little extra tilt and lands with EASE.out (no overshoot), then a slight jitter that dies out
// before the end, so every tag rests EXACTLY at TAGS[].end / rot for scene 09.
import { FilmScene } from "@/components/film/timeline";
import { EASE, lerp, prog, rand, rise } from "@/components/film/motion";
import { DepthDrift, H, TAGS, ToolTag, W } from "@/components/film/dd/shared";
import { vo } from "@/components/film/dd/vo";
import { SYNC, land } from "../dd-03-turn-heard/words";

const V = vo("dd-05-scatter");
export const DURATION = V.duration;
const ON: Record<(typeof TAGS)[number]["id"], number> = {
  forms: V.word("spread"), outlook: V.word("across"), drive: V.word("many"), email: V.word("workspaces"), unrecorded: V.word("never"),
};
const T = { eyebrow: 150, headline: V.word("recorded"), calm: DURATION - 1050 };

export function Dd05ScatterScene() { return <FilmScene duration={DURATION} width={W} height={H}>{(t) => <Frame t={t} />}</FilmScene>; }

export function Frame({ t }: { t: number }) {
  return (
    <DepthDrift t={t} duration={DURATION}>
      <p className="absolute font-bold uppercase text-ink" style={{ left: 160, top: 120, fontSize: 24, letterSpacing: "0.16em", ...rise(t, T.eyebrow, { y: 12, blur: 0, dur: 500 }) }}>Pain 02</p>
      {TAGS.map((g, i) => {
        const at = ON[g.id] + SYNC;
        const p = prog(t, at, 520, EASE.out);
        const life = Math.max(0, 1 - Math.max(0, t - at - 450) / Math.max(1, T.calm - at - 450));
        const amp = p >= 1 ? life * life : 0;
        const jx = Math.sin(t / 61 + rand(i) * 9) * 2.5 * amp, jy = Math.cos(t / 53 + rand(i + 7) * 9) * 2 * amp, jr = Math.sin(t / 71 + rand(i + 3) * 9) * 0.8 * amp;
        const x = g.end[0] + jx, y = lerp(g.end[1] - 150, g.end[1], p) + jy, r = lerp(g.rot + (i % 2 ? 9 : -9), g.rot, p) + jr;
        return <ToolTag key={g.id} label={g.label} dashed={g.dashed} style={{ opacity: Math.min(1, p * 1.8), transform: `translate3d(${x}px, ${y}px, 0) translate(-50%, -50%) rotate(${r.toFixed(3)}deg)`, filter: p < 1 ? `blur(${lerp(6, 0, p).toFixed(2)}px)` : undefined }} />;
      })}
      <p className="absolute inset-x-0 text-center font-bold text-ink" style={{ top: 440, fontSize: 112, letterSpacing: "-0.035em", lineHeight: 1, ...land(t, T.headline, { dur: 550, y: 36, blur: 10, scale: 1.04 }) }}>No single record.</p>
    </DepthDrift>
  );
}
