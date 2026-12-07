"use client";
// dd-07-thread: EVIDENCE, email thread. "PAIN 04" eyebrow. A generic thread (THREAD, dd/shared: no
// real names or addresses) scrolls up slowly and endlessly behind, muted; it eases to rest a second
// before the end so the hold is still. "Parents left guessing." lands at the bottom on "parents" (word + 2 frames);
// the sub-line (the storyboard card's own thread text) lands on "emails". Scene 15 collapses this
// same THREAD into the four parent tiles.
import { Paperclip } from "lucide-react";
import { FilmScene } from "@/components/film/timeline";
import { prog, rise } from "@/components/film/motion";
import { DepthDrift, H, THREAD, W } from "@/components/film/dd/shared";
import { vo } from "@/components/film/dd/vo";
import { land } from "../dd-03-turn-heard/words";

const V = vo("dd-07-thread");
export const DURATION = V.duration;
const T = { eyebrow: 150, headline: V.word("parents"), sub: V.word("emails"), stop: DURATION - 750 };
const ROW_H = 148, SPEED = 0.07; // px per ms

export function Dd07ThreadScene() { return <FilmScene duration={DURATION} width={W} height={H}>{(t) => <Frame t={t} />}</FilmScene>; }

/** Scroll offset: constant speed, easing to rest over the last 900 ms before T.stop. */
function scroll(t: number) {
  const ease = 900;
  if (t <= T.stop - ease) return t * SPEED;
  const u = Math.min(1, (t - (T.stop - ease)) / ease);
  return (T.stop - ease) * SPEED + SPEED * ease * (u - (u * u) / 2); // velocity → 0 linearly
}

export function Frame({ t }: { t: number }) {
  const off = scroll(t);
  const first = Math.floor(off / ROW_H) - 1;
  const rows = Array.from({ length: 10 }, (_, k) => first + k);
  return (
    <DepthDrift t={t} duration={DURATION}>
      {/* Thread, behind */}
      <div className="absolute" style={{ left: 360, width: 1200, top: 0, bottom: 0, opacity: 0.42 * prog(t, 0, 500) }}>
        {rows.map((n) => {
          const m = THREAD[((n % THREAD.length) + THREAD.length) % THREAD.length]!;
          return (
            <div key={n} className="absolute inset-x-0 flex items-center gap-6 rounded-xl border border-black/[0.08] bg-[#FDFDFD] px-8 shadow-[0_8px_30px_rgba(0,0,0,.06)]" style={{ top: n * ROW_H - off + 40, height: ROW_H - 22 }}>
              <span className="grid size-14 shrink-0 place-items-center rounded-full border border-black/15 text-lg font-bold text-ink">{m.from.split(" ").map((w) => w[0]).join("")}</span>
              <div className="min-w-0 flex-1">
                <div className="flex items-baseline justify-between gap-4"><p className="truncate text-[26px] font-bold text-ink">{m.subject}</p><p className="shrink-0 text-lg text-ink/50">{m.from}</p></div>
                <p className="mt-1 truncate text-xl text-ink/60">{m.preview}</p>
              </div>
              {n % 2 === 0 ? <span className="flex shrink-0 items-center gap-2 rounded-full border border-black/15 px-4 py-1.5 text-lg text-ink"><Paperclip className="size-5" aria-hidden />FINAL.xlsx</span> : null}
            </div>
          );
        })}
      </div>
      {/* Paper fade so the headline reads */}
      <div aria-hidden className="absolute inset-0" style={{ background: "linear-gradient(rgba(253,253,253,1) 0%, rgba(253,253,253,0) 22%, rgba(253,253,253,0) 45%, rgba(253,253,253,.96) 70%, #FDFDFD 100%)" }} />
      <p className="absolute font-bold uppercase text-ink" style={{ left: 160, top: 120, fontSize: 24, letterSpacing: "0.16em", ...rise(t, T.eyebrow, { y: 12, blur: 0, dur: 500 }) }}>Pain 04</p>
      <div className="absolute" style={{ left: 160, bottom: 130 }}>
        <p className="font-bold text-ink" style={{ fontSize: 128, letterSpacing: "-0.04em", lineHeight: 1, ...land(t, T.headline, { dur: 550, y: 44, blur: 10 }) }}>Parents left guessing.</p>
        <div style={land(t, T.sub, { dur: 450, y: 20, blur: 6 })}>
          <p className="mt-7 flex items-center gap-4 font-medium text-ink" style={{ fontSize: 38, opacity: 0.6 }}>Re: Re: Fwd: Term 2 update, shortlist v4 (final) <span className="flex items-center gap-2 rounded-full border border-black/25 px-4 py-1 text-[30px]"><Paperclip className="size-7" aria-hidden />FINAL.xlsx</span></p>
        </div>
      </div>
    </DepthDrift>
  );
}
