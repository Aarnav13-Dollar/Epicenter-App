// Assessment content. Items marked [O*NET] and [IPIP] are verbatim from the
// official instruments (see docs/ASSESSMENT_LICENCES.md). The reasoning items
// are Epicenter originals: figures and answer keys are computed here, and the
// unit tests prove that each has exactly one correct option.

const ONET = {
  R: ["Build kitchen cabinets","Lay brick or tile","Repair household appliances","Raise fish in a fish hatchery","Assemble electronic parts","Drive a truck to deliver packages to offices and homes","Test the quality of parts before shipment","Repair and install locks","Set up and operate machines to make products","Put out forest fires"],
  I: ["Develop a new medicine","Study ways to reduce water pollution","Conduct chemical experiments","Study the movement of planets","Examine blood samples using a microscope","Investigate the cause of a fire","Develop a way to better predict the weather","Work in a biology lab","Invent a replacement for sugar","Do laboratory tests to identify diseases"],
  A: ["Write books or plays","Play a musical instrument","Compose or arrange music","Draw pictures","Create special effects for movies","Paint sets for plays","Write scripts for movies or television shows","Perform jazz or tap dance","Sing in a band","Edit movies"],
  S: ["Teach an individual an exercise routine","Help people with personal or emotional problems","Give career guidance to people","Perform rehabilitation therapy","Do volunteer work at a non-profit organization","Teach children how to play sports","Teach sign language to people who are deaf or hard of hearing","Help conduct a group therapy session","Take care of children at a day-care center","Teach a high-school class"],
  E: ["Buy and sell stocks and bonds","Manage a retail store","Operate a beauty salon or barber shop","Manage a department within a large company","Start your own business","Negotiate business contracts","Represent a client in a lawsuit","Market a new line of clothing","Sell merchandise at a department store","Manage a clothing store"],
  C: ["Develop a spreadsheet using computer software","Proofread records or forms","Install software across computers on a large network","Operate a calculator","Keep shipping and receiving records","Calculate the wages of employees","Inventory supplies using a hand-held computer","Record rent payments","Keep inventory records","Stamp, sort, and distribute mail for an organization"],
};

// Order and keying exactly as published: text, then factor and direction.
const IPIP = `Am the life of the party.|1+
Feel little concern for others.|2-
Am always prepared.|3+
Get stressed out easily.|4-
Have a rich vocabulary.|5+
Don't talk a lot.|1-
Am interested in people.|2+
Leave my belongings around.|3-
Am relaxed most of the time.|4+
Have difficulty understanding abstract ideas.|5-
Feel comfortable around people.|1+
Insult people.|2-
Pay attention to details.|3+
Worry about things.|4-
Have a vivid imagination.|5+
Keep in the background.|1-
Sympathize with others' feelings.|2+
Make a mess of things.|3-
Seldom feel blue.|4+
Am not interested in abstract ideas.|5-
Start conversations.|1+
Am not interested in other people's problems.|2-
Get chores done right away.|3+
Am easily disturbed.|4-
Have excellent ideas.|5+
Have little to say.|1-
Have a soft heart.|2+
Often forget to put things back in their proper place.|3-
Get upset easily.|4-
Do not have a good imagination.|5-
Talk to a lot of different people at parties.|1+
Am not really interested in others.|2-
Like order.|3+
Change my mood a lot.|4-
Am quick to understand things.|5+
Don't like to draw attention to myself.|1-
Take time out for others.|2+
Shirk my duties.|3-
Have frequent mood swings.|4-
Use difficult words.|5+
Don't mind being the center of attention.|1+
Feel others' emotions.|2+
Follow a schedule.|3+
Get irritated easily.|4-
Spend time reflecting on things.|5+
Am quiet around strangers.|1-
Make people feel at ease.|2+
Am exacting in my work.|3+
Often feel blue.|4-
Am full of ideas.|5+`.split("\n").map((l) => l.split("|"));
const FACTORS = { 1: "extraversion", 2: "agreeableness", 3: "conscientiousness", 4: "emotional_stability", 5: "intellect" };
const LIKERT = ["Very inaccurate", "Moderately inaccurate", "Neither accurate nor inaccurate", "Moderately accurate", "Very accurate"];

