// The 55-second working cut, shot by shot (ms). Mirrors brief/PAPER_EDIT.md in the production
// handoff; the audio sync markers (working/markers/cut55_markers.csv) are generated from this and
// from each scene's own beat constants, so picture and score share one source of timing.
export type Shot =
  | { kind: "placeholder"; at: number; dur: number; source: string; shot: string; vo?: string }
  | { kind: "scene"; at: number; dur: number; scene: string; from?: number; rate?: number; srcEnd?: number; join?: "cut" | "handoff" };

export const CUT: Shot[] = [
  { kind: "placeholder", at: 0, dur: 1000, source: "Founder footage", shot: "Notebook page turn", vo: "In Grade 11, I walked into counselling with no idea what to study." },
  { kind: "placeholder", at: 1000, dur: 8000, source: "Founder footage", shot: "Founder at Tower Bridge", vo: "My counsellors cared. But they had hundreds of students, and everything lived in paper notebooks." },
  { kind: "placeholder", at: 9000, dur: 1600, source: "Founder footage", shot: "Notebook insert", vo: "Some meetings started with me introducing myself again." },
  { kind: "placeholder", at: 10600, dur: 4400, source: "Founder footage", shot: "Founder at Tower Bridge, the last line lands" },
  // 0:15 cut on the piano lift → reveal → dashboard
  { kind: "scene", at: 15000, dur: 1700, scene: "wordmark", join: "cut" },
  { kind: "scene", at: 16700, dur: 3300, scene: "01-dashboard" },
  // 0:20 the full voice-notes animation, at its actual 5.6 s
  { kind: "scene", at: 20000, dur: 5600, scene: "02-voice-notes" },
  // 0:25.6 Compass bars, then university matches
  { kind: "scene", at: 25600, dur: 2100, scene: "03-compass", srcEnd: 1900 },
  { kind: "scene", at: 27700, dur: 2300, scene: "04-universities", from: 800, rate: 1.15 },
  // 0:30 verified opportunity → roadmap (06 at 0.8× speed, then held on the Check)
  { kind: "scene", at: 30000, dur: 8330, scene: "06-profile-builder", rate: 0.8, srcEnd: 4900 },
  // 0:38.33 the IB connection, held long enough to read
  { kind: "scene", at: 38330, dur: 6670, scene: "07-ib-link", srcEnd: 4400 },
  // 0:45 back to the founder
  { kind: "placeholder", at: 45000, dur: 5000, source: "Founder footage", shot: "Founder at the bridge", vo: "No student should have to introduce themselves twice. This is Epicenter." },
  // 0:50 logo and yellow highlight, final 2 s held
  { kind: "scene", at: 50000, dur: 5000, scene: "end-card", join: "cut" },
];
