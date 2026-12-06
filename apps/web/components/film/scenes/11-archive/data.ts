// Fixed demo data for 11-archive: Lakshmi's Graduates Archive with Aarnav's entry
// (film-out/reference/counsellor-graduates-archive-aarnav-desktop.png, counsellor-graduates-aarnav-desktop.png).
export const GRAD = { name: "Aarnav Agrawal", year: 2026, course: "Political Science", university: "UCL", consent: "Consent recorded 6 Dec 2026" };

// The Graduate Brief doesn't exist yet, so the film fans out placeholder pages.
// TO SWAP IN THE REAL BRIEF: export each PDF page as a PNG, put them next to this file
// (e.g. brief-1.png), `import page1 from "./brief-1.png"` here, and replace an entry with
// { kind: "image", src: page1.src }. The scene renders image pages as-is, same size and fan.
export type BriefPage = { kind: "placeholder"; heading: string; sub?: string } | { kind: "image"; src: string };
export const BRIEF_PAGES: BriefPage[] = [
  { kind: "placeholder", heading: "Graduate Brief", sub: "Aarnav Agrawal · Indus 2026 → UCL" },
  { kind: "placeholder", heading: "How the list came together" },
  { kind: "placeholder", heading: "What I'd tell Grade 11" },
];
