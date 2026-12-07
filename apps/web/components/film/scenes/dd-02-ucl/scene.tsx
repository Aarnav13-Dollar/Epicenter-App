"use client";
// dd-02-ucl: Demo Day 02: UCL editorial card. STUB (Phase 1): Agent A replaces this file. 16:9, 1920×1080.
import { FilmScene } from "@/components/film/timeline";
import { DepthDrift, H, W } from "@/components/film/dd/shared";
import { vo } from "@/components/film/dd/vo";

const V = vo("dd-02-ucl");
export const DURATION = V.duration;

export function Dd02UclScene() { return <FilmScene duration={DURATION} width={W} height={H}>{(t) => <Frame t={t} />}</FilmScene>; }

export function Frame({ t }: { t: number }) {
  return (
    <DepthDrift t={t} duration={DURATION}>
      <div className="grid h-full w-full place-items-center text-5xl font-bold text-ink">dd-02-ucl</div>
    </DepthDrift>
  );
}
