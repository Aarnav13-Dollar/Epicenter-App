import type { ReactNode } from "react";
import { redirect } from "next/navigation";
import { LogOut } from "lucide-react";
import { getSessionUser } from "@/lib/auth";
import { homeFor } from "@/lib/roles";
import { createClient } from "@/lib/supabase/server";
import { signOut } from "@/lib/actions/auth";
import { NotificationBell } from "@/components/shared/notification-bell";

const icon = "grid size-10 place-items-center rounded-md border border-border-soft bg-surface-raised text-ink-secondary transition-colors hover:bg-surface-muted hover:text-ink focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-yellow";
export default async function ParentLayout({ children }: { children: ReactNode }) {
  const user = await getSessionUser();
  if (!user) redirect("/login");
  if (user.role !== "parent") redirect(homeFor(user.role));
  const db = await createClient();
  const { data } = await db.from("notifications").select("id, type, title, body, cta_label, cta_href, read_at, created_at").order("created_at", { ascending: false }).limit(20);
  return (
    <div className="min-h-screen bg-paper"><header className="mx-auto flex max-w-[1180px] items-center gap-3 px-6 py-5"><p className="mr-auto text-xs font-semibold uppercase tracking-wide text-ink-secondary">Family view</p><NotificationBell initialNotifications={data ?? []} iconButtonClassName={icon} /><form action={signOut}><button type="submit" aria-label="Log out" className={icon}><LogOut className="size-4" aria-hidden /></button></form></header>
      <main className="mx-auto max-w-[1180px] px-6 pb-16">{children}</main></div>
  );
}
