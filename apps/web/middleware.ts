import { type NextRequest } from "next/server";
import { updateSession } from "@/lib/supabase/middleware";

export async function middleware(request: NextRequest) {
  return await updateSession(request);
}

// Only routes that read or guard a session. Static files, images, the landing
// page, the Sentry tunnel and API routes (which check the session themselves)
// never pay for it.
export const config = {
  matcher: ["/app/:path*", "/counsellor/:path*", "/student/:path*", "/parent/:path*", "/admin/:path*", "/onboarding/:path*", "/invite/:path*", "/login", "/signup"],
};
