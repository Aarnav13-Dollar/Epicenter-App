"use client";
// dd-18-end-card: END CARD, no VO. Opens on exactly dd-17's last frame (17's Frame at its DURATION),
// then a 1.2 s crossfade (EASE.inOut, no pop) dissolves the yellow to white as the end card fades
// in over it: the real mark (brand/logo/epicenter-mark.svg, served unchanged by /film/asset, never
// redrawn), "Epicenter", "EDUCATION" and the tagline. The mark settles (0.95 → 1) and its rays turn
// 3° over the shot, easing to rest before the final still. Music resolves to silence at assembly.
import { FilmScene } from "@/components/film/timeline";
import { EASE, lerp, prog, rise } from "@/components/film/motion";
import { H, W, YELLOW } from "@/components/film/dd/shared";
import { vo } from "@/components/film/dd/vo";
import { DURATION as D17, Frame as Frame17 } from "../dd-17-turn-epicenter/scene";

const V = vo("dd-18-end-card");
export const DURATION = V.duration;
export const TAGLINE = ["Built by an Indus Student.", "For every Indus student."] as const;
const T = { fade: 0, fadeDur: 1200, card: 700, typeOut: 850, word: 800, edu: 1050, line1: 1400, line2: 1550, rest: DURATION - 700 };
const MARK = 300;

export function Dd18EndCardScene() { return <FilmScene duration={DURATION} width={W} height={H}>{(t) => <Frame t={t} />}</FilmScene>; }

export function Frame({ t }: { t: number }) {
  const x = prog(t, T.fade, T.fadeDur, EASE.inOut);
  const spin = 3 * prog(t, 0, T.rest, EASE.out);
  const settle = lerp(0.95, 1, prog(t, 0, 1800, EASE.out));
  const edu = prog(t, T.edu, 1000, EASE.out);
  return (
    <>
      {/* White underneath; 17's last frame dissolves off it over 1.2 s; the end card fades in once
          the yellow is mostly gone, so the two sets of type never double-expose.
          Type of 17 dissolves over 0.85 s; its yellow ground over the full 1.2 s. */}
      <div className="absolute inset-0 bg-[#FDFDFD]" />
      {x < 1 ? <div className="absolute inset-0" style={{ background: YELLOW, opacity: 1 - x }} /> : null}
      {t < T.typeOut ? <div className="absolute inset-0" style={{ opacity: 1 - prog(t, 0, T.typeOut, EASE.inOut) }}><Frame17 t={D17} /></div> : null}
      <div className="absolute inset-0" style={{ opacity: prog(t, T.card, 700, EASE.inOut) }}>
        <div className="absolute inset-x-0 flex flex-col items-center text-ink" style={{ top: 150 }}>
          <svg aria-hidden width={MARK} height={MARK} viewBox="0 0 1000 1000" style={{ transform: `rotate(${spin.toFixed(3)}deg) scale(${settle.toFixed(4)})`, overflow: "visible" }}>
            <image href="/film/asset/epicenter-mark.svg" x="0" y="0" width="1000" height="1000" />
          </svg>
          <p className="font-bold leading-none" style={{ marginTop: 44, fontSize: 124, letterSpacing: "-0.035em", ...rise(t, T.word, { dur: 800, y: 30, blur: 6 }) }}>Epicenter</p>
          <p className="font-bold uppercase" style={{ marginTop: 26, fontSize: 30, letterSpacing: `${lerp(1.1, 0.42, edu).toFixed(4)}em`, marginRight: `-${lerp(1.1, 0.42, edu).toFixed(4)}em`, opacity: Math.min(1, edu * 1.5) }}>Education</p>
          <div className="flex flex-col items-center font-medium" style={{ marginTop: 64, fontSize: 42, lineHeight: 1.3, letterSpacing: "-0.01em" }}>
            <span style={rise(t, T.line1, { dur: 700, y: 18, blur: 4 })}>{TAGLINE[0]}</span>
            <span style={rise(t, T.line2, { dur: 700, y: 18, blur: 4 })}>{TAGLINE[1]}</span>
          </div>
        </div>
      </div>
    </>
  );
}
