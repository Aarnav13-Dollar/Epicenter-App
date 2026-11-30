// Pure role constants/types — no server-only imports, so this is safe to import
// from Client Components (e.g. the signup role selector). Server-side session
// resolution lives in ./auth.ts.

// The four roles from the PRD permission matrix (architecture §2/§3).
export type UserRole =
  | "admin"
  | "head_of_counselling"
  | "counsellor"
  | "student"
  | "parent"
  | "epicenter_admin";

// Roles a person may pick or be given at sign-up. Parent (by invite only) and
// epicenter_admin (SQL only) are deliberately not here.
export const USER_ROLES: UserRole[] = [
  "student",
  "counsellor",
  "head_of_counselling",
  "admin",
];

export const ROLE_LABELS: Record<UserRole, string> = {
  student: "Student",
  counsellor: "Counsellor",
  head_of_counselling: "Head of Counselling",
  admin: "Administrator",
  parent: "Parent",
  epicenter_admin: "Epicenter Admin",
};

export function isUserRole(value: unknown): value is UserRole {
  return typeof value === "string" && (USER_ROLES as string[]).includes(value);
}

/** Where each role lives. Every shell redirects anyone else to their own. */
export function homeFor(role: UserRole): string {
  if (role === "student") return "/student/home";
  if (role === "parent") return "/parent";
  if (role === "epicenter_admin") return "/admin/opportunities";
  return "/counsellor/dashboard";
}
export const isStaff = (role: UserRole) => role === "counsellor" || role === "head_of_counselling" || role === "admin";
