"use client";
// end-card: the brand sign-off. Rings collapse into the epicentre while the real mark's rays converge
// into place (EpicenterMark from brand/mark.tsx, the logo's own geometry), the mark glides into its
// slot in the horizontal lockup, the wordmark arrives, the highlighter sweeps under "Epicenter"
// (Lockup's own highlight), then the line "Built at Indus. For every Indus student." and a 2s hold.
// Lockup: the horizontal lockup fits the safe area at h=280 (722px wide, x 179–901 < 918), so it is
// used as-is (its proportions and type). Its own mark is hidden (grow 0) and the mark is drawn as a
// separate EpicenterMark sized exactly to the lockup's 500-unit mark box, so the converge (from a
// 1100px mark) renders crisp instead of a scaled raster; at rest the two are pixel-identical.
import { EpicenterMark, Lockup } from "@/components/film/brand/mark";
import { FilmScene } from "@/components/film/timeline";
import { DUR, EASE, lerp, prog, rise } from "@/components/film/motion";
import { TAGLINE } from "./data";

export const DURATION = 4950;
// Beats (ms). Everything is still from T.still (2950): the last 2s are the hold.
const T = { rings: 0, converge: 120, slide: 900, word: 1500, edu: 1650, highlight: 2000, line: 2350, still: 2950 } as const;
const LOCK_H = 280; // lockup mark-box height; the lockup is 1290/500 × h wide
const LOCK_W = (1290 / 500) * LOCK_H;
const LOCK = { x: 540 - LOCK_W / 2, y: 690 }; // centred; right edge 901 (< 918 safe), top 690
const C = { x: 540, y: LOCK.y + LOCK_H / 2 }; // the epicentre the rings collapse into (frame centre-x)
const SLOT = { x: LOCK.x + LOCK_H / 2, y: LOCK.y + LOCK_H / 2 }; // the mark's centre in the lockup
const BIG = 400; // the mark's size at centre, before it settles into the lockup

export function EndCardScene() {
  return <FilmScene duration={DURATION}>{(t) => <Frame t={t} />}</FilmScene>;
}

export function Frame({ t }: { t: number }) {
  // 1. Converge: the mark arrives from 1100px to BIG, rays growing 0.2→1 and turning 14°→0 into place.
  const pc = prog(t, T.converge, 900, EASE.out);
  // 2. Slide: the mark moves from the centre into its lockup slot and settles to the lockup size.
  const ps = prog(t, T.slide, DUR.move, EASE.inOut);
  const size = lerp(lerp(1100, BIG, pc), LOCK_H, ps);
  const x = lerp(C.x, SLOT.x, ps), y = lerp(C.y, SLOT.y, ps);
  const grow = lerp(0.2, 1, pc);
  return (
    <>
      <CollapsingRings t={t} />
      <div className="absolute" style={{ left: LOCK.x, top: LOCK.y }}>
        <Lockup h={LOCK_H} markProps={{ grow: 0 }} word={prog(t, T.word, DUR.enter)} edu={prog(t, T.edu, DUR.enter)} highlight={prog(t, T.highlight, 520, EASE.inOut)} />
      </div>
      <EpicenterMark size={size} grow={grow} spin={lerp(14, 0, pc)} opacity={Math.min(1, pc * 2.2)} style={{ position: "absolute", left: x - size / 2, top: y - size / 2 }} />
      <p className="absolute inset-x-0 text-center font-medium text-ink" style={{ top: LOCK.y + LOCK_H + 120, fontSize: 44, lineHeight: 1.3, letterSpacing: "-0.01em", ...rise(t, T.line) }}>
        {TAGLINE[0]}<br />{TAGLINE[1]}
      </p>
    </>
  );
}

/** Three thin yellow rings (the tap-ring style, 1.5px scaled up to 3px for full frame) closing in on the epicentre. */
function CollapsingRings({ t }: { t: number }) {
  return (
    <div aria-hidden className="pointer-events-none absolute left-0 top-0">
      {[0, 1, 2].map((i) => {
        const p = prog(t, T.rings + i * 120, 820, EASE.inOut);
        if (p <= 0 || p >= 1) return null;
        const r = lerp(760 - i * 90, 150, p); // ends just outside the mark's rays
        const o = Math.min(1, p * 3) * (1 - prog(t, T.rings + i * 120 + 560, 260, EASE.in)) * 0.9;
        return <span key={i} className="absolute rounded-full" style={{ left: C.x - r, top: C.y - r, width: r * 2, height: r * 2, border: "3px solid #EDC001", opacity: o }} />;
      })}
    </div>
  );
}
