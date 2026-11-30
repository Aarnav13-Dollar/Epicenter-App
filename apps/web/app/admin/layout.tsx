import type { ReactNode } from "react";
import { redirect } from "next/navigation";
import { getSessionUser } from "@/lib/auth";
import { homeFor } from "@/lib/roles";
import { AdminSidebar } from "@/components/admin/admin-sidebar";

// Platform area. This role has no access to student data, enforced in RLS.
export default async function AdminLayout({ children }: { children: ReactNode }) {
  const user = await getSessionUser();
  if (!user) redirect("/login");
  if (user.role !== "epicenter_admin") redirect(homeFor(user.role));
  return <div className="min-h-screen bg-paper"><div className="mx-auto grid max-w-[1600px] grid-cols-1 p-4 md:grid-cols-[280px_minmax(0,1fr)]"><div className="hidden md:block"><AdminSidebar email={user.email} /></div><main className="min-w-0 px-6 pb-16 pt-4">{children}</main></div></div>;
}
