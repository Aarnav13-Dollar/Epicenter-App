// wide-frame headlines, one per film beat, keyed by scene id (registry.ts).
// TODO(PO): placeholders. These are the registry `beat` strings; replace each `text` with the
// script's headline line when the script doc is available. `key` is the word(s) the highlighter
// sweeps under; it must appear verbatim in `text`.
export type Headline = { text: string; key: string };

export const HEADLINES: Record<string, Headline> = {
  "01-dashboard": { text: "Good day, Lakshmi", key: "Lakshmi" }, // TODO(PO): script line
  "02-voice-notes": { text: "Record → summary", key: "summary" }, // TODO(PO): script line
  "03-compass": { text: "Who you are", key: "you" }, // TODO(PO): script line
  "04-universities": { text: "Find my best matches", key: "best matches" }, // TODO(PO): script line
  "05-university-detail": { text: "UCL", key: "UCL" }, // TODO(PO): script line
  "06-profile-builder": { text: "Search → add → roadmap", key: "roadmap" }, // TODO(PO): script line
  "07-ib-link": { text: "Built for the IB", key: "IB" }, // TODO(PO): script line
  "08-alumni": { text: "Request mentoring", key: "mentoring" }, // TODO(PO): script line
  "09-approve": { text: "AI drafts, counsellor decides", key: "counsellor decides" }, // TODO(PO): script line
  "10-parent": { text: "Parent view", key: "Parent" }, // TODO(PO): script line
  "11-archive": { text: "Graduates Archive", key: "Archive" }, // TODO(PO): script line
};

export const DEFAULT_BEAT = "02-voice-notes";
