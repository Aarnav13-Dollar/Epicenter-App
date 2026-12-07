"use client";
// dd-04-ticker: EVIDENCE, ticker. "PAIN 01" eyebrow. The PO's copy change: 200–300 students for the
// whole counselling team, never "per counsellor". Two odometer groups of three windows, joined by an
// en dash. The first group rolls 000 → 200 and lands on the spoken "200" (+2 frames); the second
// rolls 000 → 300 and lands on "300" (+2 frames). Each group's ones window flashes yellow as it lands
// (soft ticks on both landings at assembly). Caption, on the voice (take 3): "students for one
// counselling team." on "students", "Notes on paper." on "notes"; then "Students repeat their story,
// every single meeting." on "so". Every digit is a pure function of t (each column scrolls a 0–9
// strip by its continuous value).
import { FilmScene } from "@/components/film/timeline";
import { EASE, bezier, lerp, prog, rise } from "@/components/film/motion";
import { DepthDrift, H, W, YELLOW } from "@/components/film/dd/shared";
import { vo } from "@/components/film/dd/vo";
import { SYNC, land } from "../dd-03-turn-heard/words";

const V = vo("dd-04-ticker");
export const DURATION = V.duration;
const ROLL_MS = 900;
const T = {
  eyebrow: 150, windows: 200,
  land1: V.word("200") + SYNC, land2: V.word("300") + SYNC,
  caption: V.word("students"), notes: V.word("notes"), sub: V.word("so"),
};
const ROLL = bezier(0.15, 0.75, 0.2, 1); // fast, then a long settle, never overshooting

export function Dd04TickerScene() { return <FilmScene duration={DURATION} width={W} height={H}>{(t) => <Frame t={t} />}</FilmScene>; }

const DIGIT_H = 250, WIN_W = 190, GAP = 26, DASH_W = 150;
function Column({ value, flash, motion }: { value: number; flash: number; motion: number }) {
  const pos = ((value % 10) + 10) % 10;
  return (
    <div className="relative overflow-hidden rounded-xl border-[2px] border-ink bg-[#FDFDFD] shadow-[0_30px_80px_rgba(0,0,0,.05)]" style={{ width: WIN_W, height: DIGIT_H }}>
      <div aria-hidden className="absolute inset-0" style={{ background: YELLOW, opacity: flash }} />
      <div className="absolute inset-x-0 top-0 font-bold tabular-nums text-ink" style={{ transform: `translate3d(0, ${-pos * DIGIT_H}px, 0)`, filter: motion > 0.3 ? `blur(${Math.min(5, motion).toFixed(2)}px)` : undefined }}>
        {[0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 0].map((d, i) => <div key={i} className="grid place-items-center leading-none" style={{ height: DIGIT_H, fontSize: 208, letterSpacing: "-0.04em" }}>{d}</div>)}
      </div>
      <div aria-hidden className="pointer-events-none absolute inset-0" style={{ background: "linear-gradient(#FDFDFD 0%, rgba(253,253,253,0) 22%, rgba(253,253,253,0) 78%, #FDFDFD 100%)", opacity: 0.85 }} />
    </div>
  );
}

// Group 1 rolls for ROLL_MS into its landing; group 2 starts only as group 1 lands ("first to 200,
// then to 300"), so its roll is the gap between the two words (at least 450 ms).
const rollStart = (land: number) => (land === T.land2 ? Math.min(T.land1, T.land2 - 450) : land - ROLL_MS);
const valueOf = (t: number, to: number, land: number) => to * ROLL(Math.min(1, Math.max(0, (t - rollStart(land)) / (land - rollStart(land)))));
const flashAt = (t: number, land: number) => (t < land ? 0 : t < land + 200 ? prog(t, land, 200, EASE.out) : lerp(1, 0, prog(t, land + 200, 900, EASE.inOut)));
function Group({ t, to, land }: { t: number; to: number; land: number }) {
  const v = valueOf(t, to, land);
  const speed = (div: number) => (Math.abs(valueOf(t + 8, to, land) - valueOf(t - 8, to, land)) / div / 16) * DIGIT_H * 0.06;
  return (
    <div className="flex" style={{ gap: GAP }}>
      <Column value={Math.floor(v / 100) + Math.max(0, (v % 100) - 99)} flash={0} motion={speed(100)} />
      <Column value={Math.floor(v / 10) + Math.max(0, (v % 10) - 9)} flash={0} motion={speed(10)} />
      <Column value={v} flash={flashAt(t, land)} motion={speed(1)} />
    </div>
  );
}

export function Frame({ t }: { t: number }) {
  const total = 2 * (3 * WIN_W + 2 * GAP) + DASH_W;
  return (
    <DepthDrift t={t} duration={DURATION}>
      <p className="absolute font-bold uppercase text-ink" style={{ left: 160, top: 120, fontSize: 24, letterSpacing: "0.16em", ...rise(t, T.eyebrow, { y: 12, blur: 0, dur: 500 }) }}>Pain 01</p>
      <div className="absolute flex items-center" style={{ left: (W - total) / 2, top: 210, ...rise(t, T.windows, { y: 40, blur: 8, dur: 800 }) }}>
        <Group t={t} to={200} land={T.land1} />
        <div className="grid place-items-center" style={{ width: DASH_W, height: DIGIT_H }}>
          <span className="block rounded-full bg-ink" style={{ width: 72, height: 14 }} />
        </div>
        <Group t={t} to={300} land={T.land2} />
      </div>
      <div className="absolute text-ink" style={{ left: 160, top: 580 }}>
        <p className="font-bold" style={{ fontSize: 72, letterSpacing: "-0.025em", lineHeight: 1.1 }}>
          <span className="inline-block" style={land(t, T.caption, { dur: 450, y: 28 })}>students for one counselling team.</span>
        </p>
        <p className="font-bold" style={{ fontSize: 72, letterSpacing: "-0.025em", lineHeight: 1.1 }}>
          <span className="inline-block" style={land(t, T.notes, { dur: 450, y: 28 })}>Notes on paper.</span>
        </p>
        <div style={land(t, T.sub, { dur: 450, y: 22 })}><p className="mt-6 font-medium" style={{ fontSize: 46, letterSpacing: "-0.01em", opacity: 0.6 }}>Students repeat their story, every single meeting.</p></div>
      </div>
    </DepthDrift>
  );
}
