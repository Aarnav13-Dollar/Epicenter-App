import type { UniversityView } from "@/lib/university-data";

export const NOT_VERIFIED = "Not yet verified";
export function tuitionLabel(u: UniversityView): string {
  if (u.tuition === null || !u.currency) return NOT_VERIFIED;
  return new Intl.NumberFormat("en-GB", { style: "currency", currency: u.currency, maximumFractionDigits: 0 }).format(u.tuition);
}
export const enrolmentLabel = (u: UniversityView) => (u.enrolment === null ? NOT_VERIFIED : u.enrolment.toLocaleString("en-GB"));
export const acceptanceLabel = (u: UniversityView) => (u.acceptanceRate === null ? NOT_VERIFIED : `${u.acceptanceRate}%`);
export const rankLabel = (u: UniversityView) => (u.qsRank === null ? null : `${u.qsTied ? "=" : ""}${u.qsRank}`);
export const monogram = (name: string) =>
  name === name.toUpperCase() ? name.slice(0, 3)
    : name.split(/\s+/).filter((w) => /^[A-Z]/.test(w) && w !== "The" && w !== "University").slice(0, 2).map((w) => w[0]).join("") || name[0];
