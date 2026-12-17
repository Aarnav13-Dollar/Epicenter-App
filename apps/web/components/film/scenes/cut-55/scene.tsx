"use client";
// cut-55: the 55-second founder-led working cut, conformed to the paper edit
// (Epicenter_Claude_Code_Handoff/brief/PAPER_EDIT.md). Anchors: reveal 0:15, voice notes 0:20
// (the full 5.6 s animation), logo 0:50. Founder footage doesn't exist yet: those shots are
// labelled placeholder cards. Product shots are the real film scenes, trimmed or retimed, joined
// by the hand-off; the founder → product cut at 0:15 is a hard cut on the piano lift.
import { FilmScene } from "@/components/film/timeline";
import { Lockup } from "@/components/film/brand/mark";
import { EASE, lerp, prog, rise } from "@/components/film/motion";
import * as S01 from "../01-dashboard/scene";
import * as S02 from "../02-voice-notes/scene";
import * as S03 from "../03-compass/scene";
import * as S04 from "../04-universities/scene";
import * as S06 from "../06-profile-builder/scene";
import * as S07 from "../07-ib-link/scene";
import * as END from "../end-card/scene";
import { CUT, type Shot } from "./timeline";

export const DURATION = 55000;

const FRAMES: Record<string, React.ComponentType<{ t: number }>> = {
  "01-dashboard": S01.Frame, "02-voice-notes": S02.Frame, "03-compass": S03.Frame, "04-universities": S04.Frame,
  "06-profile-builder": S06.Frame, "07-ib-link": S07.Frame, "end-card": END.Frame, wordmark: Wordmark,
};

export function Cut55() { return <FilmScene duration={DURATION}>{(t) => <Frame t={t} />}</FilmScene>; }

export function Frame({ t }: { t: number }) {
  return <>{CUT.map((s, i) => <ShotLayer key={i} s={s} next={CUT[i + 1]} t={t} />)}</>;
}

function ShotLayer({ s, next, t }: { s: Shot; next?: Shot; t: number }) {
  if (t < s.at || t >= s.at + s.dur) return null;
  const local = t - s.at;
  // Hand-off out of a product shot into the next product shot: clear over 350ms, done 50ms early.
  const handoff = s.kind === "scene" && next?.kind === "scene" && next.join !== "cut";
  const out = handoff ? prog(local, s.dur - 400, 350, EASE.inOut) : 0;
  const style = out > 0 ? { opacity: 1 - out, transform: `translate3d(0, ${lerp(0, -70, out)}px, 0) scale(${lerp(1, 0.97, out)})`, filter: `blur(${(out * 6).toFixed(2)}px)`, transformOrigin: "50% 40%" } : undefined;
  if (s.kind === "placeholder") return <div className="absolute inset-0"><Placeholder s={s} local={local} /></div>;
  const F = FRAMES[s.scene]!;
  // Source time: start offset, playback rate, then hold on the last source frame.
  const src = Math.min((s.from ?? 0) + local * (s.rate ?? 1), s.srcEnd ?? Infinity);
  // A held tail gets a slow 2% push-in so the frame stays alive under narration.
  const held = s.srcEnd !== undefined && (s.from ?? 0) + local * (s.rate ?? 1) > s.srcEnd;
  const push = held ? 1 + 0.02 * prog(local, (s.srcEnd! - (s.from ?? 0)) / (s.rate ?? 1), s.dur, EASE.inOut) : 1;
  return (
    <div className="absolute inset-0" style={style}>
      <div className="absolute inset-0" style={push !== 1 ? { transform: `scale(${push})`, transformOrigin: "45% 40%" } : undefined}><F t={src} /></div>
    </div>
  );
}

/** Placeholder for footage that doesn't exist yet: unmistakably a slot, never mistaken for final picture. */
function Placeholder({ s, local }: { s: Extract<Shot, { kind: "placeholder" }>; local: number }) {
  return (
    <div className="absolute inset-0 grid place-items-center p-16" style={{ opacity: prog(local, 0, 200) }}>
      <div className="flex w-full max-w-[800px] flex-col gap-6 rounded-xl border-4 border-dashed border-ink/20 bg-surface-subtle p-12">
        <p className="text-2xl font-bold uppercase tracking-wide text-ink-tertiary">Placeholder · {s.source}</p>
        <p className="text-5xl font-bold leading-tight tracking-tight text-ink">{s.shot}</p>
        <p className="text-2xl text-ink-secondary">{fmt(s.at)}–{fmt(s.at + s.dur)} · {(s.dur / 1000).toFixed(2)} s</p>
        {s.vo ? <p className="border-t-2 border-border-soft pt-6 text-3xl italic leading-snug text-ink-secondary">“{s.vo}”</p> : null}
      </div>
    </div>
  );
}
const fmt = (ms: number) => `0:${String(Math.floor(ms / 1000)).padStart(2, "0")}.${String(Math.round((ms % 1000) / 10)).padStart(2, "0")}`;

/** 0:15 reveal: the real mark grows from its centre, then the wordmark sets (the end card's lockup). */
function Wordmark({ t }: { t: number }) {
  const grow = ({ angle, layer }: { angle: number; layer: number }) => prog(t, 60 + angle * 260 + layer * 60, 420, EASE.out);
  const h = 230; const w = (1290 / 500) * h;
  return (
    <div className="absolute left-0 top-0" style={{ left: 540 - w / 2, top: 760 - h / 2, ...rise(t, 0, { y: 30, blur: 0, dur: 500 }) }}>
      <Lockup h={h} word={prog(t, 520, 420)} edu={prog(t, 640, 420)} markProps={{ grow }} />
    </div>
  );
}
