// Phrasing step of the recommendation engine. Gemini rewrites computed reasons;
// anything that adds a number or talks about admission odds is discarded and
// the plain computed reasons are shown instead.
import { z } from "zod";
import { generate } from "./client";
import type { FitReason } from "./score-university-fit";

export interface FitExplanation { line: string; paragraph: string }

const ODDS = /\b(chances?|probabilit\w*|odds|likelihood|likely|guarantee\w*|will (?:get|be) (?:in|admitted|accepted))\b/i;

export function isGroundedExplanation(text: string, reasons: FitReason[], name: string): boolean {
  if (ODDS.test(text) || text.includes("%")) return false;
  const allowed = new Set(`${name} ${reasons.map((r) => r.text).join(" ")}`.match(/\d+/g) ?? []);
  return (text.match(/\d+/g) ?? []).every((n) => allowed.has(n));
}

const SCHEMA = z.array(z.object({ id: z.string(), line: z.string().min(1).max(220), paragraph: z.string().min(1).max(700) }));

export async function explainFits(
  items: { id: string; name: string; reasons: FitReason[] }[],
): Promise<Record<string, FitExplanation>> {
  try {
    const raw = await generate({
      system: [
        "You phrase pre-computed reasons why a university may suit a student. Address the student's profile neutrally.",
        "Use ONLY the reasons given for that university. Add no facts, numbers, rankings or advice. Never mention admission chances or likelihood.",
        "line: one short sentence. paragraph: 2-3 sentences, including any drawback given. Never use an em dash.",
      ].join("\n"),
      prompt: `Return ONLY a JSON array of {"id","line","paragraph"}.\n${JSON.stringify(items.map((i) => ({ id: i.id, name: i.name, reasons: i.reasons.map((r) => r.text) })))}`,
      temperature: 0.2,
      json: true,
    });
    const parsed = SCHEMA.safeParse(JSON.parse(raw));
    if (!parsed.success) return {};
    const out: Record<string, FitExplanation> = {};
    for (const e of parsed.data) {
      const item = items.find((i) => i.id === e.id);
      if (item && isGroundedExplanation(`${e.line} ${e.paragraph}`, item.reasons, item.name)) {
        out[e.id] = { line: e.line, paragraph: e.paragraph };
      }
    }
    return out;
  } catch {
    return {};
  }
}
