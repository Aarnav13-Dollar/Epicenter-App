import { Link2Off } from "lucide-react";
import { createClient } from "@/lib/supabase/server";

/** Status only. Nothing calls the LMS yet. */
export async function LmsChip() {
  const db = await createClient(); const { data } = await db.from("integration_status").select("status").eq("key", "lms").maybeSingle();
  const on = data?.status === "connected";
  return <span className="inline-flex min-h-[30px] items-center gap-1.5 rounded-pill border border-border-strong bg-surface-muted px-3 py-1 text-xs font-bold text-ink-secondary"><Link2Off className="size-3.5" aria-hidden />{on ? "Connected to LMS" : "LMS: Not connected"}</span>;
}
