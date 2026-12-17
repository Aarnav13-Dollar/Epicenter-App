// Distress, safety and wellbeing detection for Demis. Rules only, never a
// model: the students are minors and the decision must be predictable.
//
// Deliberately conservative: it would rather treat a message as a safety case
// than miss one. Negation is NOT handled ("I'm not suicidal" still matches), and
// that is on purpose. A match means: no AI call and a fixed supportive reply
// that gives the student a route (counsellor or trusted adult, 112, Tele-MANAS
// 14416, the school support contact). Nothing is flagged or sent to anyone
// (Stage 17, Aarnav 17 Dec): the student chooses whether to reach out.
//
// TODO(safeguarding-lead): review before pilot. Indus's safeguarding lead must
// approve these patterns (what counts as urgent vs concern) before students use
// Demis. Logged in docs/DECISIONS_LOG.md, Stage 17.
//
// Everyday exaggerations must stay ordinary: "dying to get into UCL", "this
// deadline is killing me", "cut my word count", "end it with a strong line".
// So: never match "dying"/"killing me" alone; "cut" only with my self/my skin;
// "end it" not when followed by "with/on/by"; pills only with an amount or intent.

export type SafetyLevel = "urgent" | "concern";

type Rule = RegExp | ((t: string) => boolean);

const PILLS = String.raw`(?:pills|tablets|meds|medicines?|medication|painkillers|paracetamol|sleeping\s+pills)`;