const STORY = [
  "What do you lose track of time doing?",
  "What is a problem, big or small, that you would love to solve?",
  "Describe a class or project you are proud of. Why that one?",
  "What do you read, watch or make when nobody has asked you to?",
  "Tell us about a time you changed your mind about something.",
  "Where do you picture yourself working one day: a city, a lab, outdoors, with people, somewhere else? Why?",
  "What subject or career have you said you want, and what drew you to it?",
];

// ---- Reasoning (original) --------------------------------------------------
// Fixed seed so a rebuild never silently changes an item or its key.
function rng(seed) { // mulberry32
  let a = seed * 2654435761;
  return () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 2 ** 32; };
}
function place(correct, wrong, seed) {
  const r = rng(seed); const opts = [...wrong]; opts.splice(Math.floor(r() * (wrong.length + 1)), 0, correct);
  return { options: opts, key: "ABCDEF"[opts.indexOf(correct)] };
}
const verbal = [
  ["Recipe is to meal as blueprint is to:", "building", ["architect", "paper", "ruler", "kitchen", "drawing"]],
  ["Which word does not belong with the others?", "harvest", ["drizzle", "hail", "sleet", "snow", "rain"]],
  ["All of the robotics club members study physics. Some physics students play chess. Which statement must be true?", "Every robotics club member studies physics", ["Some robotics club members play chess", "Every chess player studies physics", "No robotics club member plays chess", "Every physics student is in the robotics club", "Some chess players are in the robotics club"]],
  ["Reluctant is to eager as scarce is to:", "abundant", ["rare", "hungry", "limited", "careful", "costly"]],
];
const series = [
  ["2, 6, 12, 20, 30, ?", "42", ["36", "40", "44", "48", "56"]],     // n(n+1)
  ["B, E, I, N, ?", "T", ["R", "S", "U", "V", "O"]],                 // gaps 3,4,5,6
  ["3, 4, 7, 11, 18, ?", "29", ["25", "27", "28", "31", "36"]],      // sum of previous two
  ["5, 11, 23, 47, ?", "95", ["71", "89", "93", "94", "96"]],        // 2n+1
];

// Matrix cells: { shape, n, rot, fill }.
const cellKey = (c) => JSON.stringify([c.shape, c.n, c.shape === "circle" ? 0 : ((c.rot % 360) + 360) % 360, c.fill]);
export const MATRIX_RULES = [
  (r, c) => ({ shape: ["circle", "square", "triangle"][r], n: c + 1, rot: 0, fill: 0 }),
  (r, c) => ({ shape: "arrow", n: 1, rot: 45 * (r * 2 + c), fill: 0 }),
  (r, c) => ({ shape: ["square", "triangle", "circle"][(r + c) % 3], n: 1, rot: 0, fill: (r + 2 * c) % 3 }),
  (r, c) => ({ shape: ["triangle", "circle", "square"][c], n: ((r + c) % 3) + 1, rot: 0, fill: r }),
];
function matrixItem(rule, seed) {
  const cells = []; for (let r = 0; r < 3; r++) for (let c = 0; c < 3; c++) cells.push(rule(r, c));
  const answer = cells[8]; const r = rng(seed); const seen = new Set([cellKey(answer)]); const wrong = [];
  const shapes = ["circle", "square", "triangle"];
  while (wrong.length < 5) {
    const d = { ...answer };
    const pick = Math.floor(r() * 3);
    if (answer.shape === "arrow") d.rot = 45 * Math.floor(r() * 8);
    else if (pick === 0) d.shape = shapes[Math.floor(r() * 3)];
    else if (pick === 1) d.n = 1 + Math.floor(r() * 3);
    else d.fill = Math.floor(r() * 3);
    if (!seen.has(cellKey(d))) { seen.add(cellKey(d)); wrong.push(d); }
  }
  return { figure: { type: "matrix", cells: cells.slice(0, 8) }, ...place(answer, wrong, seed) };
}

