"use client";
// dd-17-turn-epicenter: Demo Day 17: yellow turn, This is Epicenter. STUB (Phase 1): Agent A replaces this file. 16:9, 1920×1080.
import { FilmScene } from "@/components/film/timeline";
import { DepthDrift, H, W } from "@/components/film/dd/shared";
import { vo } from "@/components/film/dd/vo";

const V = vo("dd-17-turn-epicenter");
export const DURATION = V.duration;

export function Dd17TurnEpicenterScene() { return <FilmScene duration={DURATION} width={W} height={H}>{(t) => <Frame t={t} />}</FilmScene>; }

export function Frame({ t }: { t: number }) {
  return (
    <DepthDrift t={t} duration={DURATION}>
      <div className="grid h-full w-full place-items-center text-5xl font-bold text-ink">dd-17-turn-epicenter</div>
    </DepthDrift>
  );
}
