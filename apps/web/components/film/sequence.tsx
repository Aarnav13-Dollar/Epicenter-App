"use client";
// Launch film sequence (dev-only). SHARED. Plays scenes back to back with the film's one
// transition, the "hand-off": during its final hold the outgoing scene lifts, softens and clears
// to white, and only as it finishes does the next scene's own entrance rise in. Sequential, not a
// crossfade: two dense UIs overlapping read as a double exposure. Every feature hands to the next on the
// same upward motion, like the app's own context-preserving page fade; never a hard cut, never
// a decorative wipe between product scenes.
import type { ComponentType } from "react";
import { EASE, lerp, prog } from "./motion";

export type Part = { id: string; Frame: ComponentType<{ t: number }>; duration: number };
/** How much the next scene overlaps the outgoing one (its first, nearly empty, frames). */
export const HANDOFF = 250;
/** The outgoing scene clears over this window, ending this long before its last frame. */
const CLEAR = 350, CLEAR_END = 150;

export const sequenceDuration = (parts: Part[], handoff = HANDOFF) => parts.reduce((s, p) => s + p.duration, 0) - handoff * (parts.length - 1);

export function Sequence({ t, parts, handoff = HANDOFF }: { t: number; parts: Part[]; handoff?: number }) {
  let start = 0;
  return (
    <>
      {parts.map((p, i) => {
        const s = start; start += p.duration - handoff;
        const local = t - s;
        if (local < 0 || local > p.duration) return null;
        const last = i === parts.length - 1;
        // Outgoing: lift 70px, scale to 0.97, soften to 6px blur, clear. Done before the next settles.
        const out = last ? 0 : prog(local, p.duration - CLEAR_END - CLEAR, CLEAR, EASE.inOut);
        return (
          <div key={p.id} className="absolute inset-0" style={out > 0 ? { opacity: 1 - out, transform: `translate3d(0, ${lerp(0, -70, out)}px, 0) scale(${lerp(1, 0.97, out)})`, filter: `blur(${(out * 6).toFixed(2)}px)`, transformOrigin: "50% 40%" } : undefined}>
            <p.Frame t={local} />
          </div>
        );
      })}
    </>
  );
}