// 3D shapes: cubes on a grid, compared up to rotation (never reflection).
const rotX = ([x, y, z]) => [x, -z, y]; const rotY = ([x, y, z]) => [z, y, -x]; const rotZ = ([x, y, z]) => [-y, x, z];
export function canon(cubes) {
  const min = [0, 1, 2].map((i) => Math.min(...cubes.map((c) => c[i])));
  return cubes.map((c) => c.map((v, i) => v - min[i])).sort((a, b) => a[0] - b[0] || a[1] - b[1] || a[2] - b[2]);
}
export function rotations(cubes) {
  const out = new Map(); const queue = [canon(cubes)];
  while (queue.length) {
    const s = queue.pop(); const k = JSON.stringify(s);
    if (out.has(k)) continue; out.set(k, s);
    for (const f of [rotX, rotY, rotZ]) queue.push(canon(s.map(f)));
  }
  return [...out.values()];
}
export const mirror = (cubes) => canon(cubes.map(([x, y, z]) => [-x, y, z]));
// Chiral shapes only, so the mirror image is never also a rotation. Every
// cube must be visible in the drawing, hence the single-strand shapes.
const SHAPES = [
  [[0,0,0],[1,0,0],[2,0,0],[2,1,0],[2,1,1]],
  [[0,0,0],[0,1,0],[1,1,0],[1,1,1],[1,1,2]],
  [[0,0,0],[1,0,0],[1,1,0],[1,1,1],[2,1,1]],
  [[0,0,0],[0,0,1],[0,0,2],[1,0,2],[1,1,2],[1,2,2]],
];
// How much of each cube shows: every face is two triangles in this projection.
// A triangle shows when no cube lies between it and the viewer at (+,+,+).
export function visibility(cubes) {
  const has = new Set(cubes.map(String));
  const tri = [[0.33, 0.66], [0.66, 0.33]];
  const at = (p) => has.has(p.map(Math.floor).join(","));
  const clear = (p) => { for (let t = 0.02; t < 6; t += 0.04) if (at(p.map((v) => v + t))) return false; return true; };
  return Math.min(...cubes.map(([x, y, z]) => tri.flatMap(([a, b]) => [[x + a, y + b, z + 1], [x + 1, y + a, z + b], [x + a, y + 1, z + b]]).filter(clear).length));
}
const MIN_VISIBLE = 2; // of 6 triangles, for the least visible cube
// Two different shapes can project to the same picture, so identical drawings are excluded.
const picture = (cubes) => JSON.stringify(cubes.map(([x, y, z]) => [x - y, x + y - 2 * z]).sort((a, b) => a[0] - b[0] || a[1] - b[1]).map((p, _, all) => [p[0] - Math.min(...all.map((q) => q[0])), p[1] - Math.min(...all.map((q) => q[1]))]));
function rotationItem(shape, seed) {
  const r = rng(seed);
  const base = rotations(canon(shape)).sort((a, b) => visibility(b) - visibility(a) || (JSON.stringify(a) < JSON.stringify(b) ? -1 : 1))[0];
  const good = rotations(base).filter((s) => visibility(s) >= MIN_VISIBLE && picture(s) !== picture(base));
  const bad = rotations(mirror(base)).filter((s) => visibility(s) >= MIN_VISIBLE);
  const correct = good[Math.floor(r() * good.length)];
  const seen = new Set([picture(correct), picture(base)]); const wrong = [];
  for (const s of bad.sort(() => r() - 0.5)) if (wrong.length < 3 && !seen.has(picture(s))) { seen.add(picture(s)); wrong.push(s); }
  if (wrong.length < 3 || !correct) throw new Error("not enough distinct views");
  return { figure: { type: "cubes", cubes: base }, ...place(correct, wrong, seed) };
}

