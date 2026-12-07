// Demo Day Pitch Video: film-only cast. SHARED (Phase 1); scene agents read, never edit.
// A real counsellor named Lakshmi will be in the audience, so the dd-* scenes never show the demo
// counsellor's real seed name. This is a film-only override: the shared seed is untouched.
// Any staff name that appears in demo seed text goes through scrub() as well.
export const COUNSELLOR = { first: "Juniper", full: "Juniper Rao", email: "j.rao@indusdemo.test", initials: "JR" } as const;

const SWAPS: [string, string][] = [
  ["Lakshmi Venkataraman", COUNSELLOR.full],
  ["l.venkataraman@indusdemo.test", COUNSELLOR.email],
  ["Venkataraman", "Rao"],
  ["Lakshmi", COUNSELLOR.first],
  ["Ms Dsouza", "Ms Rivera"], // a teacher named in seed task text
];
/** Replace every real staff name in a demo-data string with the film-only one. */
export const scrub = (s: string) => SWAPS.reduce((v, [a, b]) => v.split(a).join(b), s);
