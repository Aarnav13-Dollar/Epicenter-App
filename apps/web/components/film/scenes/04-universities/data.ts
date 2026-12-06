// Fixed demo data for 04-universities: the first four results of "Find my best matches" for
// Aniruddh, read off film-out/reference/student-universities-matches-desktop.png. Reasons are the
// rules-written lines the app showed (no AI badge: no model wording was used).
export type Uni = { rank?: string; name: string; mono: string; place: string; band: "reach" | "target" | "safety"; fit: number; stats: [string, string][]; why: string };
const NV = "Not yet verified";
export const UNIS: Uni[] = [
  { rank: "49", name: "University of California, Los Angeles", mono: "CL", place: "Los Angeles, United States", band: "reach", fit: 68, stats: [["Acceptance", "9%"], ["Students", NV], ["Tuition (international)", "US$57,300"]], why: "Among the most selective universities here, so always treated as a reach. In a city, and the answers asked for a big city." },
  { rank: "1", name: "Massachusetts Institute of Technology", mono: "MI", place: "Cambridge, MA, United States", band: "reach", fit: 68, stats: [["Acceptance", "4.6%"], ["Students", "11,816"], ["Tuition (international)", "US$64,730"]], why: "Among the most selective universities here, so always treated as a reach. Student to faculty ratio of 3:1, which suits small classes and discussion" },
  { name: "Ashoka University", mono: "A", place: "Sonipat, India", band: "target", fit: 64, stats: [["Acceptance", NV], ["Students", NV], ["Tuition (international)", "₹1,122,000"]], why: "Entry selectivity is not yet verified, so academic match is provisional. Tuition is within the stated budget" },
  { name: "FLAME University", mono: "F", place: "Pune, India", band: "target", fit: 63, stats: [["Acceptance", NV], ["Students", NV], ["Tuition (international)", "₹915,000"]], why: "Entry selectivity is not yet verified, so academic match is provisional. Tuition is within the stated budget" },
];
export const NOT_VERIFIED = NV;
