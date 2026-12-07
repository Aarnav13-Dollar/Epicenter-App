"use client";
// 07-ib-link: built for the IB. Look: film-out/reference/student-builder-plan-desktop.png.
// The two cards are Profile Builder plan cards (components/builder/plan-view.tsx layout: kicker,
// title, aim and effort, "Why this, for you"), rebuilt so each can enter separately. The link is the
// app's own reason on the publication card, "Can grow out of your Extended Essay"; the film draws it.
// "Built for the IB" is the storyboard's label, set like the app's yellow-box headings (Alumni Network).
import { CalendarDays, Clock } from "lucide-react";
import { Card } from "@epicenter/ui";
import { FilmScene, PhoneSurface, framed, type Box } from "@/components/film/timeline";
import { Highlight, press, useAnchor } from "@/components/film/fx";
import { EASE, lerp, prog, rise, tween } from "@/components/film/motion";
import { EE, LABEL, PUB } from "./data";

export const DURATION = 4400;
const T = { ee: 0, pub: 250, line: 1250, lock: 2050, label: 2500, sweep: 2750 };
const S = 1.95;

export function IbLinkScene() { return <FilmScene duration={DURATION}>{(t) => <Frame t={t} />}</FilmScene>; }

function FrameInner({ t }: { t: number }) {
  const [eeRef, eeAt] = useAnchor<HTMLDivElement>();
  const [bulletRef, bulletAt] = useAnchor<HTMLLIElement>();
  const inL = prog(t, T.ee, 850, EASE.out), inR = prog(t, T.pub, 850, EASE.out);
  const lock = prog(t, T.lock, 450, EASE.inOut);
  const gap = lerp(36, 10, lock);
  const s = press(t, T.lock + 420);
  return (
    <PhoneSurface x={64 - 24 * S} y={tween(t, T.label - 200, 700, 190, 70, EASE.inOut)} scale={S}>
      <div className="flex flex-col px-6">
        <h2 className="mb-5 text-4xl font-bold leading-tight tracking-tight text-ink" style={{ ...rise(t, T.label, { y: 14 }), minHeight: 52 }}>
          {t >= T.label ? <Highlight t={t} start={T.sweep} dur={560} inset="0 -0.25em" radius={12}>{LABEL}</Highlight> : null}
        </h2>
        <div className="relative flex flex-col" style={{ gap, transform: `scale(${s})` }}>
          <div ref={eeRef} style={{ opacity: inL, transform: `translate3d(${lerp(-420, 0, inL)}px,0,0)`, filter: inL < 1 ? `blur(${lerp(6, 0, inL)}px)` : undefined }}>
            <PlanCard {...EE} />
          </div>
          <div style={{ opacity: inR, transform: `translate3d(${lerp(420, 0, inR)}px,0,0)`, filter: inR < 1 ? `blur(${lerp(6, 0, inR)}px)` : undefined }}>
            <PlanCard {...PUB} bulletRef={bulletRef} t={t} />
          </div>
        </div>
      </div>
      {eeAt && bulletAt ? <Link t={t} from={eeAt} to={bulletAt} /> : null}
    </PhoneSurface>
  );
}

function PlanCard({ kicker, title, aim, effort, why, link, bulletRef, t = 0 }: { kicker: readonly string[]; title: string; aim: string; effort: string; why: string[]; link?: number; bulletRef?: React.Ref<HTMLLIElement>; t?: number }) {
  const mark = prog(t, T.line + 650, 420, EASE.inOut);
  return (
    <Card className="p-5">
      <div className="flex flex-wrap items-center gap-2 text-xs text-ink-secondary"><span className="font-semibold">{kicker[0]}</span><span aria-hidden>·</span><span>{kicker[1]}</span></div>
      <h3 className="mt-2 text-lg font-bold leading-snug text-ink">{title}</h3>
      <dl className="mt-3 flex flex-col gap-1.5 text-sm text-ink-secondary">
        <div className="flex items-center gap-2"><dt><CalendarDays className="size-4 text-ink-tertiary" aria-hidden /></dt><dd>{aim}</dd></div>
        <div className="flex items-center gap-2"><dt><Clock className="size-4 text-ink-tertiary" aria-hidden /></dt><dd>{effort}</dd></div>
      </dl>
      <div className="mt-3 border-t border-border-soft pt-3">
        <p className="text-xs font-semibold text-ink-secondary">Why this, for you</p>
        <ul className="mt-1.5 list-disc pl-5 text-sm text-ink">{why.map((w, i) => (
          <li key={w} ref={i === link ? bulletRef : undefined}>
            {i === link ? <span style={{ backgroundImage: "linear-gradient(transparent 62%, #FFF0A8 62%)", backgroundRepeat: "no-repeat", backgroundSize: `${mark * 100}% 100%` }}>{w}</span> : w}
          </li>
        ))}</ul>
      </div>
    </Card>
  );
}

/** A yellow line drawn from the EE card's left edge, round the margin, to the reason that names it. Surface px. */
function Link({ t, from, to }: { t: number; from: { x: number; y: number }; to: { x: number; y: number } }) {
  const p = prog(t, T.line, 750, EASE.draw);
  if (p <= 0) return null;
  const x0 = 24, y0 = from.y, x1 = 46, y1 = to.y;
  const d = `M ${x0} ${y0} C ${x0 - 30} ${y0}, ${x1 - 52} ${y1}, ${x1} ${y1}`;
  return (
    <svg className="pointer-events-none absolute left-0 top-0 overflow-visible" width="1" height="1" aria-hidden>
      <path d={d} fill="none" stroke="#EDC001" strokeWidth={3} strokeLinecap="round" pathLength={1} strokeDasharray={1} strokeDashoffset={1 - p} />
      <circle cx={x0} cy={y0} r={4.5} fill="#EDC001" opacity={Math.min(1, p * 4)} />
      <circle cx={x1} cy={y1} r={4.5} fill="#EDC001" opacity={p >= 1 ? 1 : 0} />
    </svg>
  );
}

/** Content box in layout coordinates: centred and scaled to fill the frame (timeline.tsx Reframe). */
export const BOX: Box = { x0: 17, x1: 731, y0: 80, y1: 1540 };
export const Frame = framed(FrameInner, BOX);
