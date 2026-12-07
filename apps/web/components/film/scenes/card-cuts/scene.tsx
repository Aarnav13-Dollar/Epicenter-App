"use client";
// card-cuts: a typography card cut into the film on the founder's voice. Each clip is a segment of the
// edit: 00-film underneath (frame-identical to 00-film outside the transitions, so it splices in), the
// card on top, and the transitions in and out (data.ts says which). Words rise as they're said and the
// highlighter sweeps word by word on the same timestamps. One motion language for every transition:
// 420 ms, EASE.inOut, content moves up and in, leaves up and out; motion blur comes from the renderer.
import { useLayoutEffect, useRef, useState, type CSSProperties } from "react";
import { FilmScene } from "@/components/film/timeline";
import { Sequence } from "@/components/film/sequence";
import { EpicenterMark } from "@/components/film/brand/mark";
import { Highlight } from "@/components/film/fx";
import { EASE, lerp, prog, rise } from "@/components/film/motion";
import { PARTS } from "../00-film/scene";
import { CUTS, END_WIPE, FILM_AT, TRANS, type Cut, type Rect } from "./data";

const W = 1080, H = 1920, YELLOW = "#EDC001", GROUND = "#FDFDFD";
const FULL: Rect = { x: 0, y: 0, w: W, h: H, r: 0 };

export function CardCutScene({ id }: { id: string }) {
  const cut = CUTS.find((c) => c.id === id)!;
  return <FilmScene duration={Math.round((cut.end - cut.start) * 1000)}>{(t) => <Frame t={t} cut={cut} />}</FilmScene>;
}

const lerpRect = (a: Rect, b: Rect, p: number): Rect => ({ x: lerp(a.x, b.x, p), y: lerp(a.y, b.y, p), w: lerp(a.w, b.w, p), h: lerp(a.h, b.h, p), r: lerp(a.r ?? 0, b.r ?? 0, p) });
const box = (r: Rect): CSSProperties => ({ position: "absolute", left: r.x, top: r.y, width: r.w, height: r.h, borderRadius: r.r ?? 0 });
const blur = (px: number) => (px > 0.05 ? `blur(${px.toFixed(2)}px)` : undefined);

type Layout = { text: Rect; bar: Rect };

