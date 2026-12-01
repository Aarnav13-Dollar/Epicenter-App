import { describe, expect, it } from "vitest";
import { readdirSync } from "node:fs";
import { PARENT_NAV } from "./family";
import { homeFor, isStaff, isUserRole } from "./roles";
import { filterNotesForAudience } from "./student-context";

describe("a parent's pages", () => {
  it("are these four and no more", () => expect(PARENT_NAV.map(([l, h]) => `${l} ${h}`)).toEqual(["Dashboard /parent", "Profile /parent/profile", "Compass /parent/compass", "Counsellor notes /parent/notes"]));
  it("and no other route exists under /parent", () => expect(readdirSync(new URL("../app/parent/", import.meta.url), { withFileTypes: true }).filter((d) => d.isDirectory()).map((d) => d.name).sort()).toEqual(["compass", "notes", "profile"]));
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