const asOptions = (opts, kind) => opts.map((o, i) => ({ value: "ABCDEF"[i], ...(kind === "text" ? { label: o } : { figure: kind === "matrix" ? { type: "cell", cell: o } : { type: "cubes", cubes: o } }) }));
function reasoning() {
  const items = [];
  const add = (scale, prompt, kind, b) => items.push({ scale, prompt, figure: b.figure ?? null, options: asOptions(b.options, kind), key: b.key });
  for (let i = 0; i < 4; i++) {
    add("verbal", verbal[i][0], "text", place(verbal[i][1], verbal[i][2], 11 + i * 7));
    add("numerical", `What comes next? ${series[i][0]}`, "text", place(series[i][1], series[i][2], 101 + i * 13));
    add("matrix", "Which option completes the pattern?", "matrix", matrixItem(MATRIX_RULES[i], 211 + i * 17));
    add("spatial", "Which option is the same object, turned to a new position? The others are mirror images.", "cubes", rotationItem(SHAPES[i], 307 + i * 29));
  }
  return items;
}

export const ASSESSMENTS = [
  { id: "interests-v1", key: "interests", kind: "checklist", title: "Interests", minutes: 10, position: 1,
    summary: "Sixty activities. Tick the ones you would like to do.",
    instructions: "Read each work activity and tick the ones you would like to do. Do not think about how much education or training is needed, or how much money you would make.",
    attribution: "This assessment includes information from the O*NET Career Exploration Tools by the U.S. Department of Labor, Employment and Training Administration (USDOL/ETA). Used under the O*NET Tools Developer License. O*NET® is a trademark of USDOL/ETA. The items are unmodified. USDOL/ETA has not approved or endorsed Epicenter.",
    attribution_url: "https://www.onetcenter.org/license_toolsdev.html",
    items: Object.entries(ONET).flatMap(([s, xs]) => xs.map((prompt) => ({ section: s, prompt, options: [], scale: s, points: { yes: 1, no: 0 } }))) },
  { id: "personality-v1", key: "personality", kind: "likert", title: "Working style", minutes: 10, position: 2,
    summary: "Fifty short statements about how you usually are.",
    instructions: "Say how accurately each statement describes you as you generally are now, not as you wish to be. There are no right answers.",
    attribution: "Items from the International Personality Item Pool (IPIP), Big-Five Factor Markers, 50-item version. Public domain. ipip.ori.org. Goldberg, L. R. (1992).",
    attribution_url: "https://ipip.ori.org/newPermission.htm",
    items: IPIP.map(([prompt, k]) => ({ section: "statements", prompt, options: LIKERT.map((label, i) => ({ value: String(i + 1), label })), scale: FACTORS[k[0]],
      points: Object.fromEntries([1, 2, 3, 4, 5].map((v) => [v, k[1] === "+" ? v : 6 - v])) })) },
  { id: "reasoning-v1", key: "reasoning", kind: "timed_choice", title: "Reasoning", minutes: 16, time_limit_seconds: 960, position: 3,
    summary: "Sixteen puzzles with words, sequences, patterns and 3D shapes.",
    instructions: "You have 16 minutes. Best taken in one quiet sitting, without help. If you get stuck, move on and come back.",
    attribution: "Original items written by Epicenter. Not a standardised or normed test: results compare a student with themselves only.",
    attribution_url: null,
    items: reasoning().map(({ scale, key, ...i }) => ({ section: scale, scale, points: { [key]: 1 }, ...i })) },
  { id: "story-v1", key: "story", kind: "open_text", title: "Your story", minutes: 15, position: 4,
    summary: "Seven open questions, in your own words.",
    instructions: "A few sentences each is plenty. Your counsellor reads your answers, and AI helps summarise them.",
    attribution: "Original questions written by Epicenter.", attribution_url: null,
    items: STORY.map((prompt) => ({ section: "story", prompt, options: [] })) },
];