export function Frame({ t, cut }: { t: number; cut: Cut }) {
  const ms = (s: number) => (s - cut.start) * 1000; // edit seconds → local ms
  const inStart = ms(cut.inAt) - TRANS, outStart = ms(cut.outAt) - TRANS;
  const pin = prog(t, inStart, TRANS, EASE.inOut);
  const pout = prog(t, outStart, TRANS, EASE.inOut);
  const film = (cut.start - FILM_AT) * 1000 + t;

  // The card's resting layout, measured once from an untransformed copy (fonts loaded).
  const ghost = useRef<HTMLHeadingElement>(null); const [lay, setLay] = useState<Layout | null>(null);
  useLayoutEffect(() => {
    void document.fonts.ready.then(() => {
      const h = ghost.current; if (!h) return;
      const c = h.closest("[data-film-canvas]")!.getBoundingClientRect(); const rel = (q: DOMRect): Rect => ({ x: q.left - c.left, y: q.top - c.top, w: q.width, h: q.height });
      const bar = h.querySelector("[data-mark] span[aria-hidden]") as HTMLElement | null;
      setLay({ text: rel(h.getBoundingClientRect()), bar: bar ? rel(bar.getBoundingClientRect()) : FULL });
    });
  }, []);

  const longest = Math.max(...cut.lines.map((l) => l.map((w) => w.w).join(" ").length));
  const size = Math.min(112, Math.floor(900 / (longest * 0.5)));
  const marks = cut.lines.flat().filter((w) => cut.mark.includes(w.w));

  // ---- the film underneath ----
  const k = cut.in.kind, ko = cut.out.kind;
  let base: CSSProperties | null = null;
  if (t < outStart) {
    if (k === "yellow-to-highlight" || pin >= 1) base = null; // covered: the frame before is full yellow / the card
    else base = { opacity: 1 - pin, transform: `translate3d(0, ${(-40 * pin).toFixed(2)}px, 0) scale(${(1 + 0.05 * pin).toFixed(4)})`, filter: blur(6 * pin), transformOrigin: "50% 40%" };
  } else if (ko === "rise") {
    base = { opacity: pout, transform: `translate3d(0, ${(60 * (1 - pout)).toFixed(2)}px, 0) scale(${(0.97 + 0.03 * pout).toFixed(4)})`, filter: blur(6 * (1 - pout)), transformOrigin: "50% 40%" };
  } else {
    const q = prog(t, outStart + TRANS * 0.35, TRANS * 0.65, EASE.out);
    base = { opacity: q, transform: `scale(${(1.015 - 0.015 * q).toFixed(4)})`, transformOrigin: "50% 40%" };
  }
  const showBase = base !== null && (base.opacity as number) > 0.001;

  // ---- the card's ground ----
  let ground: React.ReactNode = null;
  if (t < outStart) {
    if (k === "expand") {
      const r = lerpRect(cut.in.from, FULL, pin);
      ground = <div style={{ ...box(r), background: `rgba(253,253,253,${Math.min(1, pin * 2.5).toFixed(3)})`, border: `1.5px solid rgba(0,0,0,${(0.08 * (1 - pin)).toFixed(3)})`, boxShadow: `0 30px 80px rgba(0,0,0,${(0.06 * (1 - pin)).toFixed(3)})` }} />;
    } else if (k === "burst") {
      ground = <BurstDisc t={t} start={inStart} dur={TRANS} />;
    } else {
      ground = <div className="absolute inset-0" style={{ background: GROUND, opacity: k === "headline" ? pin : 1 }} />;
    }
  } else if (ko === "rise") {
    ground = <div className="absolute inset-0" style={{ background: GROUND, opacity: 1 - pout }} />;
  } else {
    const r = lerpRect(FULL, cut.out.to, pout);
    const fill = 1 - prog(t, outStart + TRANS * 0.35, TRANS * 0.65, EASE.out);
    ground = <div style={{ ...box(r), background: `rgba(253,253,253,${fill.toFixed(3)})`, border: `1.5px solid rgba(0,0,0,${(0.08 * pout * fill).toFixed(3)})` }} />;
  }

  // ---- the words ----
  const leaving = t >= outStart;
  const group: CSSProperties = leaving
    ? ko === "rise"
      ? { opacity: 1 - pout, transform: `translate3d(0, ${(-60 * pout).toFixed(2)}px, 0)`, filter: blur(6 * pout) }
      : { opacity: 1 - prog(t, outStart, TRANS * 0.6, EASE.in), transform: `translate3d(0, ${(-30 * pout).toFixed(2)}px, 0) scale(${(1 - 0.04 * pout).toFixed(4)})`, filter: blur(4 * pout) }
    : {};
  // Headline in: the UI's own headline grows from its place in the UI into the card's line.
  if (k === "headline" && lay && !leaving) {
    const from = cut.in.from, s = lerp(from.w / lay.text.w, 1, pin);
    const s0 = from.w / lay.text.w; // the card line, scaled down to the UI headline's width, sitting on it
    group.transform = `translate3d(${lerp(from.x - lay.text.x, 0, pin).toFixed(2)}px, ${lerp(from.y + (from.h - lay.text.h * s0) / 2 - lay.text.y, 0, pin).toFixed(2)}px, 0) scale(${s.toFixed(4)})`;
    group.transformOrigin = "0 0";
    group.opacity = prog(t, inStart, TRANS * 0.35); // crossfades with the UI headline it grows out of
  }
  const headlineShared = k === "headline";

  const words = (measure: boolean) => cut.lines.map((line, li) => (
    <span key={li} className="block whitespace-nowrap">
      {line.map((wd, wi) => {
        const mi = marks.indexOf(wd);
        const sweepDur = mi >= 0 ? Math.max(220, Math.min(450, ((marks[mi + 1]?.at ?? wd.at + 0.35) - wd.at) * 1000)) : 0;
        const inner = mi >= 0
          ? <Highlight t={measure ? 1e9 : t} start={ms(wd.at)} dur={sweepDur} radius={4} inset={`0.52em ${mi < marks.length - 1 ? "-0.34em" : "-0.08em"} 0.1em -0.08em`}>{wd.w}</Highlight>
          : wd.w;
        const style = measure || headlineShared ? {} : rise(t, ms(wd.at) - 60, { dur: 450, y: 40, blur: 8 });
        return <span key={wi} className="inline-block" {...(mi === 0 ? { "data-mark": "" } : {})} style={{ ...style, marginRight: wi < line.length - 1 ? "0.26em" : 0 }}>{inner}</span>;
      })}
    </span>
  ));
  const h1 = "text-center font-bold text-ink";
  const type: CSSProperties = { fontSize: size, lineHeight: 1.08, letterSpacing: "-0.035em" };
  const cardOn = t >= inStart && pout < 1;

  // ---- transition overlays ----
  let overlay: React.ReactNode = null;
  if (k === "yellow-to-highlight" && lay) {
    // Full-frame yellow (the edit's ripple) collapses into the first highlighted word's bar.
    const target: Rect = { x: lay.bar.x, y: lay.bar.y, w: lay.bar.h * 0.9, h: lay.bar.h, r: 4 };
    const r = lerpRect(FULL, target, pin);
    const sweep = prog(t, ms(marks[0]!.at), 160);
    // Starts on the edit's own yellow (its ripple, as the edit's colour pipeline left it: #F4B901 here
    // encodes to the edit's 240,183,0) and becomes Epicenter Yellow as it lands, so the cut has no colour step.
    const c = (a: number, b: number) => Math.round(lerp(a, b, pin));
    if (sweep < 1) overlay = <div style={{ ...box(r), background: `rgb(${c(0xf4, 0xed)}, ${c(0xb9, 0xc0)}, ${c(0x01, 0x01)})`, opacity: 1 - sweep }} />;
  }
  if (k === "burst" && t < ms(cut.inAt) + 120) overlay = <BurstRays t={t} start={inStart} dur={TRANS} />;

  return (
    <>
      {showBase ? <div className="absolute inset-0" style={base!}><Sequence t={film} parts={PARTS} /></div> : null}
      {ground}
      {cardOn ? (
        <div className="absolute inset-0 grid place-items-center px-[90px]">
          <h1 className={h1} style={{ ...type, ...group }}>{words(false)}</h1>
        </div>
      ) : null}
      {overlay}
      {/* Untransformed copy for measuring (never visible) */}
      <div aria-hidden className="pointer-events-none absolute inset-0 grid place-items-center px-[90px]" style={{ visibility: "hidden" }}>
        <h1 ref={ghost} className={h1} style={type}>{words(true)}</h1>
      </div>
    </>
  );
}

