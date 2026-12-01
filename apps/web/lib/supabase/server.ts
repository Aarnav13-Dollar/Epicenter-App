import { createServerClient } from "@supabase/ssr";
import { cache } from "react";
import { cookies } from "next/headers";
import { throwWhenUnreachable } from "./unreachable";

// Server-side Supabase client (Server Components, Route Handlers, Server Actions).
// Reads/writes the auth session via the Next.js cookie store. Every query runs
// through the user's RLS-scoped session — the same guarantee AI features rely on.
// One client per request (React cache is request-scoped, never shared between users).
export const createClient = cache(async () => {
  const cookieStore = await cookies();

  const client = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll() {
          return cookieStore.getAll();
        },
        setAll(cookiesToSet) {
          try {
            cookiesToSet.forEach(({ name, value, options }) =>
              cookieStore.set(name, value, options),
            );
          } catch {
            // `setAll` was called from a Server Component — safe to ignore when
            // middleware is refreshing the session (which it is, see middleware.ts).
          }
        },
      },
    },
  );
  throwWhenUnreachable(client);
  return client;
});
