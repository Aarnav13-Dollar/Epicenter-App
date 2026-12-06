"use client";
// t-ripple / t-ripple-yellow: the Epicenter rings wipe. A brand moment, so the real mark is used
// (EpicenterMark from brand/mark.tsx, never redrawn or recoloured): the mark grows from its centre
// hole and eases outward, then a disc opens from the epicentre and covers the frame. No burst waves:
// the PO found repeated logo bursts tacky (6 Dec). The disc is paper (#FDFDFD) or Epicenter Yellow; it is drawn above the mark, so
// the primary mark is never shown on a yellow ground (brand/logo/README.md), it is covered.
// Last ~120ms is full coverage: the editor cuts there. In ?alpha=1 only the mark, waves and disc
// are opaque, so it wipes over the outgoing clip.
import { EpicenterMark } from "@/components/film/brand/mark";
import { FilmScene } from "@/components/film/timeline";
import { EASE, lerp, prog } from "@/components/film/motion";

export const DURATION = 1000;
// Beats (ms). Full coverage from T.covered to DURATION.
const T = { grow: 0, waves: 160, disc: 340, covered: 880 } as const;
const C = { x: 540, y: 760 }; // the epicentre: upper-middle, inside the Reels safe area
const MARK = 360; // px; full mark (≥64px), hole radius 54px
// Farthest canvas corner from the centre is (0,1920): √(540² + 1160²) ≈ 1280. Overshoot slightly.
const COVER_R = 1300;

export function RippleScene({ tone = "paper" }: { tone?: "paper" | "yellow" }) {
  return <FilmScene duration={DURATION}>{(t) => <Frame t={t} tone={tone} />}</FilmScene>;
}

function Frame({ t, tone }: { t: number; tone: "paper" | "yellow" }) {
  // The mark: rays grow out of the hole, swept clockwise from 12 o'clock (angle stagger 120ms).
  const grow = ({ angle, layer }: { angle: number; layer: number }) => prog(t, T.grow + angle * 120 + layer * 40, 320, EASE.out);
  // It eases outward with its own waves and fades as the disc swallows it.
  const markScale = lerp(1, 1.18, prog(t, T.waves, 720, EASE.out));
  const markOpacity = 1 - prog(t, T.disc + 120, 360, EASE.in);
  // The disc: opens from the hole (starts at the hole's radius) to past the far corner.
  const pd = prog(t, T.disc, T.covered - T.disc, EASE.inOut);
  const r = pd <= 0 ? 0 : lerp(MARK * 0.15, COVER_R, pd);
  const fill = tone === "yellow" ? "#EDC001" : "#FDFDFD";
  // A soft edge so a paper disc still reads over a white outgoing scene; gone once it covers.
  const edge = (1 - pd) * (tone === "yellow" ? 0.05 : 0.08);
  const size = MARK * markScale;
  return (
    <>
      {markOpacity > 0 ? (
        <EpicenterMark size={size} grow={grow} opacity={markOpacity} style={{ position: "absolute", left: C.x - size / 2, top: C.y - size / 2 }} />
      ) : null}
      {r > 0 ? (
        <div aria-hidden className="absolute rounded-full" style={{ left: C.x - r, top: C.y - r, width: r * 2, height: r * 2, background: fill, boxShadow: edge > 0.001 ? `0 0 0 1px rgba(0,0,0,${(edge * 0.5).toFixed(3)}), 0 24px 90px rgba(0,0,0,${edge.toFixed(3)})` : undefined }} />
      ) : null}
    </>
  );
}
