// University fields, for mapping RIASEC interests to courses (never to US job
// databases). The codes and reasoning emphases are Epicenter's own judgement
// (docs/DECISIONS_LOG.md), chosen for pathways open to Indian IB students.
export type Riasec = "R" | "I" | "A" | "S" | "E" | "C";
export type ReasoningArea = "verbal" | "numerical" | "matrix" | "spatial";
export interface Field {
  id: string; name: string; code: [Riasec, Riasec, Riasec]; reasoning: ReasoningArea[];
  match: RegExp; courses: string; india: string;
  /** Related subject tags used by the opportunities database. */
  subjects: string[];
}
const f = (id: string, name: string, code: string, reasoning: ReasoningArea[], match: RegExp, courses: string, india: string, subjects: string[]): Field =>
  ({ id, name, code: code.split("") as Field["code"], reasoning, match, courses, india, subjects });

export const FIELDS: Field[] = [
  f("economics", "Economics", "IEC", ["numerical", "matrix"], /\beconom|econometr/i, "BSc Economics, Economics with Mathematics", "BA/BSc Economics", ["economics"]),
  f("business", "Business and management", "ECS", ["verbal", "numerical"], /business|management|commerce|marketing|entrepreneur/i, "BSc Management, BBA", "BBA, BCom, integrated management programmes", ["business"]),
  f("finance", "Finance and accounting", "CEI", ["numerical"], /financ|accounting|actuar/i, "BSc Finance, Actuarial Science", "BCom, chartered accountancy route", ["business", "economics"]),
  f("computer_science", "Computer science", "IRC", ["matrix", "numerical"], /computer science|computing|software|informatics|computer engineering/i, "BSc/BEng Computer Science", "BTech Computer Science", ["computer_science"]),
  f("ai", "AI and data science", "ICR", ["numerical", "matrix"], /\bai\b|artificial intelligence|data science|machine learning/i, "BSc Artificial Intelligence, Data Science", "BTech AI and Data Science, BS Data Science", ["ai_engineering", "computer_science"]),
  f("computational_social_science", "Computational social science", "ISC", ["numerical", "matrix"], /computational social|social data|quantitative social/i, "Quantitative Social Science, Social Data Science", "Interdisciplinary social science with data minors", ["political_science_sociology", "computer_science"]),
  f("mechanical", "Mechanical and aerospace engineering", "RIC", ["spatial", "numerical"], /mechanical|aerospace|automotive/i, "BEng Mechanical or Aerospace Engineering", "BTech Mechanical or Aerospace Engineering", ["engineering"]),
  f("electrical", "Electrical and electronic engineering", "RIC", ["matrix", "numerical"], /electrical|electronic|robotic|mechatron/i, "BEng Electrical and Electronic Engineering", "BTech Electrical or Electronics", ["engineering", "ai_engineering"]),
  f("civil", "Civil and environmental engineering", "RIE", ["spatial"], /civil|structural|environmental engineering/i, "BEng Civil Engineering", "BTech Civil Engineering", ["engineering"]),
  f("engineering", "General engineering", "RIE", ["spatial", "numerical"], /engineering/i, "BEng General Engineering", "BTech", ["engineering"]),
  f("design_engineering", "Design engineering", "RAI", ["spatial"], /design engineer|product design|industrial design/i, "Design Engineering, Product Design", "BDes Industrial Design", ["engineering"]),
  f("architecture", "Architecture", "ARI", ["spatial"], /architect/i, "BA Architecture, BArch", "BArch", ["engineering"]),
  f("urban_planning", "Urban planning and urban studies", "SIR", ["spatial"], /urban|planning|city/i, "Urban Studies, City Planning", "BPlan", ["political_science_sociology", "engineering"]),
  f("sociology", "Sociology", "SIA", ["verbal"], /sociolog|social research|anthropolog/i, "BA/BSc Sociology", "BA Sociology", ["political_science_sociology"]),
  f("politics", "Politics and international relations", "ESI", ["verbal"], /politic|international relations|government|diplomac/i, "BA Politics, International Relations", "BA Political Science", ["political_science_sociology"]),
  f("public_policy", "Public policy", "SEI", ["verbal", "numerical"], /public policy|policy|\bppe\b/i, "Public Policy, PPE", "BA PPE, public policy programmes", ["political_science_sociology", "economics"]),
  f("law", "Law", "ESI", ["verbal"], /\blaw\b|legal|\bllb\b/i, "LLB Law", "BA LLB", ["political_science_sociology"]),
  f("psychology", "Psychology", "ISA", ["verbal"], /psycholog/i, "BSc Psychology", "BA/BSc Psychology", ["psychology"]),
  f("cognitive_science", "Cognitive science and neuroscience", "IAS", ["matrix", "verbal"], /cognitive|neuro/i, "Cognitive Science, Neuroscience", "Cognitive science and neuroscience programmes", ["psychology", "ai_engineering", "biology_medicine"]),
  f("medicine", "Medicine", "ISR", ["verbal", "numerical"], /medicin|mbbs|doctor|dentist/i, "MBBS, MBChB", "MBBS", ["biology_medicine"]),
  f("biology", "Biology and biomedical science", "IRS", ["matrix"], /biolog|biochem|biomedical|genetic|life science|biotech/i, "BSc Biology, Biochemistry, Biomedical Science", "BSc Biology, BTech Biotechnology", ["biology_medicine"]),
  f("public_health", "Public health", "SIC", ["numerical", "verbal"], /public health|epidemi|global health/i, "Global Health, Population Health", "Public health programmes", ["biology_medicine", "political_science_sociology"]),
  f("environment", "Environmental science", "IRS", ["matrix"], /environment|climate|sustainab|ecolog/i, "BSc Environmental Science", "BSc Environmental Science", ["biology_medicine", "engineering"]),
  f("physics", "Physics", "IRA", ["matrix", "spatial"], /physic|astronom/i, "BSc Physics", "BSc Physics, integrated science programmes", ["engineering"]),
  f("mathematics", "Mathematics and statistics", "ICA", ["numerical", "matrix"], /mathemat|statistic/i, "BSc Mathematics, Statistics", "BSc Mathematics, BStat", ["economics", "computer_science", "ai_engineering"]),
  f("media", "Media, film and journalism", "AES", ["verbal"], /media|film|journalis|communication/i, "BA Media, Film, Journalism", "BA Journalism, Mass Communication", ["political_science_sociology"]),
  f("literature", "English and the humanities", "AIS", ["verbal"], /english|literature|history|philosoph|language/i, "BA English, History, Philosophy", "BA Humanities", ["political_science_sociology"]),
  f("education", "Education and teaching", "SAI", ["verbal"], /educat|teach/i, "BA Education", "BA BEd", ["psychology"]),
];
const ABOUT: Record<string, string> = {
  economics: "studies how people, firms and governments make choices, using data and models",
  business: "looks at how organisations are built and run",
  finance: "uses numbers to weigh risk and value",
  computer_science: "designs the systems and algorithms behind software",
  ai: "finds patterns in data and builds systems that learn from them",
  computational_social_science: "uses data and models to study how people and societies behave",
  mechanical: "designs and tests machines and moving systems",
  electrical: "designs circuits, devices and robots",
  civil: "designs the structures and spaces people live in",
  engineering: "applies science to build things that work",
  design_engineering: "combines engineering with designing for people",
  architecture: "designs spaces with both technical and creative thinking",
  urban_planning: "studies how cities work for the people in them, and plans how they grow",
  sociology: "studies how societies and groups work",
  politics: "studies power, institutions and how decisions are made",
  public_policy: "uses evidence to design decisions that affect society",
  law: "works with rules, argument and evidence",
  psychology: "studies mind and behaviour through research",
  cognitive_science: "studies how minds work, across psychology, computing and biology",
  medicine: "applies biology to caring for people",
  biology: "investigates how living things work",
  public_health: "uses data to understand and improve the health of whole communities",
  environment: "investigates natural systems and human impact on them",
  physics: "investigates the rules behind the physical world",
  mathematics: "works with structure, proof and patterns in data",
  media: "tells stories and informs people through media",
  literature: "interprets texts, ideas and the past",
  education: "studies how people learn and helps them do it"
};
export const aboutField = (id: string) => ABOUT[id] ?? "";
// Which fields genuinely bridge to which: they share questions or methods, so
// moving between them keeps something of the original interest. Curated.
const BRIDGES: [string, string[]][] = [
  ["sociology", ["computational_social_science", "urban_planning", "economics", "public_policy", "public_health", "psychology", "politics"]],
  ["politics", ["public_policy", "law", "economics", "sociology", "computational_social_science", "urban_planning"]],
  ["public_policy", ["economics", "public_health", "urban_planning", "computational_social_science", "law"]],
  ["law", ["public_policy", "literature", "business", "sociology"]],
  ["economics", ["finance", "computational_social_science", "mathematics", "business", "ai"]],
  ["business", ["finance", "psychology", "media", "design_engineering"]],
  ["finance", ["mathematics", "ai"]],
  ["psychology", ["cognitive_science", "computational_social_science", "public_health", "education", "medicine", "biology"]],
  ["cognitive_science", ["ai", "biology", "computer_science"]],
  ["medicine", ["biology", "public_health", "cognitive_science"]],
  ["biology", ["environment", "public_health", "ai"]],
  ["environment", ["civil", "urban_planning", "public_policy"]],
  ["computer_science", ["ai", "mathematics", "electrical", "design_engineering", "computational_social_science"]],
  ["ai", ["mathematics", "electrical", "computational_social_science"]],
  ["mechanical", ["electrical", "design_engineering", "physics", "civil"]],
  ["electrical", ["physics"]],
  ["engineering", ["mechanical", "electrical", "civil", "design_engineering", "physics"]],
  ["architecture", ["urban_planning", "civil", "design_engineering", "media"]],
  ["urban_planning", ["civil", "computational_social_science"]],
  ["physics", ["mathematics", "ai", "environment"]],
  ["media", ["literature", "sociology", "psychology", "politics"]],
  ["literature", ["sociology", "education", "politics"]],
  ["education", ["sociology"]],
];
export const bridges = (a: string, b: string) => BRIDGES.some(([x, ys]) => (x === a && ys.includes(b)) || (x === b && ys.includes(a)));
export const fieldById = (id: string) => FIELDS.find((x) => x.id === id);
/** The most specific field a stated major belongs to. Null when we don't cover it. */
export function fieldForMajor(major: string | null | undefined): Field | null {
  if (!major?.trim()) return null;
  const all = FIELDS.filter((x) => x.match.test(major));
  // "Engineering" on its own is the fallback for every named branch.
  const named = all.filter((x) => x.id !== "engineering");
  const hits = named.length ? named : all;
  // The longest match wins, so "Computational social science" is not "Sociology".
  return hits.sort((a, b) => (major.match(b.match)?.[0].length ?? 0) - (major.match(a.match)?.[0].length ?? 0))[0] ?? null;
}
