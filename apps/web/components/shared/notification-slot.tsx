import { Suspense } from "react";
import { Bell } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { getSessionUser } from "@/lib/auth";
import { SafeSlot } from "./safe-slot";
import { NotificationBell } from "./notification-bell";

async function Loaded({ className }: { className: string }) {
  const [db, user] = await Promise.all([createClient(), getSessionUser()]);
  const { data } = await db.from("notifications").select("id, type, title, body, cta_label, cta_href, read_at, created_at").order("created_at", { ascending: false }).limit(30);
  return <NotificationBell initialNotifications={data ?? []} iconButtonClassName={className} role={user?.role ?? null} />;
}
/** Streams in, so the shell never waits for it. The placeholder is the same size. */
export function NotificationSlot({ className }: { className: string }) {
  return <SafeSlot fallback={<span className={className} aria-hidden><Bell className="size-4" /></span>}><Suspense fallback={<span className={className} aria-hidden><Bell className="size-4" /></span>}><Loaded className={className} /></Suspense></SafeSlot>;
}
