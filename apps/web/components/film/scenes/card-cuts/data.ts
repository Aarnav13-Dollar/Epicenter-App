// Card cuts for "Epicenter Launch Video.mov": where each typography card replaces picture, timed to the
// founder's voiceover. Word times are edit seconds from a local whisper.cpp transcription (small.en, DTW
// token timestamps), snapped to the nearest speech onset and checked against the edit's burned-in
// captions (±0.25 s); see scripts/film/transcribe.py. Rects are frame px in 00-film, measured from the
// DOM at the transition's first frame (scripts/film/measure-cards.mjs).
export const FILM_AT = 15.4; // 00-film's first frame in the edit (s)

export type Rect = { x: number; y: number; w: number; h: number; r?: number };
export type TransIn =
  | { kind: "yellow-to-highlight" } // a full-frame yellow collapses into the card's highlight bar
  | { kind: "expand"; from: Rect } // a UI card grows to fill the frame and becomes the card's ground
  | { kind: "headline"; from: Rect } // a UI headline scales up and moves into place as the card's text
  | { kind: "burst" }; // brand: the mark's rays sweep out from the centre into a white wipe
export type TransOut =
  | { kind: "rise" } // card text leaves up and out; the next UI rises in from below, from depth
  | { kind: "contract"; to: Rect }; // the card's ground shrinks into a UI card; the UI fades in inside it

export type Word = { w: string; at: number }; // at: edit seconds the word is said
export type Cut = {
  id: string; card: string; start: number; end: number; // the segment (edit s); outside it the frame is 00-film's
  lines: Word[][]; mark: string[]; // words with the highlighter (in order)
  in: TransIn; inAt: number; // the transition lands at inAt (edit s), on a word or a beat
  out: TransOut; outAt: number; // and the way out lands at outAt
  said: string; // the founder's line around the card
};

const T = 420; // transition length (ms); the skill's 350–500 ms window
export const TRANS = T;

// Segment start/end must sit on whole frames of the 30 fps edit (s × 30 is an integer).
export const CUTS: Cut[] = [
  {
    id: "cardcut-1", card: "type-01", start: 15.6, end: 18.4,
    lines: [[{ w: "One", at: 16.5 }], [{ w: "AI-native", at: 16.8 }, { w: "workspace.", at: 17.61 }]], mark: ["AI-native", "workspace."],
    in: { kind: "yellow-to-highlight" }, inAt: 16.46, out: { kind: "rise" }, outAt: 18.28,
    said: "So I built Epicenter. One AI-native workspace for every counsellor and their student.",
  },
  {
    id: "cardcut-2", card: "type-02", start: 24.1, end: 26.1,
    lines: [[{ w: "About", at: 24.6 }], [{ w: "this", at: 24.88 }, { w: "student.", at: 25.26 }]], mark: ["this", "student."],
    in: { kind: "expand", from: { x: 120, y: 500, w: 840, h: 702, r: 26 } }, inAt: 24.6, out: { kind: "rise" }, outAt: 25.98,
    said: "…so every recommendation is about this student.",
  },
  {
    id: "cardcut-3", card: "type-03", start: 31.4, end: 33.1,
    lines: [[{ w: "What", at: 31.92 }, { w: "you’re", at: 32.02 }], [{ w: "good", at: 32.12 }, { w: "at.", at: 32.28 }]], mark: ["good", "at."],
    in: { kind: "expand", from: { x: 95, y: 340, w: 895, h: 452, r: 26 } }, inAt: 31.92,
    out: { kind: "contract", to: { x: 95, y: 340, w: 895, h: 452, r: 26 } }, outAt: 33.02,
    said: "Epicenter also measures what you’re good at, and shows where the two meet.",
  },
  {
    id: "cardcut-4", card: "type-04", start: 45.1, end: 47.1,
    lines: [[{ w: "Built", at: 45.66 }, { w: "for", at: 45.76 }, { w: "the", at: 45.86 }, { w: "IB.", at: 46.06 }]], mark: ["the", "IB."],
    in: { kind: "headline", from: { x: 222, y: 197, w: 449, h: 90 } }, inAt: 45.66, out: { kind: "rise" }, outAt: 47.02,
    said: "And it’s built for the IB.",
  },
  {
    id: "cardcut-5", card: "type-05", start: 50.5, end: 53.6, // frame-aligned (30 fps)
    lines: [[{ w: "AI", at: 51.07 }, { w: "drafts.", at: 51.32 }], [{ w: "Counsellors", at: 52.28 }, { w: "decide.", at: 52.93 }]], mark: ["Counsellors", "decide."],
    in: { kind: "burst" }, inAt: 51.07, out: { kind: "contract", to: { x: 140, y: -40, w: 802, h: 2000, r: 26 } }, outAt: 53.46,
    said: "AI drafts, counsellors decide, and student data always stays private.",
  },
];

/** The founder → end-card-v2 change: a burst wipe over the founder that lands as "Epicenter." is said. */
export const END_WIPE = { start: 69.6333, end: 70.0667 }; // frames 2089–2102; end-card-v2 starts at 70.0667
