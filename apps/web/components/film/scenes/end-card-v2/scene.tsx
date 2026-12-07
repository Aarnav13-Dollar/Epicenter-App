"use client";
// end-card-v2: the brand sign-off, rebuilt. The mark is brand/logo/epicenter-mark.svg itself (served
// unchanged by /film/asset/epicenter-mark.svg, drawn as a vector <image>), never redrawn: its rays
// "draw" outward through a mask of thin angular sectors whose radius grows in a staggered clockwise
// wave. Then the burst settles (no overshoot) with a very slow rotation that comes to rest before the
// hold, "Epicenter" fades and rises, "EDUCATION" tracks in, one highlighter sweep, the tagline, and
// a 2 s still hold. Everything is centred on x = 540; nothing animates during the hold.
import { FilmScene } from "@/components/film/timeline";
import { EASE, lerp, prog, rise } from "@/components/film/motion";
import { Highlight } from "@/components/film/fx";

export const DURATION = 5600;
// Beats (ms). T.still → end is the 2 s hold.
export const T = { rays: 200, wave: 650, ray: 750, settle: 1600, word: 1550, edu: 1850, highlight: 2450, line1: 2850, line2: 3000, still: 3600 } as const;
const MARK = 360; // px, the full 1000-unit SVG box
const TOP = 520; // top of the stacked block; centred: block height ≈ 880
const CY = TOP + MARK / 2; // the mark's centre
const SECTORS = 180; // 2° sectors: finer than the ray spacing, so the wave reads as rays extending

export const TAGLINE = ["Built by an Indus Student.", "For every Indus student."] as const;

export function EndCardV2Scene() { return <FilmScene duration={DURATION}>{(t) => <Frame t={t} />}</FilmScene>; }

/** Radius (SVG units, 0–500) the rays are revealed to, for the sector starting at angle a (0..1 clockwise from 12). */
function reach(t: number, a: number) {
  const p = prog(t, T.rays + a * T.wave, T.ray, EASE.draw);
  return lerp(150, 520, p); // 150 = the centre hole's edge, where every ray's base sits
}

export function Frame({ t }: { t: number }) {
  let d = "";
  for (let i = 0; i < SECTORS; i++) {
    const a0 = i / SECTORS, a1 = (i + 1) / SECTORS, r = reach(t, a0);
    if (r <= 150.5) continue;
    const p = (a: number, rr: number) => `${(500 + rr * Math.sin(a * 2 * Math.PI)).toFixed(2)} ${(500 - rr * Math.cos(a * 2 * Math.PI)).toFixed(2)}`;
    d += `M500 500L${p(a0 - 0.001, r)}L${p(a1 + 0.001, r)}Z`;
  }
  const done = t >= T.rays + T.wave + T.ray;
  // Very slow rotation: 6° in total, easing to rest exactly as the hold begins.
  const spin = 6 * prog(t, T.rays, T.still - T.rays, EASE.out);
  // The burst settles: a 4% breath in scale, overshoot-free.
  const scale = lerp(0.96, 1, prog(t, T.rays + 300, T.settle - T.rays, EASE.out));
  const word = prog(t, T.word, 800);
  const edu = prog(t, T.edu, 1000, EASE.out);
  return (
    <>
      <svg aria-hidden width={MARK} height={MARK} viewBox="0 0 1000 1000" className="absolute" style={{ left: 540 - MARK / 2, top: TOP, transform: `rotate(${spin.toFixed(3)}deg) scale(${scale.toFixed(4)})`, transformOrigin: "50% 50%", overflow: "visible" }}>
        <defs><mask id="ec2-rays" maskUnits="userSpaceOnUse" x="0" y="0" width="1000" height="1000"><path d={done ? "M0 0H1000V1000H0Z" : d} fill="#fff" /></mask></defs>
        <image href="/film/asset/epicenter-mark.svg" x="0" y="0" width="1000" height="1000" mask="url(#ec2-rays)" />
      </svg>
      <div className="absolute inset-x-0 flex flex-col items-center text-ink" style={{ top: TOP + MARK + 64 }}>
        <p className="font-bold leading-none" style={{ fontSize: 132, letterSpacing: "-0.035em", opacity: Math.min(1, word * 1.4), transform: `translate3d(0, ${lerp(36, 0, word).toFixed(2)}px, 0)`, filter: word < 1 ? `blur(${lerp(6, 0, word).toFixed(2)}px)` : undefined }}>
          <Highlight t={t} start={T.highlight} dur={620} inset="0.5em -0.1em 0.12em -0.1em" radius={4}>Epicenter</Highlight>
        </p>
        <p className="font-bold uppercase" style={{ marginTop: 30, fontSize: 34, letterSpacing: `${lerp(1.1, 0.42, edu).toFixed(4)}em`, marginRight: `-${lerp(1.1, 0.42, edu).toFixed(4)}em`, opacity: Math.min(1, edu * 1.5) }}>Education</p>
        <div className="mt-[104px] flex flex-col items-center font-medium" style={{ fontSize: 46, lineHeight: 1.3, letterSpacing: "-0.01em" }}>
          <span style={rise(t, T.line1, { dur: 700, y: 18, blur: 4 })}>{TAGLINE[0]}</span>
          <span style={rise(t, T.line2, { dur: 700, y: 18, blur: 4 })}>{TAGLINE[1]}</span>
        </div>
      </div>
    </>
  );
}
