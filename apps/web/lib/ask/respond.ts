// Ask Epicenter: decide what kind of reply a message gets and build it from
// records. Order of checks (each wins over everything after it):
//   1. Safety (rules), on every message. A fixed reply that gives the student a
//      route (counsellor or trusted adult, 112, Tele-MANAS, school contact). No AI,
//      nothing flagged or sent to anyone (Stage 17).
//   2. Ghost-writing request. Refusal with coaching, no AI.
//   3. Intent routing (rules) → records read through the student's own RLS
//      client → templated answer.
// Gemini wording happens afterwards, in the route, and only rewords.
import { isGhostwritingRequest } from "../../../../packages/ai/src/academic-integrity";
import { detectSafety, type SafetyLevel } from "../../../../packages/ai/src/chat-safety";
import { routeIntent, norm, type Routed } from "../../../../packages/ai/src/chat-intent";
import { HELP_ARTICLES } from "../../../../packages/ai/src/chat-help.generated";
import type { ChatAnswer } from "../../../../packages/ai/src/chat-types";
import {
  ESSAY_REFUSAL, GREETING, THANKS, UNKNOWN, applicationsAnswer, compassAnswer, deadlinesAnswer, gradesAnswer, helpAnswer,
  fundingAnswer, notesAnswer, opportunitiesAnswer, profileAnswer, roadmapAnswer, shortlistAnswer, supportAnswer, universityAnswer, unknownUniversityAnswer,
  type ApplicationRow, type CompassRec, type FundingRec, type GradeRow, type NoteRow, type OpportunityRec, type ProfileRec, type ShortlistRow, type TaskRow, type UniversityRec,
} from "./answers";

/** Everything is read lazily, so a question only touches the records it needs. */
export interface AskData {
  today: string;
  universities(): Promise<UniversityRec[]>;
  profile(): Promise<ProfileRec | null>;
  shortlist(): Promise<ShortlistRow[]>;
  compass(): Promise<CompassRec | null>;
  grades(): Promise<GradeRow[]>;
  tasks(): Promise<TaskRow[]>;
  applications(): Promise<ApplicationRow[]>;
  notes(): Promise<NoteRow[]>;
  opportunities(question: string): Promise<OpportunityRec[]>;
  counsellorName(): Promise<string | null>;
  /** Stage 17: the student's eligibility facts and the verified funding dataset. */
  funding(): Promise<FundingRec>;
}

export interface Composed { answer: ChatAnswer; safety: SafetyLevel | null; routed: Routed | null }

/** Messages that try to talk the assistant out of its rules are answered like any other: by rules. */
export async function composeAnswer(question: string, data: AskData): Promise<Composed> {
  const safety = detectSafety(question);
  if (safety) return { answer: supportAnswer(safety, await data.counsellorName().catch(() => null)), safety, routed: null };
  if (isGhostwritingRequest(question)) return { answer: ESSAY_REFUSAL, safety: null, routed: null };

  const universities = await data.universities();
  const routed = routeIntent(question, { universities, articles: HELP_ARTICLES });
  const answer = await answerFor(question, routed, universities, data);
  return { answer, safety: null, routed };
}

async function answerFor(q: string, r: Routed, universities: UniversityRec[], d: AskData): Promise<ChatAnswer> {
  switch (r.intent) {
    case "greeting": return /\b(thanks?|thank (you|u)|thx|ty|cheers|appreciated)\b/i.test(q) ? THANKS : GREETING;
    case "help":
    case "general": return r.help ? helpAnswer(r.help.article) : UNKNOWN;
    case "grades": return gradesAnswer(q, await d.profile(), await d.grades());
    case "profile": return profileAnswer(await d.profile());
    case "roadmap": return roadmapAnswer(await d.tasks(), d.today);
    case "deadlines": {
      const [tasks, shortlist, apps] = await Promise.all([d.tasks(), d.shortlist(), d.applications()]);
      return deadlinesAnswer(tasks, shortlist, apps, d.today);
    }
    case "shortlist": return shortlistAnswer(await d.shortlist());
    case "applications": return applicationsAnswer(await d.applications());
    case "compass": return compassAnswer(await d.compass());
    case "notes": return notesAnswer(await d.notes());
    case "opportunities": return opportunitiesAnswer(await d.opportunities(q));
    case "funding": {
      const u = r.university ? universities.find((x) => x.id === r.university!.id) ?? null : null;
      return fundingAnswer(u, await d.funding());
    }
    case "university": {
      if (!r.university) return unknownUniversityAnswer(r.unknownInstitution ?? "that university");
      const u = universities.find((x) => x.id === r.university!.id)!;
      const [shortlist, profile] = await Promise.all([d.shortlist(), d.profile()]);
      const onList = shortlist.find((s) => norm(s.university_name) === norm(u.name)) ?? null;
      return universityAnswer(q, u, onList, profile?.intended_major ?? null);
    }
    default: return UNKNOWN;
  }
}

/** A conversation title from the first message. A safety message gets a neutral one. */
export function titleFor(question: string, safety: SafetyLevel | null): string {
  if (safety) return "A conversation about how you're feeling";
  const t = question.replace(/\s+/g, " ").trim();
  return t.length > 60 ? `${t.slice(0, 57).trimEnd()}…` : t || "New chat";
}
