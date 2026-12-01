// Routes per role. Fixture accounts only. Passwords here are the published test ones.
export const PW = "Test-Passw0rd!";
export const S13 = "13000000-0000-0000-0000-000000000001";
export const ANIRUDDH = "7c974143-f85c-4cce-91ed-be69050f1629";
const st = (id) => ["", "/notes", "/compass", "/plan", "/roadmap", "/universities", "/shortlist", "/applications", "/documents", "/family"].map((x) => `/counsellor/students/${id}${x}`);
export const ROLES = {
  student: { email: "s13-student@epicenter-test.dev", home: "/student/home", routes: ["/student/home", "/student/roadmap", "/student/assessments", "/student/assessments/interests", "/student/assessments/university_life", "/student/builder", "/student/builder/browse", "/student/notes", "/student/universities", "/student/shortlist", "/student/alumni", "/student/application", "/student/calendar", "/student/family", "/student/profile"] },
  counsellor: { email: "rls-counsellor1@epicenter-test.dev", home: "/counsellor/dashboard", routes: ["/counsellor/dashboard", "/counsellor/students", "/counsellor/applications", "/counsellor/notes", "/counsellor/reports", `/counsellor/reports/${S13}`, "/counsellor/graduates", "/counsellor/opportunities", "/counsellor/alumni", "/counsellor/forms", "/counsellor/calendar", ...st(S13)] },
  parent: { email: "s13-parent@epicenter-test.dev", home: "/parent", routes: ["/parent", "/parent/profile", "/parent/compass", "/parent/notes"] },
  admin: { email: "s13-admin@epicenter-test.dev", home: "/admin/opportunities", routes: ["/admin/opportunities"] },
};
