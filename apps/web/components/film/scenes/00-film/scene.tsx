"use client";
// 00-film: the whole launch film as one continuous take, scene to scene with the hand-off
// (components/film/sequence.tsx), ending on the end card. Each scene is its own clip too.
import { FilmScene } from "@/components/film/timeline";
import { Sequence, sequenceDuration, type Part } from "@/components/film/sequence";
import * as S01 from "../01-dashboard/scene";
import * as S02 from "../02-voice-notes/scene";
import * as S03 from "../03-compass/scene";
import * as S04 from "../04-universities/scene";
import * as S05 from "../05-university-detail/scene";
import * as S06 from "../06-profile-builder/scene";
import * as S07 from "../07-ib-link/scene";
import * as S08 from "../08-alumni/scene";
import * as S09 from "../09-approve/scene";
import * as S10 from "../10-parent/scene";
import * as S11 from "../11-archive/scene";
import * as END from "../end-card-v2/scene";

export const PARTS: Part[] = [
  ["01-dashboard", S01], ["02-voice-notes", S02], ["03-compass", S03], ["04-universities", S04], ["05-university-detail", S05], ["06-profile-builder", S06],
  ["07-ib-link", S07], ["08-alumni", S08], ["09-approve", S09], ["10-parent", S10], ["11-archive", S11], ["end-card-v2", END],
].map(([id, m]) => { const mod = m as { Frame: Part["Frame"]; DURATION: number }; return { id: id as string, Frame: mod.Frame, duration: mod.DURATION }; });

export const DURATION = sequenceDuration(PARTS);

export function FullFilm() { return <FilmScene duration={DURATION}>{(t) => <Sequence t={t} parts={PARTS} />}</FilmScene>; }
