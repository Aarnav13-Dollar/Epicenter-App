"use client";
// dd-04-ticker: EVIDENCE, ticker. "PAIN 01" eyebrow. Three odometer digit windows roll from 000 to
// 300: the roll starts on "two" (of "two to three hundred"), fast first and easing to a stop exactly
// as "hundred" ends; the last window flashes yellow as it lands (the soft tick SFX is placed on the
// same beat at assembly). Caption bottom-left on "notes on paper"; second line on "every" (of
// "every single meeting"). Every digit position is a pure function of t: each column scrolls a
// 0–9 strip by its continuous value, so the ones column really passes through 300 digits.
import { FilmScene } from "@/components/film/timeline";
import { EASE, bezier, lerp, prog, rise } from "@/components/film/motion";
import { DepthDrift, H, W, YELLOW } from "@/components/film/dd/shared";
import { vo } from "@/components/film/dd/vo";

const V = vo("dd-04-ticker");
export const DURATION = V.duration;
const T = { eyebrow: 150, windows: 250, roll: V.word("two"), land: V.wordEnd("hundred"), caption: V.word("notes on paper") - 60, caption2: V.word("every") - 60 };
/** Fast then a long settle into 300: steeper start than EASE.out so the numbers blur, never overshooting. */
const ROLL = bezier(0.15, 0.75, 0.2, 1);

export function Dd04TickerScene() { return <FilmScene duration={DURATION} width={W} height={H}>{(t) => <Frame t={t} />}</FilmScene>; }

const DIGIT_H = 300, WIN_W = 230, GAP = 36;
function Column({ value, flash, motion }: { value: number; flash: number; motion: number }) {
  const pos = ((value % 10) + 10) % 10; // 0..10, continuous
  return (
    <div className="relative overflow-hidden rounded-xl border-[2px] border-ink bg-[#FDFDFD] shadow-[0_30px_80px_rgba(0,0,0,.05)]" style={{ width: WIN_W, height: DIGIT_H }}>
      <div aria-hidden className="absolute inset-0" style={{ background: YELLOW, opacity: flash }} />
      <div className="absolute inset-x-0 top-0 font-bold tabular-nums text-ink" style={{ transform: `translate3d(0, ${-pos * DIGIT_H}px, 0)`, filter: motion > 0.3 ? `blur(${Math.min(5, motion).toFixed(2)}px)` : undefined }}>
        {[0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 0].map((d, i) => <div key={i} className="grid place-items-center leading-none" style={{ height: DIGIT_H, fontSize: 250, letterSpacing: "-0.04em" }}>{d}</div>)}
      </div>
      <div aria-hidden className="pointer-events-none absolute inset-0" style={{ background: "linear-gradient(#FDFDFD 0%, rgba(253,253,253,0) 22%, rgba(253,253,253,0) 78%, #FDFDFD 100%)", opacity: 0.85 }} />
    </div>
  );
}

const valueAt = (t: number) => 300 * ROLL(Math.min(1, Math.max(0, (t - T.roll) / (T.land - T.roll))));
export function Frame({ t }: { t: number }) {
  const v = valueAt(t);
  // Per-column speed (digits per ms × 1000) drives a little extra blur on the fast columns.
  const speed = (div: number) => (Math.abs(valueAt(t + 8) - valueAt(t - 8)) / div / 16) * DIGIT_H * 0.06;
  const flash = t < T.land ? 0 : t < T.land + 200 ? prog(t, T.land, 200, EASE.out) : lerp(1, 0.0, prog(t, T.land + 200, 900, EASE.inOut));
  const total = 3 * WIN_W + 2 * GAP;
  return (
    <DepthDrift t={t} duration={DURATION}>
      <p className="absolute font-bold uppercase text-ink" style={{ left: 160, top: 120, fontSize: 24, letterSpacing: "0.16em", ...rise(t, T.eyebrow, { y: 12, blur: 0, dur: 500 }) }}>Pain 01</p>
      <div className="absolute flex" style={{ left: (W - total) / 2, top: 230, gap: GAP, ...rise(t, T.windows, { y: 40, blur: 8, dur: 800 }) }}>
        <Column value={Math.floor(v / 100) + Math.max(0, (v % 100) - 99)} flash={0} motion={speed(100)} />
        <Column value={Math.floor(v / 10) + Math.max(0, (v % 10) - 9)} flash={0} motion={speed(10)} />
        <Column value={v} flash={flash} motion={speed(1)} />
      </div>
      <div className="absolute text-ink" style={{ left: 160, top: 690 }}>
        <p className="font-bold" style={{ fontSize: 72, letterSpacing: "-0.025em", lineHeight: 1.1, ...rise(t, T.caption, { dur: 600, y: 30, blur: 6 }) }}>students per counsellor. Notes on paper.</p>
        <div style={rise(t, T.caption2, { dur: 600, y: 24, blur: 6 })}><p className="mt-5 font-medium" style={{ fontSize: 48, letterSpacing: "-0.01em", opacity: 0.6 }}>Every meeting starts from zero.</p></div>
      </div>
    </DepthDrift>
  );
}
