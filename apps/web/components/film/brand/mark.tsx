"use client";
// The Epicenter mark, animated from its real geometry (brand/logo, via geometry.ts). SHARED: scene
// agents read, never edit. Logo rules (brand/logo/README.md): never recolour outside the gradient,
// stretch, outline or shadow it; full mark at 64px and above, simplified icon below; the film is
// white-only, so always the primary (non-reversed) gradient.
import { useId, type CSSProperties } from "react";
import { EASE, lerp, prog } from "../motion";
import { ICON, MARK, type MarkGeometry } from "./geometry";

export type RayFn = (info: { i: number; layer: number; angle: number }) => number;

/** Clockwise angle of a ray's tip from 12 o'clock, 0..1. */
const angleOf = (r: number[]) => { const a = Math.atan2(r[3]! - 500, r[2]! - 500) + Math.PI / 2; return ((a / (Math.PI * 2)) % 1 + 1) % 1; };

/**
 * The mark as SVG. Every ray grows from its base on the centre hole (r=150) to its tip:
 *  grow    ray length, 0 (nothing) → 1 (the logo), for every ray, or a function per ray
 *  reveal  clockwise sweep from 12 o'clock: rays past this fraction of the circle are hidden
 *  spin    degrees of rotation
 */
export function EpicenterMark({ size, grow = 1, reveal = 1, spin = 0, variant = "mark", opacity = 1, style, className }: {
  size: number; grow?: number | RayFn; reveal?: number; spin?: number; variant?: "mark" | "icon"; opacity?: number; style?: CSSProperties; className?: string;
}) {
  const id = useId().replace(/:/g, "");
  const g: MarkGeometry = variant === "icon" ? ICON : MARK;
  let d = "";
  g.layers.forEach((rays, layer) => rays.forEach((r, i) => {
    const angle = angleOf(r);
    if (angle > reveal + 1e-6) return;
    const k = typeof grow === "function" ? grow({ i, layer, angle }) : grow;
    if (k <= 0.001) return;
    const bx = (r[0]! + r[4]!) / 2, by = (r[1]! + r[5]!) / 2;
    const tx = bx + (r[2]! - bx) * k, ty = by + (r[3]! - by) * k;
    d += `M${r[0]!.toFixed(1)} ${r[1]!.toFixed(1)}L${tx.toFixed(1)} ${ty.toFixed(1)}L${r[4]!.toFixed(1)} ${r[5]!.toFixed(1)}Z`;
  }));
  return (
    <svg aria-hidden viewBox="0 0 1000 1000" width={size} height={size} className={className} style={{ opacity, transform: spin ? `rotate(${spin}deg)` : undefined, overflow: "visible", ...style }}>
      <defs><radialGradient id={id} gradientUnits="userSpaceOnUse" cx="500" cy="500" r={g.gradientR}>{g.stops.map(([o, c, a]) => <stop key={o} offset={o} stopColor={c} stopOpacity={a} />)}</radialGradient></defs>
      {d ? <path d={d} fill={`url(#${id})`} /> : null}
    </svg>
  );
}

/**
 * Burst: the mark itself, centred on (x, y), shooting its rays outward while it expands and fades.
 * Brand moments only (the t-ripple wipe, the end card). Never on taps or UI moments: use Rings.
 */
export function Burst({ t, start, x, y, maxR = 220, count = 2, gap = 140, dur = 900, variant = "icon" }: {
  t: number; start: number; x: number; y: number; maxR?: number; count?: number; gap?: number; dur?: number; variant?: "mark" | "icon";
}) {
  if (t < start) return null;
  return (
    <div className="pointer-events-none absolute left-0 top-0" aria-hidden>
      {Array.from({ length: count }, (_, w) => {
        const p = prog(t, start + w * gap, dur, EASE.linear);
        if (p <= 0 || p >= 1) return null;
        const r = maxR * lerp(0.35, 1, EASE.out(p)); // outer radius of the wave
        const size = (r * 1000) / 430;
        return (
          <EpicenterMark key={w} size={size} variant={variant} grow={lerp(0.3, 1, EASE.out(Math.min(1, p * 1.4)))} spin={lerp(0, 8, p)}
            opacity={Math.pow(1 - p, 1.6) * (w ? 0.5 : 0.85)} style={{ position: "absolute", left: x - size / 2, top: y - size / 2 }} />
        );
      })}
    </div>
  );
}

/**
 * The lockup, laid out exactly as brand/logo/epicenter-lockup.svg (its 1920×720 coordinates,
 * cropped to the artwork: x 120–1410, y 110–610). The mark box is 500 units; `h` is its height in px.
 * Satoshi 800 is not served, so "Epicenter" uses 700, the heaviest weight the app loads.
 * word / edu: 0..1 reveal (opacity + small rise). highlight: 0..1 yellow sweep under "Epicenter".
 */
export function Lockup({ h, word = 1, edu = 1, highlight = 0, markProps, style }: {
  h: number; word?: number; edu?: number; highlight?: number; markProps?: Partial<Parameters<typeof EpicenterMark>[0]>; style?: CSSProperties;
}) {
  const W = 1290, H = 500; const s = h / H;
  return (
    <svg aria-label="Epicenter Education" viewBox={`120 110 ${W} ${H}`} width={W * s} height={h} style={{ overflow: "visible", ...style }}>
      <foreignObject x={120} y={110} width={500} height={500} style={{ overflow: "visible" }}><EpicenterMark size={500} {...markProps} /></foreignObject>
      {highlight > 0 ? <rect x={672} y={300} height={124} rx={18} width={740 * highlight} fill="#EDC001" /> : null}
      <text x={680} y={405 + 16 * (1 - word)} opacity={word} fontFamily="var(--font-satoshi), Satoshi, Arial, sans-serif" fontWeight={700} fontSize={168} letterSpacing={-7} fill="#000">Epicenter</text>
      <text x={688} y={480 + 10 * (1 - edu)} opacity={edu} fontFamily="var(--font-satoshi), Satoshi, Arial, sans-serif" fontWeight={700} fontSize={44} letterSpacing={14} fill="#000">EDUCATION</text>
    </svg>
  );
}
