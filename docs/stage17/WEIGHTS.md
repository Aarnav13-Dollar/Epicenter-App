# Stage 17: proposed default weights (for Aarnav's review)

Chosen from counselling logic, **not** tuned to `evals/recommendations` (its rankings are Claude's draft, not counsellor-confirmed). All live in `FIT_CONFIG` / `FUNDING_CONFIG` (`packages/ai/src/score-university-fit.ts`, `packages/ai/src/funding.ts`), so each is a one-line change.

## Score (0–100)

| Weight | Default | Reason |
|---|---|---|
| Academic / course / preference / signals | 34 / 24 / 28 / 14 | Unchanged from Stage 12, so a student who answers none of the new questions sees exactly the same list. |
| Prestige, priority **high** | 18 points onto QS rank | A student who says rank matters should see it move the list visibly, but grades and course must still outweigh it (18 < 34 academic). |
| Prestige, priority **medium** | 8 points | Enough to break ties towards stronger names without reordering a well-matched list. |
| Prestige, priority **low** / unanswered | 0 | "Low" means don't chase rank; unanswered must not change anything (backwards compatible). |
| Rank curve | `1 − ln(rank)/ln(400)` | Differences near the top (5 vs 50) matter more to families than 300 vs 350. |
| Career goal | 8 points (70% course, 30% verified outcomes) | A career goal is real evidence of interest, but weaker than the stated major (24), so it nudges rather than overrides. Unrecognised text adds nothing. |
| Prestige and career points | taken proportionally from the four base weights | Keeps the total at 100, so fit % stays comparable between students. |
| SAT/ACT share of academic | 30% when IB is compared with a published requirement; 60% when IB evidence is only provisional | A published test range is direct evidence where the university publishes no IB figure (most US universities); where it does, IB stays the main evidence for an IB student. |
| SAT/ACT position | 25th pct → 0.45, mid → 0.60, 75th → 0.75 | Mirrors the IB curve (meeting the requirement ≈ 0.6). |
| SAT/ACT band rule | Below the range → reach; at/above the middle can lift a provisional reach to target, never to safety | A published range is a requirement-like fact, but one test alone shouldn't call anything a safety. |
| Missing required entrance exam | −15 points, band forced to reach, excluded from "competitive" | Without the exam the student can't be admitted, so it must stop looking like a likely option, but it stays visible so the student sees why. |

## Funding

| Rule | Default | Reason |
|---|---|---|
| When funding is assessed | Only when `financial_aid_needed` is true | Counsellors raise funding when the family needs it; otherwise it's noise. |
| Budget penalty with a verified route | Removed (budget parts skipped, not scored 1) | A route makes cost a solvable problem, not a reason to drop the university. Skipping rather than rewarding means a funded university isn't ranked above an equally good cheap one. |
| International full-need route | Needs need-blind **and** meets-full-need for internationals, both verified true | Need-aware admissions or partial aid aren't routes a counsellor would promise. |
| Domestic full-need route | US universities only; US citizens or green card holders | Domestic aid rules are about US citizenship/permanent residence. |
| Low public tuition | Public university with verified international tuition ≤ $10,000 a year | Roughly what an aided Indian family can cover from savings plus a modest loan; ETH-like fees qualify, typical Dutch non-EU fees don't. |
| Aid follows admission | No route when predicted IB is more than 2 below the published requirement, or below 38 at the most selective universities with no IB figure, or SAT/ACT below the published range (unless another score is in range) | A counsellor wouldn't present aid at a university the student almost certainly won't be admitted to. |
| IB and SAT minimums on a scheme | Treated as alternatives (either passes) | Scholarship pages usually list them side by side for different curricula. Data should use `eligibility_notes` if a scheme needs both. |
| Income caps | The whole band must sit under the cap | A band that straddles the cap is "check with your counsellor", never a route. |
| FX | Coarse fixed rates, comparison only, never displayed | Good enough to compare a cap or a fee to a band; flagged as approximate. |

**Review needed:** Aarnav (product), and an Indus counsellor for the prestige weights and the "aid follows admission" thresholds.
