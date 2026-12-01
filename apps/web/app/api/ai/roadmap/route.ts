import { NextResponse, type NextRequest } from "next/server";
import { refineRoadmap } from "@/lib/actions/roadmap-draft";

export const runtime = "nodejs";
export const maxDuration = 60;
// A route, not a server action: Next runs a page's actions one at a time, so a
// slow model call made as an action would hold up every click after it.
export async function POST(req: NextRequest) {
  const { id } = (await req.json().catch(() => ({}))) as { id?: string };
  if (!id || !/^[0-9a-f-]{36}$/.test(id)) return NextResponse.json({ ready: false });
  return NextResponse.json(await refineRoadmap(id), { headers: { "Cache-Control": "no-store" } });
}
