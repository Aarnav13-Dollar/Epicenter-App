"use client";
// Launch film stage + timeline (dev-only, NEXT_PUBLIC_FILM_MODE=1). SHARED: scene agents read, never edit.
//
// <FilmScene duration={4800}>{(t) => …}</FilmScene> renders a 1080×1920 canvas whose
// content is a pure function of `t` (ms). URL flags:
//   ?render=1   frozen at t=0, no autoplay, canvas at 1:1. The renderer drives window.__seek(ms).
//   ?alpha=1    transparent background (UI only), for the ProRes 4444 export.
//   ?t=2400     a single frozen frame (stills, side-by-side checks).
//   ?guides=1   shows the Reels safe zones (bottom 20%, right 15%).
// window.__film = { duration, width, height, ready } once fonts are loaded.
import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import { flushSync } from "react-dom";

export const CANVAS = { w: 1080, h: 1920 } as const;
/** Reels safe area: nothing key below y=1536 or right of x=918. */
export const SAFE = { right: Math.round(CANVAS.w * 0.85), bottom: Math.round(CANVAS.h * 0.8) } as const;

declare global {
  interface Window {
    __seek?: (ms: number) => Promise<void>;
    __film?: { duration: number; width: number; height: number; ready: boolean };
  }
}

const TimeCtx = createContext(0);
/** Current scene time in ms. */
export const useT = () => useContext(TimeCtx);

type Mode = { render: boolean; alpha: boolean; guides: boolean; fixed: number | null };

export function FilmScene({ duration, width = CANVAS.w, height = CANVAS.h, children }: {
  duration: number; width?: number; height?: number; children: (t: number) => ReactNode;
}) {
  const [t, setT] = useState(0);
  const [mode, setMode] = useState<Mode>({ render: false, alpha: false, guides: false, fixed: null });
  const [fit, setFit] = useState(1);
  const raf = useRef(0);

  useEffect(() => {
    const q = new URLSearchParams(location.search);
    const m: Mode = { render: q.has("render"), alpha: q.has("alpha"), guides: q.has("guides"), fixed: q.has("t") ? Number(q.get("t")) : null };
    setMode(m);
    document.documentElement.dataset.film = m.alpha ? "alpha" : "paper";
    window.__seek = (ms) => new Promise((done) => { flushSync(() => setT(ms)); requestAnimationFrame(() => done()); });
    void document.fonts.ready.then(() => { window.__film = { duration, width, height, ready: true }; });
    const resize = () => setFit(m.render ? 1 : Math.min(innerWidth / width, innerHeight / height));
    resize(); addEventListener("resize", resize);
    if (m.fixed !== null) setT(m.fixed);
    else if (!m.render) {
      // Preview playback: loop with a short pause, so a browser tab shows the scene as it will cut.
      const t0 = performance.now(); const loop = duration + 700;
      const tick = (now: number) => { setT(Math.min(duration, (now - t0) % loop)); raf.current = requestAnimationFrame(tick); };
      raf.current = requestAnimationFrame(tick);
    }
    return () => { cancelAnimationFrame(raf.current); removeEventListener("resize", resize); delete window.__seek; delete window.__film; };
  }, [duration, width, height]);

  return (
    <div className="fixed inset-0 grid place-items-center overflow-hidden" style={{ background: mode.alpha ? "transparent" : "#E9E9E4" }}>
      <div
        data-film-canvas
        className="relative overflow-hidden font-sans text-ink antialiased"
        style={{ width, height, transform: fit === 1 ? undefined : `scale(${fit})`, transformOrigin: "center", background: mode.alpha ? "transparent" : "#FDFDFD", perspective: 1600 }}
      >
        <TimeCtx.Provider value={t}>{children(t)}</TimeCtx.Provider>
        {mode.guides ? <SafeGuides width={width} height={height} /> : null}
      </div>
    </div>
  );
}

function SafeGuides({ width, height }: { width: number; height: number }) {
  const zone = "pointer-events-none absolute bg-[repeating-linear-gradient(45deg,rgba(237,192,1,.18)_0_12px,transparent_12px_24px)] outline outline-2 outline-yellow";
  return (<>
    <div className={zone} style={{ left: 0, right: 0, top: height * 0.8, bottom: 0 }} />
    <div className={zone} style={{ top: 0, bottom: 0, left: width * 0.85, right: 0 }} />
  </>);
}

/**
 * Renders a real app surface at phone width (390 CSS px, as the reference screenshots) and
 * scales it up crisply. `x`/`y` place its top-left on the canvas; `scale` is canvas px per CSS px.
 */
export function PhoneSurface({ x, y, scale, width = 390, style, children }: { x: number; y: number; scale: number; width?: number; style?: React.CSSProperties; children: ReactNode }) {
  return (
    <div data-film-surface className="absolute left-0 top-0" style={{ width, transform: `translate3d(${x}px, ${y}px, 0) scale(${scale})`, transformOrigin: "0 0", ...style }}>
      {children}
    </div>
  );
}

/**
 * Framing: every product scene's content box (canvas px, as the scene lays it out) is centred in the
 * 1080×1920 frame and scaled up to fill it: at most 920px wide (80px margins) and 1500px tall,
 * centred on y=880, never shrunk, at most 1.3×. Scenes were laid out hugging the left edge (for the
 * Reels right-hand safe zone); the edit plays them full-frame, so they are centred here instead.
 */
export type Box = { x0: number; x1: number; y0: number; y1: number };
const FIT = { w: 920, h: 1500, cx: 540, cy: 880 };
export function reframe(box: Box) {
  const k = Math.min(1.3, Math.max(1, Math.min(FIT.w / (box.x1 - box.x0), FIT.h / (box.y1 - box.y0))));
  return { k, tx: FIT.cx - (k * (box.x0 + box.x1)) / 2, ty: FIT.cy - (k * (box.y0 + box.y1)) / 2 };
}
export function Reframe({ box, children }: { box: Box; children: ReactNode }) {
  const { k, tx, ty } = reframe(box);
  return <div data-film-reframe className="absolute left-0 top-0 h-full w-full" style={{ transform: `translate3d(${tx}px, ${ty}px, 0) scale(${k})`, transformOrigin: "0 0" }}>{children}</div>;
}
/** Cancels the scene's Reframe for an element laid out in frame coordinates (e.g. a centred toast). */
export function unframe(box: Box): React.CSSProperties {
  const { k, tx, ty } = reframe(box);
  return { position: "absolute", left: 0, top: 0, width: CANVAS.w, height: CANVAS.h, transform: `scale(${1 / k}) translate3d(${-tx}px, ${-ty}px, 0)`, transformOrigin: "0 0" };
}
/** Wraps a scene's Frame in its Reframe. */
export function framed(Inner: (p: { t: number }) => React.ReactElement, box: Box) {
  const Framed = ({ t }: { t: number }) => <Reframe box={box}><Inner t={t} /></Reframe>;
  return Framed;
}
