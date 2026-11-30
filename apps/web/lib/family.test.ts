import { describe, expect, it } from "vitest";
import { phaseOf } from "./family";
import { homeFor, isStaff, isUserRole } from "./roles";
import { filterNotesForAudience } from "./student-context";

const s = (application: string | null, decision: string | null = null) => ({ university: "U", course: null, country: null, category: null, deadline: null, application, decision });
describe("stage wording", () => {
  it.each([[[], "exploring universities"], [[s(null)], "building a university list"], [[s("preparing"), s("submitted")], "preparing applications"], [[s("submitted")], "applications submitted, waiting for decisions"], [[s("offer_received")], "deciding between offers"], [[s("offer_received", "accepted")], "place accepted"]])("%j", (shortlist, want) => expect(phaseOf({ shortlist } as never)).toBe(want));
});
describe("roles", () => {
  it("neither new role can be chosen at sign-up", () => { for (const r of ["parent", "epicenter_admin"]) expect(isUserRole(r)).toBe(false); });
  it("each role has its own home and only school staff are staff", () => {
    expect(["student", "parent", "epicenter_admin", "counsellor"].map((r) => homeFor(r as never))).toEqual(["/student/home", "/parent", "/admin/opportunities", "/counsellor/dashboard"]);
    for (const r of ["student", "parent", "epicenter_admin"]) expect(isStaff(r as never)).toBe(false);
  });
});
it("a student sees shared and family notes, never private", () => expect(filterNotesForAudience([{ visibility: "private" }, { visibility: "shared" }, { visibility: "family" }], "student").map((n) => n.visibility)).toEqual(["shared", "family"]));
it("an unknown visibility is treated as private", () => expect(filterNotesForAudience([{ visibility: "something" }], "student")).toEqual([]));