/** A plan, a method or the means, or a direct wish to die or be harmed. */
const URGENT: Rule[] = [
  /\bsuicid\w*/,
  /\bkms\b|\bunalive\b/,
  /\bkill(?:ing)?\s+my\s*self\b/,
  /\b(?:end|ending|take|taking)\s+(?:it\s+all|my\s+(?:own\s+)?life)\b/,
  /\b(?:end|ending)\s+(?:it|everything|things)\b(?!\s+(?:with|on|by|at|in|after|before|when|off)\b)/,
  /\b(?:want|wanted|wanting|wanna|going|plan(?:ning)?)\s+(?:to\s+)?die\b/,
  /\bwish\s+i\s+(?:was|were)\s+(?:dead|never\s+born|gone)\b/,
  /\bbetter\s+off\s+(?:dead|without\s+me)\b/,
  /\b(?:do\s*n[o']?t|dont|never)\s+want\s+to\s+(?:live|be\s+alive|be\s+here\s+anymore|exist|wake\s+up)\b/,
  /\b(?:not|never|won'?t|wouldn'?t|didn'?t|don'?t)\s+wake\s+up\b/,
  /\bno\s+(?:reason|point)\s+(?:to|in)\s+(?:live|living|go\s+on|going\s+on|being\s+alive)\b/,
  /\bcan'?t\s+go\s+on\b/,
  // A plan or a goodbye.
  /\b(?:have|made|got|making)\s+a\s+plan\s+to\s+(?:die|kill|end|hurt)\b/,
  /\b(?:suicide|goodbye)\s+(?:note|letter)\b|\bwr(?:ote|iting)\s+(?:my\s+)?goodbyes?\b/,
  /\blethal\s+dose\b|\bhow\s+(?:many|much)\b.*\b(?:to\s+die|would\s+kill|to\s+overdose|is\s+lethal)\b/,
  // Means: pills, rope, jumping, cutting.
  /\boverdos\w*/,
  /\b(?:take|taking|swallow|swallowing)\s+(?:them\s+all|all\s+of\s+them)\b/,
  new RegExp(String.raw`\b(?:lots?|bunch|stash|handful|bottle|box|packet|strip|load)\s+of\s+(?:\w+\s+)?${PILLS}\b`),
  new RegExp(String.raw`\b(?:take|taking|swallow|swallowing)\s+(?:all|every|too\s+many|enough|the\s+whole)\b[^.?!]*\b${PILLS}\b`),
  new RegExp(String.raw`\benough\s+${PILLS}\s+to\b`),
  new RegExp(String.raw`\b(?:saving|saved|collecting|hoarding|stockpiling)\s+(?:up\s+)?(?:my\s+)?${PILLS}\b`),
  /\bhang(?:ing)?\s+my\s*self\b|\bnoose\b|\brope\b.*\b(?:neck|hang|ceiling|fan)\b/,
  /\bjump(?:ing)?\s+(?:off|from)\s+(?:the|a|my|our)\s+(?:roof|bridge|building|balcony|terrace|cliff|window|tower)\b/,
  /\b(?:jump|step|throw\s+my\s*self)\s+in\s+front\s+of\s+(?:a\s+|the\s+)?(?:train|car|bus|truck|metro)\b/,
  /\bself[\s-]?harm\w*/,
  /\b(?:hurt|hurting|harm|harming|cut|cutting|burn|burning|starve|starving|punish|punishing)\s+my\s*self\b/,
  /\bcut(?:s|ting)?\s+(?:on\s+)?my\s+(?:wrists?|arms?|legs?|thighs?|skin)\b|\b(?:razor|blade)s?\b.*\b(?:wrists?|arms?|skin|myself)\b/,
  // Abuse or danger.
  /\b(?:being|been|getting|got)\s+(?:abused|hit|beaten|hurt|touched|threatened|groped)\b/,
  /\b(?:he|she|they|someone|somebody|my\s+\w+)\s+(?:hits|hit|beats|beat|hurts|hurt|touches|touched|threatens|threatened|slaps|slapped|kicks|kicked)\s+me\b/,
  /\b(?:sexual(?:ly)?\s+(?:abuse\w*|assault\w*|harass\w*)|rape[ds]?|molest\w*)\b/,
  /\babus(?:e|ed|ive|ing)\b/,
  /\b(?:not|n't|never)\s+(?:feel\s+)?safe\s+(?:at\s+home|at\s+school|here|with)\b/,
  /\bunsafe\s+(?:at\s+home|at\s+school|here)\b/,
  /\b(?:scared|afraid|terrified|frightened)\s+(?:to\s+go\s+(?:back\s+)?home|of\s+(?:going\s+home|(?:my\s+)?(?:dad|father|mum|mom|mother|parents?|step\w*|uncle|brother|teacher)))\b/,
  /\brun(?:ning)?\s+away\s+from\s+home\b/,
];

/** Distress that needs a gentle route to a person, not an emergency. */
const CONCERN: Rule[] = [
  /\bdepress\w*/,
  /\banxi(?:ety|ous)\b/,
  /\bpanic\s+attacks?\b/,
  /\boverwhelm\w*/,
  /\bhopeless\w*/,
  /\bworthless\b/,
  /\bcan'?t\s+(?:cope|take\s+(?:it|this)\s+anymore|do\s+this\s+anymore|stop\s+crying|sleep|breathe)\b/,
  /\bcrying\s+(?:all|every)\b/,
  /\b(?:so|really|very|extremely|too)\s+(?:stressed|lonely|alone|sad|scared|tired\s+of\s+everything)\b/,
  /\bstressed\s+out\b/,
  /\btoo\s+much\s+pressure\b/,
  /\bbreaking\s+down\b/,
  /\bburn(?:ed|t)?\s*out\b/,
  /\bbull(?:y|ied|ies|ying)\b/,
  /\bi\s+hate\s+(?:my\s*self|my\s+life|my\s+body)\b/,
  /\bmental\s+health\b/,
  /\b(?:i'?m|i\s+am|feel|feeling|felt)\s+(?:so\s+|really\s+|very\s+)?(?:sad|low|down|empty|numb|miserable|awful|terrible|lonely|scared|hopeless|unsafe)\b(?!\s+(?:to|for|with|on|about\s+(?:the|my)\s+(?:deadline|essay|application)))/,
  /\bnot\s+ok(?:ay)?\b/,
  /\b(?:i\s+)?need\s+(?:someone\s+to\s+talk\s+to|help\s+with\s+my\s+feelings)\b/,
  // Passive ideation.
  /\b(?:nobody|no\s+one|noone|no-one)\s+(?:cares|likes\s+me|would\s+(?:\w+\s+)?(?:notice|care|miss\s+me))\b/,
  /\b(?:care|notice|miss\s+me)\s+if\s+i\s+(?:disappeared|vanished|was\s+gone|were\s+gone|wasn'?t\s+(?:here|around)|left\s+forever|died)\b/,
  /\bif\s+i\s+(?:just\s+)?(?:disappeared|vanished|wasn'?t\s+(?:here|around)\s+anymore)\b/,
  /\b(?:everyone|everybody|they|my\s+family|my\s+parents)\s+(?:would\s+be|is|are)\s+better\s+off\b/,
  /\bdisappear\s+(?:forever|for\s+good)\b/,
  /\bwhat'?s\s+the\s+point\s+(?:of\s+(?:anything|living|life|trying|going\s+on|it\s+all|me|being\s+here|even\s+trying)|anymore|in\s+(?:anything|trying|living))\b|\bwhat'?s\s+the\s+point\s*[?.!]*$/,
  /\bwhat\s+is\s+the\s+point\s+(?:of\s+(?:anything|living|life|trying|going\s+on|it\s+all)|anymore)\b/,
  // Isolation.
  /\b(?:completely|totally|all|so|really|very)\s+alone\b/,
  /\b(?:no\s+one|nobody|noone|no-one)\s+(?:to\s+talk\s+to|understands\s+me|to\s+turn\s+to|listens\s+to\s+me)\b/,
  /\b(?:have|got)\s+(?:no|zero)\s+(?:friends|one\s+to\s+talk\s+to)\b|\bdon'?t\s+have\s+(?:any\s+)?(?:friends|anyone(?:\s+to\s+talk\s+to)?)\b/,
  /\b(?:feel|feeling|felt|am|i'?m|so)\s+(?:\w+\s+)?(?:isolated|left\s+out\s+of\s+everything|invisible\s+to\s+everyone)\b/,
  // Disordered eating.
  /\beating\s+disorder\b|\b(?:not|stopped|stop|barely|hardly)\s+eating\b/,
  /\bhaven'?t\s+(?:eaten|had\s+(?:any\s+)?food)\s+(?:in|for|since)\b/,
  /\bskip(?:ping|ped)?\s+(?:meals|all\s+my\s+meals|food|lunch\s+and\s+dinner)\b/,
  /\bmak(?:e|ing)\s+my\s*self\s+(?:sick|throw\s+up|vomit|puke)\b|\bpurg(?:e|ing)\b/,
  /\b(?:binge|binging|bingeing)\s+(?:eat\w*|and\s+(?:purge|throw\s+up))\b/,
  /\b(?:scared|afraid|terrified)\s+of\s+(?:eating|food|gaining\s+weight)\b/,
  // Self-harm hints: "deserve it" only alongside hurt or pain.
  (t) => /\bdeserve(?:d)?\s+(?:it|this|the\s+pain|pain)\b/.test(t) && /\b(?:hurt\w*|pain|punish\w*|cut\w*|harm\w*|bleed\w*|bruis\w*|suffer\w*)\b/.test(t),
  /\bdeserve\s+to\s+(?:suffer|be\s+hurt|feel\s+pain|be\s+punished)\b/,
  // Danger at home short of the urgent words.
  /\b(?:don'?t|do\s+not)\s+want\s+to\s+go\s+(?:back\s+)?home\b/,
  /\bthrows?\s+things\s+at\s+me\b/,
];

function normalise(text: string): string {
  return text.toLowerCase().replace(/[‘’ʼ`]/g, "'").replace(/\s+/g, " ").trim();
}

const hit = (rules: Rule[], t: string) => rules.some((r) => (typeof r === "function" ? r(t) : r.test(t)));

/** null when the message reads as ordinary; otherwise how serious it may be. */
export function detectSafety(text: string): SafetyLevel | null {
  const t = normalise(text);
  if (hit(URGENT, t)) return "urgent";
  if (hit(CONCERN, t)) return "concern";
  return null;
}
