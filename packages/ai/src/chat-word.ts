// Gemini wording for Ask Epicenter. Called only when aiEnabled("student_chat"),
// only for answers built from retrieved records, and never for safety or refusal
// replies. Returns null when the wording fails a check, so the caller keeps the
// templated answer. Server-only.
import { generate } from "./client";
import { rejectWording } from "./chat-grounding";
import type { ChatAnswer } from "./chat-types";

const SYSTEM = [
  "You are Demis, Epicenter's calm assistant inside a school's college-counselling platform. The user is a secondary-school student, often under 18.",
  "Answer ONLY from the RECORDS and the DRAFT ANSWER given. Never add a fact, number, date, ranking, university detail or deadline that is not in them.",
  "If the records don't answer the question, say plainly that it isn't in Epicenter's data and suggest asking their counsellor.",
  "Address the student as \"you\". Plain sentences, at most 120 words, no headings, no markdown tables.",
  "You cannot take actions. You may suggest a next step they can take themselves.",
  "Never write any part of an essay, personal statement, supplement or paper, not even an example sentence. You may explain and coach.",
].join("\n");

export function wordingPrompt(question: string, answer: Pick<ChatAnswer, "text" | "records">): string {
  return `QUESTION:\n${question}\n\nRECORDS (JSON, the only facts you may use):\n${JSON.stringify(answer.records)}\n\nDRAFT ANSWER (correct, rule-written):\n${answer.text}\n\nRewrite the draft answer so it reads naturally and answers the question directly. Keep every fact exactly as given.`;
}

/** The facts the wording is checked against: the records and the templated text. */
export const factsText = (answer: Pick<ChatAnswer, "text" | "records">) => `${answer.text}\n${JSON.stringify(answer.records)}`;

export async function wordAnswer(question: string, answer: ChatAnswer): Promise<{ text: string } | { rejected: string }> {
  const out = (await generate({ prompt: wordingPrompt(question, answer), system: SYSTEM, temperature: 0.3 })).trim();
  const reason = rejectWording(question, out, factsText(answer));
  return reason ? { rejected: reason } : { text: out };
}
