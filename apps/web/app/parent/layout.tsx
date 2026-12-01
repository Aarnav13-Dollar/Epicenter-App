import { Suspense, type ReactNode } from "react";
import { redirect } from "next/navigation";
import { LogOut } from "lucide-react";
import { getSessionUser } from "@/lib/auth";
import { homeFor } from "@/lib/roles";
import { signOut } from "@/lib/actions/auth";
import { NotificationSlot } from "@/components/shared/notification-slot";
import { ParentNav, ParentNavList } from "@/components/family/parent-nav";

const icon = "grid size-10 place-items-center rounded-md border border-border-soft bg-surface-raised text-ink-secondary transition-colors hover:bg-surface-muted hover:text-ink focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-yellow";
export default async function ParentLayout({ children }: { children: ReactNode }) {
  const user = await getSessionUser();
  if (!user) redirect("/login");
  if (user.role !== "parent") redirect(homeFor(user.role));
  return (
    <div className="min-h-screen bg-paper"><div className="mx-auto grid max-w-[1400px] grid-cols-1 gap-0 p-4 md:grid-cols-[240px_minmax(0,1fr)]">
      <aside className="rounded-xl border border-black/[0.08] bg-glass p-4 shadow-glass md:sticky md:top-4 md:h-[calc(100vh-2rem)]"><p className="mb-3 px-2 text-xs font-semibold uppercase tracking-wide text-ink-secondary md:mb-6 md:pt-2">Family view</p><Suspense fallback={<ParentNavList path={null} child={null} />}><ParentNav /></Suspense></aside>
      <div className="flex min-w-0 flex-col"><header className="flex items-center justify-end gap-3 px-6 py-4"><NotificationSlot className={icon} /><form action={signOut}><button type="submit" aria-label="Log out" className={icon}><LogOut className="size-4" aria-hidden /></button></form></header><main className="min-w-0 px-2 pb-16 md:px-6">{children}</main></div>
    </div></div>
  );
}
