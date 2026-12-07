"use client";
// dd-product-section: Demo Day product section (09–15) as one continuous take. SHARED (Phase 3).
// Each scene starts `overlap` ms before the previous one ends (section starts come from
// vo-timings.json → section). Inside, DriftCtx turns each scene's DepthDrift into an overlapping
// hand-off (transparent ground, the outgoing layer lifts away while the incoming one rises from depth),
// so there's never a cut to white between features. The section opens and closes on #FDFDFD.
import timings from "../../../../../../film-out/demo-day/vo-timings.json";
import { FilmScene } from "@/components/film/timeline";
import { DriftCtx, H, PAPER, W } from "@/components/film/dd/shared";
import { Frame as F09, DURATION as D09 } from "@/components/film/scenes/dd-09-dashboard/scene";
import { Frame as F10, DURATION as D10 } from "@/components/film/scenes/dd-10-profile-notes/scene";
import { Frame as F11, DURATION as D11 } from "@/components/film/scenes/dd-11-roadmap/scene";
import { Frame as F12, DURATION as D12 } from "@/components/film/scenes/dd-12-universities/scene";
import { Frame as F13, DURATION as D13 } from "@/components/film/scenes/dd-13-alumni/scene";
import { Frame as F14, DURATION as D14 } from "@/components/film/scenes/dd-14-archive/scene";
import { Frame as F15, DURATION as D15 } from "@/components/film/scenes/dd-15-parent/scene";

const SEC = (timings as unknown as { section: { overlap: number; starts: Record<string, number>; total: number } }).section;
const PARTS = [
  ["dd-09-dashboard", F09, D09], ["dd-10-profile-notes", F10, D10], ["dd-11-roadmap", F11, D11], ["dd-12-universities", F12, D12],
  ["dd-13-alumni", F13, D13], ["dd-14-archive", F14, D14], ["dd-15-parent", F15, D15],
] as const;
export const DURATION = SEC.total;

export function DdProductSectionScene() { return <FilmScene duration={DURATION} width={W} height={H}>{(t) => <Frame t={t} />}</FilmScene>; }

export function Frame({ t }: { t: number }) {
  return (
    <div className="absolute inset-0" style={{ background: PAPER }}>
      <DriftCtx.Provider value={{ overlap: SEC.overlap }}>
        {PARTS.map(([id, F, d], i) => {
          const local = t - SEC.starts[id]!;
          // Mounted only while visible; the first scene's in-drift and the last scene's out-drift
          // are the section's own open and close.
          if (local < 0 || local > d) return null;
          return <div key={id} className="absolute inset-0" style={{ zIndex: i }}><F t={local} /></div>;
        })}
      </DriftCtx.Provider>
    </div>
  );
}
