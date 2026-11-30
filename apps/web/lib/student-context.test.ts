import { describe, expect, it } from "vitest";
import { contextToText, describeBasis, filterNotesForAudience, hashContext, ibPredicted, buildStudentContext, type StudentContextBundle } from "./student-context";
import { isGroundedExplanation } from "../../../packages/ai/src/explain-fit";

const SECRET = "family cannot afford overseas fees";
const notes = [
  { id: "1", visibility: "shared", type: "meeting", final_text: "Likes economics" },
  { id: "2", visibility: "private", type: "meeting", final_text: SECRET },
];
// Deliberately leaky client: ignores every filter, as if RLS were broken.
const leaky = {
  from: (t: string) => {
    const r = { data: t === "notes" ? notes : t.startsWith("student_") || t === "compass_releases" ? null : [], error: null };
    const q: Record<string, unknown> = { then: (ok: (v: unknown) => void) => ok(r), maybeSingle: async () => r };
    for (const m of ["select", "eq", "in", "order", "limit"]) q[m] = () => q;
    return q;
  },
} as never;

describe("private notes and the student run", () => {
  it("never enter a student bundle, its text or its hash, even if the query layer leaks", async () => {
    const b = await buildStudentContext(leaky, "s", "student");
    expect(contextToText(b)).not.toContain(SECRET);
    const clean: StudentContextBundle = { ...b, notes: [notes[0]] };
    expect(hashContext(b)).toBe(hashContext(clean));
    expect(describeBasis(b, true)).not.toMatch(/private/);
  });
  it("are included for a counsellor", async () => {
    expect(contextToText(await buildStudentContext(leaky, "s", "counsellor"))).toContain(SECRET);
  });
  it("filter keeps only shared", () => {
    expect(filterNotesForAudience(notes, "student").map((n) => n.id)).toEqual(["1"]);
  });
});

describe("ibPredicted", () => {
  it.each([[{ "IB Predicted": 41 }, 41], [{ PSAT: 1380 }, null], [{ "IB Predicted": 7 }, null], [null, null]])("%j", (s, want) => {
    expect(ibPredicted(s as never)).toBe(want);
  });
});

describe("isGroundedExplanation", () => {
  const reasons = [{ code: "x", polarity: "positive" as const, text: "Predicted IB 41 against a published typical requirement of 38" }];
  it.each([
    ["A predicted 41 sits above the 38 asked for.", true],
    ["Ranked 8 in the world.", false],
    ["You have a strong chance here.", false],
    ["You are likely to get in.", false],
  ])("%s -> %s", (t, ok) => expect(isGroundedExplanation(t, reasons, "UCL")).toBe(ok));
});
