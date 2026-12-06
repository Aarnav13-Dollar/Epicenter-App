"use client";
// wide-frame: the 16:9 (1920×1080) projector template for the management presentation. The vertical
// film plays in a centred 9:16 window (607.5 × 1080), softly shadowed onto Epicenter-yellow side
// panels: the wordmark on the left, the beat's headline on the right.
//   ?beat=<scene id>  picks the headline (data.ts; default 02-voice-notes)
//   ?alpha=1          the centre window is transparent: the editor drops each clip behind it
//   (normal render)   the centre window is a clean paper (#FDFDFD) placeholder
// Logo on yellow: the primary mark's gradient (#B38F00 → #EDC001 → #F5D96A) disappears on a #EDC001
// ground, and the logo rules forbid the primary on mid-tone grounds or recolouring it, so the panel
// carries the wordmark alone in ink, set exactly as epicenter-lockup.svg / Lockup sets it.
// The headline's highlighter is paper (#FDFDFD) here: a yellow bar would vanish on the yellow panel.
import { useSyncExternalStore } from "react";
import { FilmScene } from "@/components/film/timeline";
import { DUR, EASE, prog, rise } from "@/components/film/motion";
import { DEFAULT_BEAT, HEADLINES, type Headline } from "./data";

export const DURATION = 5000;
// Beats (ms). Still from ~1700; the rest is the hold (hero 4600).
const T = { window: 0, word: 120, headline: 380, highlight: 1000 } as const;
const W = 1920, H = 1080;
const WIN_W = (H * 9) / 16; // 607.5
const WIN_X = (W - WIN_W) / 2; // 656.25
const PANEL = WIN_X; // each side panel's width
const PAD = 80;
const FONT = "var(--font-satoshi), Satoshi, Arial, sans-serif";

const noop = () => () => {};
const readBeat = () => new URLSearchParams(location.search).get("beat") ?? DEFAULT_BEAT;
const readAlpha = () => new URLSearchParams(location.search).has("alpha");

export function WideFrameScene() {
  const beat = useSyncExternalStore(noop, readBeat, () => DEFAULT_BEAT);
  const alpha = useSyncExternalStore(noop, readAlpha, () => false);
  const headline = HEADLINES[beat] ?? HEADLINES[DEFAULT_BEAT]!;
  return <FilmScene duration={DURATION} width={W} height={H}>{(t) => <Frame t={t} headline={headline} alpha={alpha} />}</FilmScene>;
}

function Frame({ t, headline, alpha }: { t: number; headline: Headline; alpha: boolean }) {
  const shadow = prog(t, T.window, DUR.move, EASE.out);
  return (
    <>
      {/* Side panels: flat Epicenter Yellow, opaque in every render. */}
      <div className="absolute inset-y-0 left-0 bg-yellow" style={{ width: PANEL }} />
      <div className="absolute inset-y-0 right-0 bg-yellow" style={{ width: PANEL }} />
      {/* The window: paper placeholder, or transparent in ?alpha=1 (the canvas is transparent there and
          this element only paints its outer shadow, which CSS clips to outside its box). */}
      <div aria-hidden className="absolute inset-y-0"
        style={{ background: alpha ? "transparent" : "#FDFDFD", left: WIN_X, width: WIN_W, boxShadow: `0 0 80px rgba(0,0,0,${(0.12 * shadow).toFixed(3)}), 0 0 24px rgba(0,0,0,${(0.06 * shadow).toFixed(3)})` }} />
      {/* Left panel: the wordmark, centred. */}
      <div className="absolute inset-y-0 left-0 grid place-items-center" style={{ width: PANEL }}>
        <div style={rise(t, T.word)}><Wordmark width={430} /></div>
      </div>
      {/* Right panel: the beat's headline, vertically centred, left-aligned. */}
      <div className="absolute inset-y-0 right-0 flex items-center" style={{ width: PANEL, paddingLeft: PAD, paddingRight: PAD }}>
        <h1 className="font-bold text-ink" style={{ fontSize: 68, lineHeight: 1.12, letterSpacing: "-0.025em", ...rise(t, T.headline) }}>
          <HeadlineText t={t} h={headline} />
        </h1>
      </div>
    </>
  );
}

/** The headline, with a paper highlighter sweeping behind each word of `key` in turn (70ms stagger). */
function HeadlineText({ t, h }: { t: number; h: Headline }) {
  const i = h.text.indexOf(h.key);
  if (i < 0) return <>{h.text}</>;
  const words = h.key.split(" ");
  return (
    <>
      {h.text.slice(0, i)}
      {words.map((w, k) => (
        <span key={k}>{k ? " " : null}<PaperHighlight p={prog(t, T.highlight + k * DUR.stagger, 520, EASE.inOut)}>{w}</PaperHighlight></span>
      ))}
      {h.text.slice(i + h.key.length)}
    </>
  );
}

/** fx.tsx Highlight's sweep (scaleX from the left, same inset and radius), in paper for a yellow ground. */
function PaperHighlight({ p, children }: { p: number; children: React.ReactNode }) {
  return (
    <span className="relative inline-block">
      <span aria-hidden className="absolute" style={{ inset: "0.08em -0.18em", borderRadius: 8, background: "#FDFDFD", transformOrigin: "0 50%", transform: `scaleX(${p})` }} />
      <span className="relative">{children}</span>
    </span>
  );
}

/** The lockup's wordmark alone ("Epicenter" / "EDUCATION"), same coordinates and type as Lockup. */
function Wordmark({ width }: { width: number }) {
  const vb = { x: 672, y: 270, w: 748, h: 228 }; // tight around the two text lines in lockup units
  return (
    <svg aria-label="Epicenter Education" viewBox={`${vb.x} ${vb.y} ${vb.w} ${vb.h}`} width={width} height={(width * vb.h) / vb.w} style={{ overflow: "visible" }}>
      <text x={680} y={405} fontFamily={FONT} fontWeight={700} fontSize={168} letterSpacing={-7} fill="#000">Epicenter</text>
      <text x={688} y={480} fontFamily={FONT} fontWeight={700} fontSize={44} letterSpacing={14} fill="#000">EDUCATION</text>
    </svg>
  );
}
