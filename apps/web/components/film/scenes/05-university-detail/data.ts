// Fixed demo data for 05-university-detail: UCL as Aniruddh sees it, read off
// film-out/reference/student-ucl-{overview,costs}-{desktop,phone}.png.
export const UCL = {
  name: "UCL",
  meta: ["London, United Kingdom", "Public", "QS #=8"] as const,
  tabs: ["Overview", "Admissions", "Costs", "Student body", "Programs"] as const,
  summary: "UCL is a public university in London, United Kingdom, dating from 1826.",
  fit: 73,
  band: "reach" as const,
  reasons: ["Predicted IB 38 against a published typical requirement of 39 for Economics", "Offers Economics", "Predicted 6 in Economics HL, the subject closest to the course"],
  costYear: "2027-28",
  tuitionGBP: 40800,
  tuitionINR: "≈ ₹49,76,000",
  costNote: "2027-28. Economics BSc, overseas fee. Living costs not yet verified.",
};
