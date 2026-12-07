"use client";
// type-cards: full-screen Satoshi typography cards. White ground, black type, word-by-word kinetic
// entrance (each word rises, fades and de-blurs, overlapping), then one yellow highlighter sweep
// under the key words, then a still hold for the cut. Copy from the PO's brief.
import { FilmScene } from "@/components/film/timeline";
import { Highlight } from "@/components/film/fx";
import { rise } from "@/components/film/motion";

export const DURATION = 3400;
const T = { first: 150, word: 110, sweepAfter: 250, still: 2400 } as const;

export type Card = { id: string; lines: string[]; mark: string[] };
export const CARDS: Card[] = [
  { id: "type-01", lines: ["A failure of tools,", "not care."], mark: ["not", "care."] },
  { id: "type-02", lines: ["Every student.", "Remembered."], mark: ["Remembered."] },
  { id: "type-03", lines: ["Not just what you like.", "What you’re great at."], mark: ["great", "at."] },
  { id: "type-04", lines: ["Built for the IB."], mark: ["the", "IB."] },
  { id: "type-05", lines: ["AI drafts.", "Counsellors decide."], mark: ["Counsellors", "decide."] },
];

export function TypeCardScene({ id }: { id: string }) {
  const card = CARDS.find((c) => c.id === id)!;
  return <FilmScene duration={DURATION}>{(t) => <Frame t={t} card={card} />}</FilmScene>;
}

export function Frame({ t, card }: { t: number; card: Card }) {
  const words = card.lines.flatMap((l, li) => l.split(" ").map((w) => ({ w, li })));
  const lastIn = T.first + (words.length - 1) * T.word + 700;
  const sweep = lastIn + T.sweepAfter;
  let k = 0;
  // Sized so the longest line fits 900px on one line (Satoshi Bold ≈ 0.5em per character).
  const size = Math.min(112, Math.floor(900 / (Math.max(...card.lines.map((l) => l.length)) * 0.5)));
  return (
    <div className="absolute inset-0 grid place-items-center px-[90px]">
      <h1 className="text-center font-bold text-ink" style={{ fontSize: size, lineHeight: 1.08, letterSpacing: "-0.035em" }}>
        {card.lines.map((line, li) => (
          <span key={li} className="block">
            {line.split(" ").map((w, wi) => {
              const at = T.first + k++ * T.word;
              const marked = card.mark.includes(w) && li === words.filter((x) => card.mark.includes(x.w)).at(-1)!.li;
              const inner = marked ? <Highlight t={t} start={sweep + card.mark.indexOf(w) * 300} dur={460} inset={`0.52em ${card.mark.indexOf(w) < card.mark.length - 1 ? "-0.34em" : "-0.08em"} 0.1em -0.08em`} radius={4}>{w}</Highlight> : w;
              return <span key={wi} className="inline-block" style={{ ...rise(t, at, { dur: 700, y: 46, blur: 8 }), marginRight: wi < line.split(" ").length - 1 ? "0.26em" : 0 }}>{inner}</span>;
            })}
          </span>
        ))}
      </h1>
    </div>
  );
}