// ---- University and life (Stage 15) ------------------------------------------
// Ten direct questions (Epicenter originals) and eight IPIP statements, verbatim,
// keyed as published: TCI Initiative, NEO Assertiveness and Achievement-striving,
// JPI-R Risk-Taking. A subset, so it is a signal of direction and never a scale score.
export const LIFE_QUESTIONS = [
  ["setting", "Where would you most like to live while you study?", [["big_city", "A big city"], ["mid_city", "A mid-size city"], ["small_town", "A small town"], ["campus_town", "A campus town built around the university"], ["any", "I don't mind"]]],
  ["size", "What size of university feels right?", [["large", "Large, with lots going on"], ["small", "Small, where people know you"], ["any", "I don't mind"]]],
  ["region", "How far from home would you like to be?", [["india", "In India"], ["asia", "Elsewhere in Asia"], ["uk", "In the UK"], ["europe", "In Europe"], ["us", "In the US or Canada"], ["anywhere", "Anywhere"]]],
  ["climate", "What climate would you be happiest in?", [["warm", "Warm all year"], ["mild", "Mild, with seasons"], ["cold", "Cold winters are fine"], ["any", "It doesn't matter to me"]]],
  ["teaching", "How do you learn best?", [["independent", "Lectures, then working things out on my own"], ["discussion", "Small classes and discussion"], ["mixed", "A mix of both"]]],
  ["breadth", "Would you rather study one subject in depth, or explore several first?", [["single", "One subject in depth, as in the UK"], ["broad", "Explore broadly first, as in a US liberal arts degree"], ["unsure", "Not sure yet"]]],
  ["budget", "What is your family comfortable paying for tuition each year?", [["under_15k", "Under £15,000"], ["under_30k", "Under £30,000"], ["under_45k", "Under £45,000"], ["flexible", "Flexible"], ["unsure", "I don't know yet"]]],
  ["social", "What kind of social life do you want?", [["societies", "Lots of clubs and societies"], ["close", "A close circle and quieter evenings"], ["sport", "Sport and the outdoors"], ["arts", "Music, theatre and the arts"]]],
  ["venture", "Have you thought about starting something of your own?", [["started", "I have already started something"], ["want", "I want to, I haven't yet"], ["maybe", "Maybe one day"], ["no", "It isn't for me"]]],
  ["work", "Would you like to work while you study?", [["internships", "Yes, internships in my field"], ["part_time", "Yes, a part-time job"], ["study_only", "I'd rather focus on studying"]]],
];
export const LIFE_IPIP = [["Start tasks right away.", "initiative", "+"], ["Take risks.", "risk_taking", "+"], ["Need a push to get started.", "initiative", "-"], ["Am willing to try anything once.", "risk_taking", "+"],
  ["Take charge.", "initiative", "+"], ["Would never make a high risk investment.", "risk_taking", "-"], ["Turn plans into actions.", "initiative", "+"], ["Seek adventure.", "risk_taking", "+"]];
export const LIFE = { id: "university_life-v1", key: "university_life", kind: "choice", title: "University and life", minutes: 6, position: 5,
  summary: "Where you want to live, how you like to learn, and what you want university to be like.",
  instructions: "Ten questions about the life you want, then eight short statements about how you usually are. There are no right answers, and you can change your mind and retake it.",
  attribution: "Questions written by Epicenter. Statements from the International Personality Item Pool (IPIP): Initiative, Assertiveness, Achievement-striving and Risk-Taking items. Public domain. ipip.ori.org.",
  attribution_url: "https://ipip.ori.org/newPermission.htm",
  items: [...LIFE_QUESTIONS.map(([section, prompt, o]) => ({ section, prompt, options: o.map(([value, label]) => ({ value, label })) })),
    ...LIFE_IPIP.map(([prompt, scale, k]) => ({ section: scale, prompt, options: LIKERT.map((label, i) => ({ value: String(i + 1), label })), scale, points: Object.fromEntries([1, 2, 3, 4, 5].map((v) => [v, k === "+" ? v : 6 - v])) }))] };
