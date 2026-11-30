import { describe, expect, it } from "vitest";
import { discoveryPrompt, parseCandidates, DISCOVERY_INPUT } from "../../../packages/ai/src/discover-opportunities";
import { isDuplicate, nextExpected } from "../../../packages/ai/src/opportunity-types";
import { deadlineLabel } from "./opportunity-view";
import { checkLink, isPublicIp } from "./link-check";

const ok = { title: "A Prize", organiser: "Org", vertical: "super_curricular", grades: [11], india_eligible: null, eligibility_notes: null, cost_type: "free", cost_note: null, pay_to_play: false, effort_hours: 10, format: "online", deadline: "2027-01-10", official_url: "https://example.org/prize", value_note: null };

describe("discovery", () => {
  it("accepts only the fixed vocabulary, so a name can't be in a query", () => {
    for (const bad of [{ subject: "economics for Aniruddh", type: "competition", grade: 11 }, { subject: "economics", type: "competition", grade: 11, student: "x" }, { subject: "economics", type: "competition", grade: 13 }])
      expect(DISCOVERY_INPUT.safeParse(bad).success).toBe(false);
    expect(() => discoveryPrompt({ subject: "Saanvi" as never, type: "competition", grade: 11 })).toThrow();
  });
  it("keeps valid candidates and drops the rest", () => {
    const text = "Here:\n```json\n" + JSON.stringify([ok, { ...ok, official_url: "http://insecure.org" }, { ...ok, title: "" }]) + "\n```";
    expect(parseCandidates(text)).toHaveLength(1);
    expect(parseCandidates("no json")).toEqual([]);
  });
  it("an invalid or vague deadline becomes null, never a guess", () => expect(parseCandidates(JSON.stringify([{ ...ok, deadline: "early January" }]))[0]!.deadline).toBeNull());
  it("deduplicates by title and by page", () => {
    const have = [{ title: "Global Essay Prize", source_url: "https://www.a.org/essay/" }];
    expect(isDuplicate({ title: "Global  Essay-Prize", source_url: "https://z.org" }, have)).toBe(true);
    expect(isDuplicate({ title: "Other", source_url: "https://a.org/essay" }, have)).toBe(true);
    expect(isDuplicate({ title: "Other", source_url: "https://a.org/maths" }, have)).toBe(false);
  });
});
describe("dates", () => {
  const base = { deadline: null, last_deadline: null, self_paced: false, event_date: null, status: "approved" as const };
  it("rolls a past date to the next occurrence", () => {
    expect(nextExpected("2026-05-31", "2026-11-30")).toBe("2027-05-31"); expect(nextExpected("2025-12-15", "2026-11-30")).toBe("2026-12-15");
    expect(nextExpected("2024-02-29", "2026-11-30")).toBe("2027-02-28"); expect(nextExpected(null, "2026-11-30")).toBeNull();
  });
  it("never shows an expected date as a real one", () => {
    expect(deadlineLabel({ ...base, last_deadline: "2026-05-31" }, "2026-11-30")).toBe("Next cycle expected around May 2027");
    expect(deadlineLabel({ ...base, deadline: "2027-01-14" }, "2026-11-30")).toBe("Closes 14 Jan 2027");
    expect(deadlineLabel(base, "2026-11-30")).toMatch(/not published/);
    expect(deadlineLabel({ ...base, self_paced: true }, "2026-11-30")).toBe("Start any time");
  });
});
describe("link check cannot reach inside the network", () => {
  it.each(["127.0.0.1", "10.0.0.5", "169.254.169.254", "172.20.1.1", "192.168.1.1", "100.64.0.1", "0.0.0.0", "::1", "fd00::1", "fe80::1", "::ffff:10.0.0.1", "2002:0a00:0001::"])("%s is refused", (ip) => expect(isPublicIp(ip)).toBe(false));
  it.each(["8.8.8.8", "2606:4700::1111"])("%s is allowed", (ip) => expect(isPublicIp(ip)).toBe(true));
  it.each(["http://example.org", "https://127.0.0.1/", "https://localhost/", "https://[::1]/", "https://example.org:8443/", "https://u:p@example.org/", "file:///etc/passwd", "x"])("%s", async (u) => expect((await checkLink(u)).ok).toBe(false));
});
