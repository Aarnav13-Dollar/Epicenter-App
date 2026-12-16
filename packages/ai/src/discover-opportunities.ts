// Discovery agent. Finds candidates with Gemini and Google Search grounding.
// The only inputs are three fixed vocabulary values, so no student data can be
// in a query. Output is never shown to a student: a person reviews each one.
import { GoogleGenAI } from "@google/genai";
import { z } from "zod";
import { GEMINI_MODEL } from "./client";
import { OPP_GRADES, OPP_SUBJECTS, OPP_TYPES, SCHOOL_ONLY, SELF_DIRECTED, VERTICALS, type OppSubject, type OppType, type Vertical } from "./opportunity-types";

const keys = <T extends string>(o: Record<T, string>) => Object.keys(o) as [T, ...T[]];
export const DISCOVERY_INPUT = z.object({ subject: z.enum(keys(OPP_SUBJECTS)), type: z.enum(keys(OPP_TYPES)).refine((t) => !SELF_DIRECTED.includes(t) && !SCHOOL_ONLY.includes(t)), grade: z.union([z.literal(9), z.literal(10), z.literal(11), z.literal(12)]) }).strict();
export type DiscoveryInput = { subject: OppSubject; type: OppType; grade: (typeof OPP_GRADES)[number] };

const https = z.url().refine((u) => u.startsWith("https://"));
const CANDIDATE = z.object({
  title: z.string().min(3).max(160), organiser: z.string().min(2).max(120), vertical: z.enum(keys(VERTICALS)),
  grades: z.array(z.number().int().min(6).max(12)).min(1).max(7).catch([11, 12]),
  india_eligible: z.boolean().nullable().catch(null), eligibility_notes: z.string().max(300).nullable().catch(null),
  cost_type: z.enum(["free", "paid"]).catch("paid"), cost_note: z.string().max(200).nullable().catch(null), pay_to_play: z.boolean().catch(false),
  effort_hours: z.number().int().min(1).max(500).catch(20), format: z.enum(["online", "in_person", "hybrid"]).catch("online"),
  deadline: z.string().regex(/^20\d\d-\d\d-\d\d$/).refine((d) => !Number.isNaN(Date.parse(d))).nullable().catch(null),
  official_url: https, value_note: z.string().max(240).nullable().catch(null),
});
export type Candidate = z.infer<typeof CANDIDATE> & { vertical: Vertical };

/** Pulls the JSON array out of a grounded answer and keeps only valid items. */
export function parseCandidates(text: string): Candidate[] {
  const a = text.indexOf("["); const b = text.lastIndexOf("]");
  if (a < 0 || b <= a) return [];
  try {
    const raw: unknown = JSON.parse(text.slice(a, b + 1));
    return Array.isArray(raw) ? raw.flatMap((x) => { const p = CANDIDATE.safeParse(x); return p.success ? [p.data] : []; }) : [];
  } catch { return []; }
}
export function discoveryPrompt(input: DiscoveryInput): string {
  const { subject, type, grade } = DISCOVERY_INPUT.parse(input);
  return [
    `Search the web for ${OPP_TYPES[type].toLowerCase()} opportunities in ${OPP_SUBJECTS[subject]} for Grade ${grade} school students, open to students in India or internationally.`,
    "Use official organiser pages only. Return ONLY a JSON array of up to 8 objects with keys:",
    `title, organiser, vertical (${keys(VERTICALS).join("|")}), grades (numbers), india_eligible (true|false|null if the page does not say), eligibility_notes, cost_type (free|paid), cost_note, pay_to_play (true for expensive programmes with little admissions value), effort_hours (estimate), format (online|in_person|hybrid), deadline (YYYY-MM-DD only if the official page states this cycle's date, otherwise null), official_url (https), value_note.`,
    "Never guess a deadline or a link. Leave out anything you did not find on an official page. Never use an em dash.",
  ].join("\n");
}
export interface DiscoveryResult { candidates: Candidate[]; sources: string[]; searches: number }
export async function discoverOpportunities(input: DiscoveryInput): Promise<DiscoveryResult> {
  const prompt = discoveryPrompt(input);
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) throw new Error("GEMINI_API_KEY is not set.");
  const ai = new GoogleGenAI({ apiKey });
  for (let attempt = 1; ; attempt++) {
    try {
      const res = await ai.models.generateContent({ model: GEMINI_MODEL, contents: prompt, config: { tools: [{ googleSearch: {} }], temperature: 0.2 } });
      const meta = res.candidates?.[0]?.groundingMetadata;
      const sources = (meta?.groundingChunks ?? []).flatMap((c) => (c.web?.uri ? [c.web.uri] : []));
      // No grounding means the model answered from memory. Nothing from memory enters the queue.
      return { candidates: sources.length ? parseCandidates(res.text ?? "") : [], sources: [...new Set(sources)].slice(0, 12), searches: meta?.webSearchQueries?.length ?? 0 };
    } catch (err) {
      const status = (err as { status?: number }).status;
      // A 429 here is usually the daily quota, which retrying only wastes.
      if (attempt >= 4 || (status !== 503 && status !== 500)) throw err;
      await new Promise((r) => setTimeout(r, 1500 * 2 ** (attempt - 1)));
    }
  }
}
