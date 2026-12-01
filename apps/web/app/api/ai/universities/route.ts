import { NextResponse, type NextRequest } from "next/server";
import { findRecommendations } from "@/lib/actions/recommendations";

export const runtime = "nodejs";
export const maxDuration = 60;
// Wording for a ranking that is already on screen. Same checks as the action it
// calls; a route so that it can't hold up the page's other actions.
export async function POST(req: NextRequest) {
  const { id } = (await req.json().catch(() => ({}))) as { id?: string };
  if (!id || !/^[0-9a-f-]{36}$/.test(id)) return NextResponse.json({ error: "Not found" });
  return NextResponse.json(await findRecommendations(id, true), { headers: { "Cache-Control": "no-store" } });
}
