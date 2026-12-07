"use client";
// 03-compass: who you are. Look: film-out/reference/student-compass-phone.png.
// Markup is CompassScores (components/compass/compass-scores.tsx) and Portrait
// (components/compass/portrait.tsx), class for class, so each bar, count and sentence can be timed.
// The yellow marker that sweeps on is the app's own: Portrait marks every "told" sentence (what he
// said) with it, and leaves measured "suggest" sentences plain. The film never marks anything the
// app doesn't.
import { Card, CardDescription, CardHeader, CardTitle } from "@epicenter/ui";
import { FilmScene, PhoneSurface, framed, type Box } from "@/components/film/timeline";
import { EASE, countUp, lerp, prog, rise, tween } from "@/components/film/motion";
import { INTERESTS, INTEREST_MAX, REASONING, THRIVE, WHO, type Sentence } from "./data";

export const DURATION = 4800;
const T = { scores: 0, bars: 300, tiles: 700, aside: 1900, portrait: 2050, words: 2350 };
const S = 2.2;

export function CompassScene() { return <FilmScene duration={DURATION}>{(t) => <Frame t={t} />}</FilmScene>; }

function FrameInner({ t }: { t: number }) {
  // Scores slide aside to the left as the portrait arrives from the right.
  const aside = prog(t, T.aside, 750, EASE.inOut);
  const enter = prog(t, T.portrait, 850, EASE.out);
  return (
    <>
      <PhoneSurface x={64 - 24 * S + lerp(0, -900, aside)} y={250} scale={S} style={{ opacity: 1 - aside * 0.9, filter: aside > 0 && aside < 1 ? `blur(${(Math.sin(aside * Math.PI) * 3).toFixed(2)}px)` : undefined }}>
        <div className="flex flex-col gap-4 px-6">
          <div style={rise(t, T.scores)}>
            <Card>
              <CardHeader><CardTitle>Interest scores</CardTitle><CardDescription>Activities chosen out of {INTEREST_MAX}.</CardDescription></CardHeader>
              <ul className="flex flex-col gap-2">{INTERESTS.map(([l, v], i) => {
                const start = T.bars + i * 80;
                return (
                  <li key={l} className="grid grid-cols-[104px_1fr_24px] items-center gap-3 text-sm">
                    <span className="text-ink-secondary">{l}</span>
                    <span className="h-2 overflow-hidden rounded-pill bg-surface-muted"><span className="block h-full rounded-pill bg-yellow" style={{ width: `${(v / INTEREST_MAX) * 100 * prog(t, start, 1000, EASE.draw)}%` }} /></span>
                    <span className="text-right font-semibold tabular-nums">{countUp(t, start, v)}</span>
                  </li>
                );
              })}</ul>
            </Card>
          </div>
          <div style={rise(t, T.tiles - 200)}>
            <Card>
              <CardHeader><CardTitle>Reasoning scores</CardTitle><CardDescription>Right answers in each area. Compare them only with each other.</CardDescription></CardHeader>
              <dl className="grid grid-cols-2 gap-3">{REASONING.map(([l, v, max], i) => (
                <div key={l} className="rounded-md bg-surface-subtle p-3"><dt className="text-xs text-ink-secondary">{l}</dt><dd className="text-lg font-bold text-ink">{countUp(t, T.tiles + i * 80, v, 800)} of {max}</dd></div>
              ))}</dl>
            </Card>
          </div>
        </div>
      </PhoneSurface>

      {t >= T.portrait ? (
        <PhoneSurface x={64 - 24 * S + lerp(700, 0, enter)} y={tween(t, T.portrait, 1400, 200, 100, EASE.inOut)} scale={S} style={{ opacity: Math.min(1, enter * 1.5) }}>
          <div className="px-6">
            <Card className="p-7">
              <CardTitle className="text-xl">Who you are</CardTitle>
              <CardDescription className="mt-1">Written from your own answers and results, and reviewed by your counsellor.</CardDescription>
              <div className="mt-5 flex flex-col gap-5">
                <Part t={t} name="Who you are" xs={WHO} start={T.words} />
                <Part t={t} name="Where you'd thrive" xs={THRIVE} start={T.words + WHO.length * 380} />
              </div>
            </Card>
          </div>
        </PhoneSurface>
      ) : null}
    </>
  );
}

/** One Portrait paragraph: sentences fade in one by one; "told" ones get the app's marker swept on. */
function Part({ t, name, xs, start }: { t: number; name: string; xs: Sentence[]; start: number }) {
  return (
    <div style={{ opacity: prog(t, start - 200, 300) }}>
      <h3 className="text-sm font-semibold text-ink-secondary">{name}</h3>
      <p className="mt-1.5 text-[17px] leading-[1.75] text-ink">{xs.map((s, i) => {
        const at = start + i * 380;
        const mark = prog(t, at + 220, 560, EASE.inOut);
        return (
          <span key={i} style={{ opacity: prog(t, at, 380), filter: t < at + 380 ? `blur(${lerp(4, 0, prog(t, at, 380))}px)` : undefined }}>
            <span style={s.kind === "told" ? { backgroundImage: "linear-gradient(transparent 62%, #FFF0A8 62%)", backgroundRepeat: "no-repeat", backgroundSize: `${mark * 100}% 100%`, boxDecorationBreak: "clone", WebkitBoxDecorationBreak: "clone" } : undefined}>{s.text}</span>{" "}
          </span>
        );
      })}</p>
    </div>
  );
}

/** Content box in layout coordinates: centred and scaled to fill the frame (timeline.tsx Reframe). */
export const BOX: Box = { x0: 64, x1: 816, y0: 110, y1: 1564 };
export const Frame = framed(FrameInner, BOX);
