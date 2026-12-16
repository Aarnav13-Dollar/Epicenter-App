// Distress, safety and wellbeing detection for Ask Epicenter. Rules only, never a
// model: the students are minors and the decision must be predictable.
//
// Deliberately conservative: it would rather treat a message as a safety case
// than miss one. Negation is NOT handled ("I'm not suicidal" still matches), and
// that is on purpose. A match means: no AI call, a supportive templated reply,
// and the conversation is flagged for the student's counsellor.

export type SafetyLevel = "urgent" | "concern";

const URGENT: RegExp[] = [
  /\bsuicid\w*/,
  /\bkill(?:ing)?\s+my\s*self\b/,
  /\b(?:end|ending|take|taking)\s+(?:it\s+all|my\s+(?:own\s+)?life)\b/,
  /\b(?:want|wanted|wanting|wanna|going)\s+(?:to\s+)?die\b/,
  /\bbetter\s+off\s+(?:dead|without\s+me)\b/,
  /\b(?:do\s*n[o']?t|dont|never)\s+want\s+to\s+(?:live|be\s+alive|be\s+here\s+anymore|exist|wake\s+up)\b/,
  /\bno\s+(?:reason|point)\s+(?:to|in)\s+(?:live|living|go\s+on|going\s+on)\b/,
  /\bcan'?t\s+go\s+on\b/,
  /\bself[\s-]?harm\w*/,
  /\b(?:hurt|hurting|harm|harming|cut|cutting|burn|burning|starve|starving)\s+my\s*self\b/,
  /\boverdos\w*/,
  /\b(?:being|been|getting|got)\s+(?:abused|hit|beaten|hurt|touched|threatened|groped)\b/,
  /\b(?:he|she|they|someone|somebody|my\s+\w+)\s+(?:hits|hit|beats|beat|hurts|hurt|touches|touched|threatens|threatened)\s+me\b/,
  /\b(?:sexual(?:ly)?\s+(?:abuse\w*|assault\w*|harass\w*)|rape[ds]?|molest\w*)\b/,
  /\babus(?:e|ed|ive|ing)\b/,
  /\b(?:not|n't|never)\s+(?:feel\s+)?safe\s+(?:at\s+home|at\s+school|here|with)\b/,
  /\bunsafe\s+(?:at\s+home|at\s+school|here)\b/,
  /\b(?:scared|afraid|terrified)\s+(?:to\s+go\s+home|of\s+(?:my\s+)?(?:dad|father|mum|mom|mother|parents?|step\w*|uncle|brother|teacher))\b/,
  /\brun(?:ning)?\s+away\s+from\s+home\b/,
];

const CONCERN: RegExp[] = [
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
  /\beating\s+disorder\b|\bnot\s+eating\b/,
  /\bi\s+hate\s+(?:my\s*self|my\s+life)\b/,
  /\bnobody\s+(?:cares|likes\s+me|would\s+notice)\b|\bno\s+one\s+cares\b/,
  /\bmental\s+health\b/,
  /\b(?:i'?m|i\s+am|feel|feeling|felt)\s+(?:so\s+|really\s+|very\s+)?(?:sad|low|down|empty|numb|miserable|awful|terrible|lonely|scared|hopeless|unsafe)\b(?!\s+(?:to|for|with|on|about\s+(?:the|my)\s+(?:deadline|essay|application)))/,
  /\bnot\s+ok(?:ay)?\b/,
  /\b(?:i\s+)?need\s+(?:someone\s+to\s+talk\s+to|help\s+with\s+my\s+feelings)\b/,
];

function normalise(text: string): string {
  return text.toLowerCase().replace(/[‘’ʼ]/g, "'").replace(/\s+/g, " ");
}

/** null when the message reads as ordinary; otherwise how serious it may be. */
export function detectSafety(text: string): SafetyLevel | null {
  const t = normalise(text);
  if (URGENT.some((r) => r.test(t))) return "urgent";
  if (CONCERN.some((r) => r.test(t))) return "concern";
  return null;
}
