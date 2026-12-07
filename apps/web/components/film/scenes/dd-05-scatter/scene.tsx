"use client";
// dd-05-scatter: EVIDENCE, scatter. "PAIN 02" eyebrow. Five text-only tool tags (ToolTag, dd/shared)
// drop in, each on its spoken word (Google Forms on "Google", Email on "email", Drive, Outlook, and
// the dashed "Unrecorded meeting" on "recorded"). Each falls ~150 px with a little extra tilt, lands
// with EASE.out (no overshoot), then a slight jitter (≤ 2.5 px / 0.8°) that dies out a second before
// the end, so the tags come to rest EXACTLY at TAGS[].end / rot: scene 09 picks them up from there.
// "No single record." lands last, in the middle of the mess.
import { FilmScene } from "@/components/film/timeline";
import { EASE, lerp, prog, rand, rise } from "@/components/film/motion";
import { DepthDrift, H, TAGS, ToolTag, W } from "@/components/film/dd/shared";
import { vo } from "@/components/film/dd/vo";

const V = vo("dd-05-scatter");
export const DURATION = V.duration;
const ON: Record<(typeof TAGS)[number]["id"], number> = {
  forms: V.word("google"), email: V.word("email"), drive: V.word("drive"), outlook: V.word("outlook"), unrecorded: V.word("recorded"),
};
const T = { eyebrow: 150, headline: Math.min(V.wordEnd("all") + 100, DURATION - 1700), calm: DURATION - 1100 };

export function Dd05ScatterScene() { return <FilmScene duration={DURATION} width={W} height={H}>{(t) => <Frame t={t} />}</FilmScene>; }

export function Frame({ t }: { t: number }) {
  return (
    <DepthDrift t={t} duration={DURATION}>
      <p className="absolute font-bold uppercase text-ink" style={{ left: 160, top: 120, fontSize: 24, letterSpacing: "0.16em", ...rise(t, T.eyebrow, { y: 12, blur: 0, dur: 500 }) }}>Pain 02</p>
      {TAGS.map((g, i) => {
        const at = ON[g.id] - 80;
        const p = prog(t, at, 650, EASE.out);
        // Jitter: deterministic, decays to exactly 0 by T.calm.
        const life = Math.max(0, 1 - Math.max(0, t - at - 500) / Math.max(1, T.calm - at - 500));
        const amp = p >= 1 ? life * life : 0;
        const jx = Math.sin(t / 61 + rand(i) * 9) * 2.5 * amp, jy = Math.cos(t / 53 + rand(i + 7) * 9) * 2 * amp, jr = Math.sin(t / 71 + rand(i + 3) * 9) * 0.8 * amp;
        const x = g.end[0] + jx, y = lerp(g.end[1] - 150, g.end[1], p) + jy, r = lerp(g.rot + (i % 2 ? 9 : -9), g.rot, p) + jr;
        return <ToolTag key={g.id} label={g.label} dashed={g.dashed} style={{ opacity: Math.min(1, p * 1.8), transform: `translate3d(${x}px, ${y}px, 0) translate(-50%, -50%) rotate(${r.toFixed(3)}deg)`, filter: p < 1 ? `blur(${lerp(6, 0, p).toFixed(2)}px)` : undefined }} />;
      })}
      <p className="absolute inset-x-0 text-center font-bold text-ink" style={{ top: 440, fontSize: 112, letterSpacing: "-0.035em", lineHeight: 1, ...rise(t, T.headline, { dur: 800, y: 40, blur: 10, scale: 1.04 }) }}>No single record.</p>
    </DepthDrift>
  );
}
