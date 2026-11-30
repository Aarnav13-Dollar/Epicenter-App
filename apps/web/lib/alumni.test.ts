import { describe, expect, it } from "vitest";
import { NO_FILTERS, classLabel, composeReason, filterAlumni, isLinkedInUrl, type AlumniProfile } from "./alumni";

const a = (o: Partial<AlumniProfile>): AlumniProfile => ({
  id: "1", full_name: "A", indus_graduation_year: 2024, university_name: "UCL", course: "Economics", class_year: 2027, country: "United Kingdom",
  current_position: null, linkedin_url: null, bio: null, open_to_mentoring: true, help_topics: [], is_demo: true, is_published: true, university_id: null, avatar_url: null, ...o,
});
const all = [a({}), a({ id: "2", full_name: "B", country: "Canada", open_to_mentoring: false, indus_graduation_year: 2020 })];

describe("alumni directory", () => {
  it.each([[{}, 2], [{ query: "canada" }, 1], [{ mentoring: true }, 1], [{ year: "2020" }, 1], [{ university: "LSE" }, 0]])("%j", (f, n) => {
    expect(filterAlumni(all, { ...NO_FILTERS, ...f })).toHaveLength(n as number);
  });
  it("keeps a composed reason within the limit", () => {
    expect(composeReason("Why", "UCAS")).toBe("Help with: UCAS. Why");
    expect(composeReason("x".repeat(600), "UCAS")).toHaveLength(500);
  });
  it("labels class years", () => expect(classLabel(2029)).toBe("Class of '29"));
  it("accepts only https LinkedIn profiles", () => {
    expect(isLinkedInUrl("https://www.linkedin.com/in/x/")).toBe(true);
    expect(isLinkedInUrl("javascript:alert(1)")).toBe(false);
    expect(isLinkedInUrl("https://linkedin.com.evil.test/in/x")).toBe(false);
  });
});
