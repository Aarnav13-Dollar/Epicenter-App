import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";

// Protected route prefixes (require an authenticated session). Role-specific
// gating (e.g. students out of /counsellor) happens in the route layouts.
const PROTECTED_PREFIXES = ["/app", "/counsellor", "/student", "/parent", "/admin"];
// Auth pages an already-signed-in user should be bounced away from.
const AUTH_PAGES = ["/login", "/signup"];

// Refreshes the Supabase auth session on every request (keeps cookies current)
// and performs coarse route protection. Called from middleware.ts.
export async function updateSession(request: NextRequest) {
  let supabaseResponse = NextResponse.next({ request });

  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll() {
          return request.cookies.getAll();
        },
        setAll(cookiesToSet) {
          cookiesToSet.forEach(({ name, value }) =>
            request.cookies.set(name, value),
          );
          supabaseResponse = NextResponse.next({ request });
          cookiesToSet.forEach(({ name, value, options }) =>
            supabaseResponse.cookies.set(name, value, options),
          );
        },
      },
    },
  );

  // getClaims() verifies the token's ES256 signature and expiry on this machine,
  // and refreshes an expired session first, so this costs no round trip. It
  // falls back to asking the Auth server if the token can't be verified locally.
  const { data: auth } = await supabase.auth.getClaims();
  const user = auth?.claims ?? null;

  const path = request.nextUrl.pathname;
  const isProtected = PROTECTED_PREFIXES.some((p) => path.startsWith(p));
  const isAuthPage = AUTH_PAGES.includes(path);

  const to = (pathname: string) => {
    const url = request.nextUrl.clone();
    url.pathname = pathname;
    const res = NextResponse.redirect(url);
    // Carry a just-refreshed session across the redirect. Dropping it would
    // lose the rotated refresh token and sign the person out.
    supabaseResponse.cookies.getAll().forEach((c) => res.cookies.set(c));
    return res;
  };
  if (!user && isProtected) return to("/login");
  if (user && isAuthPage) return to("/app");

  return supabaseResponse;
}
