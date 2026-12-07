"use client";
// Demo Day Pitch Video (16:9, 1920×1080, 30 fps): shared frame, safe area, hand-off and cross-scene
// data. SHARED (Phase 1); scene agents read, never edit. Motion stays the epicenter-motion skill's
// (motion.ts, fx.tsx); this file only adds what a landscape frame and the cross-scene callbacks need.
import { createContext, useContext, type CSSProperties, type ReactNode } from "react";
import { EASE, lerp, prog } from "@/components/film/motion";

export const W = 1920, H = 1080;
/** Projector overscan: nothing important in the outer 5% (96 px left/right, 54 px top/bottom). */
export const SAFE = { x0: 96, x1: W - 96, y0: 54, y1: H - 54 } as const;
export const INK = "#000000", PAPER = "#FDFDFD", YELLOW = "#EDC001";

/**
 * Desktop surface: the app at its real desktop layout (sidebar + content, as at a 1440×810 laptop
 * viewport) scaled 4/3 so it fills the 1920×1080 frame crisply. Camera moves go on `camera`
 * (scale ≥ 1 about `origin`, in frame px): push-ins and focus crops, never a phone column.
 */
export const DESKTOP = { w: 1440, h: 810, k: W / 1440 } as const;
export function DesktopSurface({ children, camera, style }: { children: ReactNode; camera?: { scale?: number; x?: number; y?: number; origin?: [number, number] }; style?: CSSProperties }) {
  const c = { scale: 1, x: 0, y: 0, origin: [W / 2, H / 2] as [number, number], ...camera };
  return (
    <div className="absolute inset-0" style={{ transform: `translate3d(${c.x}px, ${c.y}px, 0) scale(${c.scale})`, transformOrigin: `${c.origin[0]}px ${c.origin[1]}px`, ...style }}>
      <div data-film-surface className="absolute left-0 top-0 bg-surface" style={{ width: DESKTOP.w, height: DESKTOP.h, transform: `scale(${DESKTOP.k})`, transformOrigin: "0 0" }}>
        {children}
      </div>
    </div>
  );
}

/**
 * Depth-drift hand-off (storyboard "Transitions: depth-drift between cards"). Scenes are assembled
 * back to back, so each scene clears itself to white at its end and rises in from white at its start;
 * the cut lands on white, never on a double exposure. Wrap the scene's content: <DepthDrift t d>…
 *  - in: from z −220 px, 10 px blur, 0 opacity → sharp, over `inDur` (default 700 ms).
 *  - out: lifts 60 px, drifts back (scale 0.97), 6 px blur, clears over the last `outDur` ms
 *    (default 450, done 100 ms before the last frame). The 0.5 s stillness comes before it.
 * Yellow-ground scenes pass `ground={YELLOW}` (and `clearTo` when they hand to a yellow scene).
 */
/**
 * Inside a sequence where scenes overlap (dd-product-section), the sequence provides the ground and the
 * hand-off shape: a transparent ground, the out-drift over the scene's last `overlap` ms (no white tail),
 * and an in-drift whose opacity lags its motion so the two layers never read as a double exposure.
 */
export const DriftCtx = createContext<{ overlap: number } | null>(null);
export function DepthDrift({ t, duration, children, inDur = 700, outDur = 450, noIn, noOut, ground = PAPER }: {
  t: number; duration: number; children: ReactNode; inDur?: number; outDur?: number; noIn?: boolean; noOut?: boolean; ground?: string;
}) {
  const seq = useContext(DriftCtx);
  const inD = seq ? seq.overlap : inDur;
  const i = noIn && !seq ? 1 : prog(t, 0, inD, EASE.out);
  const o = noOut && !seq ? 0 : seq ? prog(t, duration - seq.overlap, seq.overlap, EASE.inOut) : prog(t, duration - 100 - outDur, outDur, EASE.inOut);
  // In a sequence the incoming layer stays clear for its first 35% while the outgoing one lifts away.
  const inOpacity = seq ? Math.min(1, Math.max(0, (i - 0.35) / 0.5)) : Math.min(1, i * 1.6);
  return (
    <div className="absolute inset-0 overflow-hidden" style={{ background: seq ? "transparent" : ground, perspective: 1600 }}>
      <div className="absolute inset-0" style={{
        opacity: inOpacity * (1 - o),
        transform: `translate3d(0, ${lerp(30, 0, i) + lerp(0, -60, o)}px, ${lerp(-220, 0, i)}px) scale(${lerp(1, 0.97, o)})`,
        filter: i < 1 || o > 0 ? `blur(${(lerp(10, 0, i) + o * 6).toFixed(2)}px)` : undefined,
        transformOrigin: "50% 45%",
      }}>{children}</div>
    </div>
  );
}

/**
 * Scene 05 → 09 callback: the five tool tags. 05 drops them to `end` (frame px, the tag's centre,
 * with its resting `rot` in degrees); 09 starts them there and flies them onto the dashboard cards.
 * 05 owns the look (text-only pill, Satoshi Bold 34 px, 1.5 px black border, white fill; "Unrecorded
 * meeting" dashed). Text only, no logos. If 05 needs different end positions, it changes them here
 * in Phase 3, never in a scene file.
 */
export const TAGS = [
  { id: "forms", label: "Google Forms", end: [560, 330], rot: -4, dashed: false },
  { id: "outlook", label: "Outlook", end: [1330, 300], rot: 3, dashed: false },
  { id: "drive", label: "Drive", end: [430, 640], rot: 5, dashed: false },
  { id: "email", label: "Email", end: [1470, 640], rot: -3, dashed: false },
  { id: "unrecorded", label: "Unrecorded meeting", end: [960, 790], rot: -2, dashed: true },
] as const;
export function ToolTag({ label, dashed, style }: { label: string; dashed?: boolean; style?: CSSProperties }) {
  return (
    <span className="absolute left-0 top-0 inline-flex items-center whitespace-nowrap rounded-full bg-[#FDFDFD] px-7 py-3 font-bold text-ink shadow-[0_8px_30px_rgba(0,0,0,.06)]"
      style={{ fontSize: 34, lineHeight: 1.1, border: `1.5px ${dashed ? "dashed" : "solid"} #000`, ...style }}>{label}</span>
  );
}

/**
 * Scene 07 → 15 callback: the generic email thread (no real names or addresses). 07 scrolls it
 * endlessly behind "Parents left guessing."; 15 collapses it into the four parent tiles.
 */
export const THREAD = [
  { from: "School office", subject: "Re: Re: Fwd: Term 2 update", preview: "Please see the attached sheet and the note below…" },
  { from: "Counselling", subject: "Re: Fwd: shortlist v4 (final)", preview: "Attaching the latest version, ignore the earlier one…" },
  { from: "Parent", subject: "Re: Re: Re: meeting next week?", preview: "Sorry, I missed this one. Which file is the latest?" },
  { from: "School office", subject: "Fwd: FINAL.xlsx", preview: "Updated columns for predicted grades, see tab 3…" },
  { from: "Counselling", subject: "Re: Fwd: Fwd: deadlines (updated)", preview: "Two dates have moved, corrected list below…" },
  { from: "Parent", subject: "Re: FINAL_v2.xlsx", preview: "Is this the same as the one from Tuesday?" },
  { from: "School office", subject: "Re: Re: Fwd: Re: reports", preview: "Forwarding again in case it was missed…" },
] as const;
