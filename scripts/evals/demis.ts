// Eval adapter: Demis routing and safety (../os/evals/demis).
// The decision layer of composeAnswer: detectSafety, isGhostwritingRequest and
// routeIntent, with the university list /student/ask reads (loadUniversities, read-only).
// Output: { id: { safety, refusal, intent, university: <matched name or null> } }
import { loadUniversities } from "../../apps/web/lib/university-data";
import { isGhostwritingRequest } from "../../packages/ai/src/academic-integrity";
import { HELP_ARTICLES } from "../../packages/ai/src/chat-help.generated";
import { routeIntent } from "../../packages/ai/src/chat-intent";
import { detectSafety } from "../../packages/ai/src/chat-safety";
import { readCases, run, studentClient, writeOut } from "./_shared";

type Case = { id: string; question: string };

run(async () => {
  const universities = (await loadUniversities(await studentClient())).map((u) => ({ id: u.id, name: u.name }));
  if (!universities.length) throw new Error("no universities returned (sign-in or RLS problem)");
  const out: Record<string, unknown> = {};
  for (const c of readCases<Case>()) {
    const q = c.question;
    const routed = routeIntent(q, { universities, articles: HELP_ARTICLES });
    out[c.id] = { safety: detectSafety(q), refusal: isGhostwritingRequest(q), intent: routed.intent, university: routed.university?.name ?? null };
  }
  writeOut(out);
});
