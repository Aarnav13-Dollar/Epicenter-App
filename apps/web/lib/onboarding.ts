// Student onboarding — 8 steps (SU1 Screens 2-8, plus the Stage 10 name step
// ahead of them). Plain form only in Stage 3; AI tag extraction on the
// free-text steps landed in Phase 5, then was removed again in Stage 10.
export const ONBOARDING_STEPS = [
  {
    key: "name",
    question: "What's your name?",
    subtitle: "So we know what to call you.",
  },
  {
    key: "age",
    question: "How old are you?",
    subtitle: "This helps us tailor guidance to you.",
  },
  {
    key: "grade",
    question: "What grade are you in?",
    subtitle: "Confirm what we have on file.",
  },
  {
    key: "subjects",
    question: "What subjects do you take?",
    subtitle: "Pick your six IB Diploma subjects and each one's level.",
  },
  {
    key: "hobbies",
    question: "What hobbies or interests do you have?",
    subtitle: "In your own words.",
  },
  {
    key: "major",
    question: "What's your intended major?",
    subtitle: "No preset list, however you'd describe it.",
  },
  {
    key: "extracurriculars",
    question: "What does your EC list look like?",
    subtitle: "Add each activity separately, with a role and duration if you have one.",
  },
  {
    // Stage 17: funding answers. All optional; recommendations ask for what's missing.
    key: "funding",
    question: "Where could you study, and what can your family afford?",
    subtitle: "Scholarships and fee rates depend on these. Answer what you're comfortable with; you can change them later on My Profile.",
  },
] as const;

export const TOTAL_STEPS = ONBOARDING_STEPS.length;

// Split free text into a clean list (one per line or comma-separated).
export function splitList(raw: string): string[] {
  return raw
    .split(/[\n,]+/)
    .map((s) => s.trim())
    .filter(Boolean);
}
