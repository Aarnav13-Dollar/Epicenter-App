// Launch film motion language (dev-only, NEXT_PUBLIC_FILM_MODE=1). Pure functions of time:
// every scene is rendered from `t` (ms), so `window.__seek(ms)` is frame-exact and renders
// are deterministic. No animation library, no timers, no Math.random.

export type Ease = (x: number) => number;
const clamp01 = (x: number) => (x < 0 ? 0 : x > 1 ? 1 : x);

/** Cubic-bezier solver (same maths as CSS). */
export function bezier(x1: number, y1: number, x2: number, y2: number): Ease {
  const cx = 3 * x1, bx = 3 * (x2 - x1) - cx, ax = 1 - cx - bx;
  const cy = 3 * y1, by = 3 * (y2 - y1) - cy, ay = 1 - cy - by;
  const sx = (t: number) => ((ax * t + bx) * t + cx) * t;
  const sy = (t: number) => ((ay * t + by) * t + cy) * t;
  const dx = (t: number) => (3 * ax * t + 2 * bx) * t + cx;
  return (x) => {
    if (x <= 0) return 0; if (x >= 1) return 1;
    let t = x;
    for (let i = 0; i < 8; i++) { const e = sx(t) - x; const d = dx(t); if (Math.abs(e) < 1e-6 || Math.abs(d) < 1e-6) break; t -= e / d; }
    return sy(clamp01(t));
  };
}

/** The house curves. No overshoot, no bounce, anywhere. */
export const EASE = {
  /** Default for entrances and moves: fast start, long soft landing. */
  // Softened for 30fps delivery: gentler first frames (no jump on frame 1), longer settle.
  out: bezier(0.22, 0.61, 0.16, 1),
  /** Camera moves and big transforms that start from rest. */
  inOut: bezier(0.65, 0, 0.35, 1),
  /** Exits only. */
  in: bezier(0.5, 0, 0.75, 0),
  /** Strokes, fills and count-ups: even, then settles. */
  draw: bezier(0.33, 0, 0.15, 1),
  linear: (x: number) => x,
} as const;

/** Standard timings, ms. The skill documents these; scenes should not invent new ones. */
export const DUR = {
  micro: 180, // press, tick, pill pop
  enter: 700, // a card or element arriving
  move: 900, // a camera push or a cross-screen move
  draw: 1000, // ring, bar or line drawing on
  stagger: 60, // between siblings in a list
  type: 28, // per character for type-on text
  hold: 500, // still frames at the end of every scene, for the cut
} as const;

/** 0→1 progress of a segment that starts at `start` and lasts `dur`. */
export const prog = (t: number, start: number, dur: number, ease: Ease = EASE.out) => ease(clamp01((t - start) / dur));
export const lerp = (a: number, b: number, p: number) => a + (b - a) * p;
/** Maps progress to a value range in one call. */
export const tween = (t: number, start: number, dur: number, from: number, to: number, ease: Ease = EASE.out) => lerp(from, to, prog(t, start, dur, ease));

/** Standard entrance: rise 24px, fade, de-blur. Returns inline style. */
export function rise(t: number, start: number, opts: { dur?: number; y?: number; blur?: number; scale?: number } = {}) {
  const { dur = DUR.enter, y = 24, blur = 6, scale = 1 } = opts;
  const p = prog(t, start, dur);
  return {
    opacity: clamp01(p * 1.6),
    transform: `translate3d(0, ${lerp(y, 0, p)}px, 0) scale(${lerp(scale, 1, p)})`,
    filter: p < 1 && blur ? `blur(${lerp(blur, 0, p)}px)` : undefined,
  } as const;
}

/** Depth cascade: from blurred, small, far (z) to sharp. */
export function depth(t: number, start: number, opts: { dur?: number; z?: number; blur?: number } = {}) {
  const { dur = 800, z = -600, blur = 14 } = opts;
  const p = prog(t, start, dur);
  return {
    opacity: clamp01(p * 2),
    transform: `translate3d(0, ${lerp(40, 0, p)}px, ${lerp(z, 0, p)}px)`,
    filter: p < 1 ? `blur(${lerp(blur, 0, p)}px)` : undefined,
  } as const;
}

/**
 * Motion blur for a fast move: blur proportional to speed (px per ms), capped.
 * Pass the same function you animate with, so speed is exact at any frame.
 */
export function motionBlur(at: (t: number) => number, t: number, max = 3) {
  const v = Math.abs(at(t + 8) - at(t - 8)) / 16; // px/ms
  const b = Math.min(max, v * 1.4);
  return b > 0.25 ? `blur(${b.toFixed(2)}px)` : undefined;
}

/** Point on a quadratic Bézier: fly-to-target along a curve. */
export function curve(p: number, from: [number, number], ctrl: [number, number], to: [number, number]): [number, number] {
  const u = 1 - p;
  return [u * u * from[0] + 2 * u * p * ctrl[0] + p * p * to[0], u * u * from[1] + 2 * u * p * ctrl[1] + p * p * to[1]];
}

/** Count-up value. */
export const countUp = (t: number, start: number, to: number, dur: number = DUR.draw, from = 0) => Math.round(tween(t, start, dur, from, to, EASE.draw));

/** Characters of `text` visible at `t` for a type-on starting at `start`. */
export const typed = (text: string, t: number, start: number, perChar: number = DUR.type) => text.slice(0, Math.max(0, Math.floor((t - start) / perChar)));

/** Deterministic pseudo-random in [0,1) from an integer seed (no Math.random in scenes). */
export function rand(seed: number) { let x = Math.sin(seed * 12.9898 + 78.233) * 43758.5453; return x - Math.floor(x); }

/**
 * Exploded layers. `p` 0 = exploded (tilted stage, layers spread along z), 1 = assembled flat screen.
 * Put explodeStage on the parent (with transformStyle "preserve-3d") and explodeLayer on each layer.
 */
export function explodeStage(p: number) {
  return { transformStyle: "preserve-3d", transform: `rotateX(${lerp(52, 0, p)}deg) rotateZ(${lerp(-28, 0, p)}deg) scale(${lerp(0.78, 1, p)})` } as const;
}
export function explodeLayer(p: number, i: number, n: number, gap = 140) {
  const z = (i - (n - 1) / 2) * gap;
  return { transformStyle: "preserve-3d", transform: `translate3d(0, 0, ${lerp(z, 0, p)}px)`, boxShadow: `0 ${lerp(30, 8, p)}px ${lerp(80, 30, p)}px rgba(0,0,0,${lerp(0.1, 0.05, p)})` } as const;
}
