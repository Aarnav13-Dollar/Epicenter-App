"use client";
// Launch film signature effects (dev-only). SHARED: scene agents read, never edit.
// Every effect is a pure function of `t`. Colours: Epicenter Yellow #EDC001 is the only
// accent; black is ink only (text, borders, icons). Never a black fill or background.
import { useLayoutEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { DUR, EASE, curve, lerp, prog } from "./motion";

const YELLOW = "#EDC001";

/**
 * Epicenter rings: thin yellow concentric rings rippling out from a tap. The approved tap feedback
 * (02-voice-notes). Deliberately plain: the logo mark is for brand moments only (end card, t-ripple,
 * wide-frame), never on taps (PO, 6 Dec: bursts everywhere looked tacky).
 */
export function Rings({ t, start, x, y, count = 2, gap = 120, maxR = 90, dur = 850, width = 1.5, color = YELLOW }: {
  t: number; start: number; x: number; y: number; count?: number; gap?: number; maxR?: number; dur?: number; width?: number; color?: string;
}) {
  if (t < start) return null;
  return (
    <div className="pointer-events-none absolute left-0 top-0" aria-hidden>
      {Array.from({ length: count }, (_, i) => {
        const p = prog(t, start + i * gap, dur, EASE.out);
        if (p <= 0 || p >= 1) return null;
        const r = lerp(maxR * 0.15, maxR, p);
        return <span key={i} className="absolute rounded-full" style={{ left: x - r, top: y - r, width: r * 2, height: r * 2, border: `${width}px solid ${color}`, opacity: (1 - p) * 0.9 }} />;
      })}
    </div>
  );
}

/** A press: scale dip to 0.96 and back over DUR.micro×2, the Button's own active:scale, made seekable. */
export const press = (t: number, at: number) => {
  const d = t - at; if (d < 0 || d > DUR.micro * 2) return 1;
  return d < DUR.micro ? lerp(1, 0.96, EASE.out(d / DUR.micro)) : lerp(0.96, 1, EASE.out((d - DUR.micro) / DUR.micro));
};

/**
 * Yellow highlighter sweep behind text: a bar wipes left→right under the words, like the
 * app's yellow-highlight headings (bg-yellow box-decoration-clone). Wrap inline text.
 */
export function Highlight({ t, start, dur = 520, children, inset = "0.08em -0.18em", radius = 6, style }: {
  t: number; start: number; dur?: number; children: ReactNode; inset?: string; radius?: number; style?: CSSProperties;
}) {
  const p = prog(t, start, dur, EASE.inOut);
  return (
    <span className="relative inline-block" style={style}>
      <span aria-hidden className="absolute" style={{ inset, borderRadius: radius, background: YELLOW, transformOrigin: "0 50%", transform: `scaleX(${p})` }} />
      <span className="relative">{children}</span>
    </span>
  );
}

/** Pointer for "the cursor moves in and taps". Moves along a gentle curve, then dips on the tap. */
export function Cursor({ t, path, tapAt, size = 44 }: {
  t: number; path: { start: number; dur: number; from: [number, number]; to: [number, number]; bend?: number }; tapAt?: number; size?: number;
}) {
  const p = prog(t, path.start, path.dur, EASE.inOut);
  const mid: [number, number] = [(path.from[0] + path.to[0]) / 2 + (path.bend ?? 80), (path.from[1] + path.to[1]) / 2 - (path.bend ?? 80)];
  const [x, y] = curve(p, path.from, mid, path.to);
  const s = tapAt !== undefined ? press(t, tapAt) : 1;
  const opacity = prog(t, path.start - 200, 300);
  return (
    <svg aria-hidden width={size} height={size} viewBox="0 0 24 24" className="pointer-events-none absolute left-0 top-0" style={{ transform: `translate3d(${x}px, ${y}px, 0) scale(${s})`, opacity, filter: "drop-shadow(0 6px 14px rgba(0,0,0,.18))" }}>
      <path d="M4 2.5 19.5 12l-7 1.6L9 20.5z" fill="#FFFFFF" stroke="#000" strokeWidth="1.6" strokeLinejoin="round" />
    </svg>
  );
}

/** Soft white canvas depth: one very large, very faint shadow pool so white-on-white still has dimension. */
export function FloorShadow({ x, y, w, h, opacity = 1 }: { x: number; y: number; w: number; h: number; opacity?: number }) {
  return <div aria-hidden className="absolute rounded-[48px]" style={{ left: x, top: y, width: w, height: h, boxShadow: "0 40px 120px rgba(0,0,0,.08), 0 12px 32px rgba(0,0,0,.05)", opacity }} />;
}

/**
 * Layout centre of an element in its PhoneSurface's CSS px (transforms ignored, so it is where the
 * element sits, not where an entrance animation has it this frame). Re-measured every render.
 * Use it to draw taps and bursts in a layer of their own, so they never fade with their button.
 * Pass { t, at: tapTime } to freeze the position from the tap on.
 *   const [ref, at] = useAnchor<HTMLSpanElement>({ t, at: T.tap });  <span ref={ref}>…</span>  {at ? <Rings x={at.x} y={at.y} … /> : null}
 */
export function useAnchor<E extends HTMLElement>(freeze?: { t: number; at: number }) {
  const ref = useRef<E>(null); const [at, setAt] = useState<{ x: number; y: number } | null>(null);
  // Every render on purpose (layout moves frame to frame); setAt only fires on a real change.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useLayoutEffect(() => {
    // Frozen from the tap on: a burst stays where the finger was, even if the layout then moves.
    if (freeze && at && freeze.t >= freeze.at) return;
    let el: HTMLElement | null = ref.current; if (!el) return;
    const w = el.offsetWidth, h = el.offsetHeight; let x = 0, y = 0;
    while (el && !el.hasAttribute("data-film-surface")) { x += el.offsetLeft; y += el.offsetTop; el = el.offsetParent as HTMLElement | null; }
    const next = { x: x + w / 2, y: y + h / 2 };
    if (!at || Math.abs(at.x - next.x) > 0.25 || Math.abs(at.y - next.y) > 0.25) setAt(next);
  });
  return [ref, at] as const;
}

/** Height-collapses its child: height = p × natural height (re-measured every render), opacity = o. */
export function Collapse({ p, o = Math.min(1, p * 1.4), gap = 12, children }: { p: number; o?: number; gap?: number; children: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null); const [h, setH] = useState<number | null>(null);
  // Every render on purpose; setH only fires when the natural height changed.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useLayoutEffect(() => { const m = ref.current?.offsetHeight ?? null; if (m !== h) setH(m); });
  return (
    <div style={{ height: p >= 1 || h === null ? undefined : (h + gap) * p, opacity: o, overflow: p < 1 ? "hidden" : undefined }}>
      <div style={{ height: gap }} /><div ref={ref}>{children}</div>
    </div>
  );
}
