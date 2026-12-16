import { NextResponse, type NextRequest } from "next/server";
import * as Sentry from "@sentry/nextjs";
import { cronAuthorized, runDailyFromCron } from "@/lib/automation";

// Stage 16 Agent F: Vercel cron (vercel.json, daily 00:30 UTC = 06:00 IST).
// Vercel sends `Authorization: Bearer $CRON_SECRET`. The database re-checks the
// same secret against its stored hash, and does nothing while automation is off.
// Rules only: no AI is called anywhere on this path.
export const dynamic = "force-dynamic";
export const maxDuration = 60;

export async function GET(req: NextRequest) {
  const secret = process.env.CRON_SECRET;
  if (!cronAuthorized(req.headers.get("authorization"), secret)) return NextResponse.json({ error: "unauthorised" }, { status: 401 });
  try {
    return NextResponse.json(await runDailyFromCron(secret!));
  } catch (err) {
    Sentry.captureException(err, { tags: { feature: "daily_automation" } });
    return NextResponse.json({ error: "run failed" }, { status: 500 });
  }
}
