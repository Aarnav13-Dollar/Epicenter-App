// Every film clip, in film order. SHARED: the render script and the index read this list.
// `size` defaults to 9:16 1080×1920; `hero` is the ms of the still used for thumbnails.
export type SceneDef = { id: string; beat: string; size?: [number, number]; hero: number };
export const SCENES: SceneDef[] = [
  { id: "01-dashboard", beat: "Good day, Lakshmi", hero: 3400 },
  { id: "02-voice-notes", beat: "Record → summary", hero: 5400 },
  { id: "03-compass", beat: "Who you are", hero: 3800 },
  { id: "04-universities", beat: "Find my best matches", hero: 3800 },
  { id: "05-university-detail", beat: "UCL", hero: 3800 },
  { id: "06-profile-builder", beat: "Search → add → roadmap", hero: 3800 },
  { id: "07-ib-link", beat: "Built for the IB", hero: 3400 },
  { id: "08-alumni", beat: "Request mentoring", hero: 3800 },
  { id: "09-approve", beat: "AI drafts, counsellor decides", hero: 3400 },
  { id: "10-parent", beat: "Parent view", hero: 3600 },
  { id: "11-archive", beat: "Graduates Archive", hero: 3600 },
  { id: "t-ripple", beat: "Transition: rings ripple wipe (white)", hero: 600 },
  { id: "t-ripple-yellow", beat: "Transition: rings ripple wipe (yellow)", hero: 600 },
  { id: "t-highlight", beat: "Transition: highlighter sweep", hero: 500 },
  { id: "end-card", beat: "End card", hero: 3600 },
  { id: "wide-frame", beat: "16:9 projector frame", size: [1920, 1080], hero: 4600 },
];
