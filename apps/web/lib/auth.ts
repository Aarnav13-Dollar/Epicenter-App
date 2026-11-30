import { cache } from "react";
import { createClient } from "@/lib/supabase/server";
import type { UserRole } from "@/lib/roles";

// Re-export the pure role constants/types for server-side convenience.
export {
  USER_ROLES,
  ROLE_LABELS,
  isUserRole,
  type UserRole,
} from "@/lib/roles";

export type SessionUser = {
  id: string;
  email: string | null;
  role: UserRole;
};

/**
 * Resolve the current session user and their role for route guards. The role is
 * users.role in Postgres, the same value RLS uses: auth metadata can be edited
 * by its owner, so it is never trusted here. Null when nobody is signed in.
 */
export const getSessionUser = cache(async (): Promise<SessionUser | null> => {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return null;
  const { data } = await supabase.from("users").select("role").eq("id", user.id).maybeSingle();
  const role = (data?.role ?? "student") as UserRole;
  return { id: user.id, email: user.email ?? null, role };
});
