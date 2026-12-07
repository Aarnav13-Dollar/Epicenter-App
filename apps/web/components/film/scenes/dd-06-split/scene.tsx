"use client";
// dd-06-split: EVIDENCE, split, cut on voice. "PAIN 03" eyebrow. Left: "WHAT TESTS MEASURE" and
// "Interest", landing on "interest". A hairline divider draws down the middle. Right: "WHAT THEY
// MISS"; each of Grades, Goals, Family context and Careers that fit Indians writes in on its word and
// a strike line draws through it starting exactly 2 frames (67 ms) after that word begins.
import { FilmScene } from "@/components/film/timeline";
import { EASE, prog, rise } from "@/components/film/motion";
import { DepthDrift, H, W } from "@/components/film/dd/shared";
import { vo } from "@/components/film/dd/vo";

const V = vo("dd-06-split");
export const DURATION = V.duration;
const STRIKE_DELAY = 67; // 2 frames at 30 fps
const ITEMS = [
  { label: "Grades", at: V.word("grades") },
  { label: "Goals", at: V.word("goals") },
  { label: "Family context", at: V.word("family context") },
  { label: "Careers that fit Indians", at: V.word("careers") },
];
const T = { eyebrow: 150, labels: 250, divider: 300, interest: V.word("interest") - 80 };

export function Dd06SplitScene() { return <FilmScene duration={DURATION} width={W} height={H}>{(t) => <Frame t={t} />}</FilmScene>; }

const EYE = "font-bold uppercase text-ink";
export function Frame({ t }: { t: number }) {
  return (
    <DepthDrift t={t} duration={DURATION}>
      <p className={`absolute ${EYE}`} style={{ left: 160, top: 120, fontSize: 24, letterSpacing: "0.16em", ...rise(t, T.eyebrow, { y: 12, blur: 0, dur: 500 }) }}>Pain 03</p>
      {/* Left half */}
      <div className="absolute" style={{ left: 160, top: 330, width: 620 }}>
        <p className={EYE} style={{ fontSize: 22, letterSpacing: "0.14em", opacity: 0.55, ...rise(t, T.labels, { y: 12, blur: 0, dur: 500 }) }}>What tests measure</p>
        <p className="mt-6 font-bold text-ink" style={{ fontSize: 150, letterSpacing: "-0.04em", lineHeight: 1, ...rise(t, T.interest, { dur: 700, y: 50, blur: 10 }) }}>Interest</p>
      </div>
      {/* Divider */}
      <div className="absolute bg-ink" style={{ left: 870, top: 310, width: 1.5, height: 560, opacity: 0.25, transformOrigin: "50% 0", transform: `scaleY(${prog(t, T.divider, 900, EASE.draw)})` }} />
      {/* Right half */}
      <div className="absolute" style={{ left: 960, top: 330, width: 860 }}>
        <p className={EYE} style={{ fontSize: 22, letterSpacing: "0.14em", opacity: 0.55, ...rise(t, T.labels + 120, { y: 12, blur: 0, dur: 500 }) }}>What they miss</p>
        <ul className="mt-8 flex flex-col" style={{ gap: 26 }}>
          {ITEMS.map((it) => {
            const s = prog(t, it.at + STRIKE_DELAY, 340, EASE.inOut);
            return (
              <li key={it.label} className="relative self-start font-bold text-ink" style={{ fontSize: 64, letterSpacing: "-0.025em", lineHeight: 1.05, whiteSpace: "nowrap", ...rise(t, it.at - 140, { dur: 380, y: 22, blur: 6 }) }}>
                {it.label}
                <span aria-hidden className="absolute bg-ink" style={{ left: -8, right: -8, top: "54%", height: 6, borderRadius: 3, transformOrigin: "0 50%", transform: `scaleX(${s})` }} />
              </li>
            );
          })}
        </ul>
      </div>
    </DepthDrift>
  );
}