/** Brand transition, part 1: a white disc opens from the centre, past the corners. */
export function BurstDisc({ t, start, dur }: { t: number; start: number; dur: number }) {
  const d = lerp(0, 2300, prog(t, start + dur * 0.15, dur * 0.85, EASE.inOut));
  return <div style={{ position: "absolute", left: W / 2 - d / 2, top: H / 2 - d / 2, width: d, height: d, borderRadius: "50%", background: GROUND }} />;
}
/** Brand transition, part 2: the mark's rays sweep out from the centre ahead of the disc, then clear. */
export function BurstRays({ t, start, dur }: { t: number; start: number; dur: number }) {
  const p = prog(t, start, dur + 120, EASE.out);
  if (p <= 0 || p >= 1) return null;
  const size = lerp(260, 2600, p);
  return <EpicenterMark size={size} grow={lerp(0.35, 1, p)} spin={lerp(0, 16, p)} opacity={Math.sin(Math.PI * Math.min(1, p * 1.1)) * 0.95} style={{ position: "absolute", left: W / 2 - size / 2, top: H / 2 - size / 2 }} />;
}
/** The burst wipe alone (alpha render), for cutting from footage to white: lands fully white at the end. */
export function BurstWipeScene() {
  const dur = Math.round((END_WIPE.end - END_WIPE.start) * 1000);
  // +300 ms of white after the wipe lands: a tail for the encoder, never used in the cut.
  return <FilmScene duration={dur + 300}>{(t) => <><BurstDisc t={t} start={0} dur={dur} /><BurstRays t={t} start={0} dur={dur - 120} /></>}</FilmScene>;
}
