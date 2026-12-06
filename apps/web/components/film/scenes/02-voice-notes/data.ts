// Fixed demo data for 02-voice-notes. No Gemini call: this is the note `draftToNote()`
// (packages/ai/src/transcribe-and-summarise-meeting.ts) would produce, written from Aniruddh's
// seeded meeting notes of 10 and 30 November (demo seed). Pre-wrapped at the phone textarea width
// so every frame is deterministic. Blank strings are the blank lines draftToNote puts between parts.
export const NOTE_LINES = [
  "Aniruddh has made a thoughtful start: an",
  "exploratory list, a clear case for",
  "Economics, and the SAT in March.",
  "",
  "Decisions",
  "- LSE stays a stretch, Warwick the target",
  "- Meet in January to review Term 1",
  "",
  "Next steps",
  "- Reading and one essay over December",
  "- Register for the March SAT",
] as const;

export const SAVED_DATE = "6 Dec 2026"; // formatDate() en-GB, the day of the film
