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
  // Local ES256 signature and expiry check (docs/DECISIONS_LOG.md, Stage 14).
  // The role below still comes from Postgres, under RLS, on every request.
  const { data: auth } = await supabase.auth.getClaims();
  if (!auth) return null;
  const user = { id: auth.claims.sub, email: auth.claims.email as string | undefined };
  const { data } = await supabase.from("users").select("role").eq("id", user.id).maybeSingle();
  const role = (data?.role ?? "student") as UserRole;
  return { id: user.id, email: user.email ?? null, role };
});
