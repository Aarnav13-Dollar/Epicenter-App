"use client";

import Link from "next/link";
import { LogOut, Sparkles } from "lucide-react";
import { signOut } from "@/lib/actions/auth";

export function AdminSidebar({ email }: { email: string | null }) {
  const item = "flex w-full items-center gap-3 rounded-md border px-3 py-2 text-sm focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-yellow";
  return (
    <aside className="sticky top-4 flex h-[calc(100vh-2rem)] flex-col rounded-xl border border-black/[0.08] bg-glass p-4 shadow-glass backdrop-blur-glass">
      <p className="mb-6 px-2 pt-2 text-xs font-semibold uppercase tracking-wide text-ink-tertiary">Epicenter Admin</p>
      <nav className="flex-1"><Link href="/admin/opportunities" aria-current="page" className={`${item} relative border-black/[0.08] bg-white/85 font-bold text-ink shadow-sm before:absolute before:bottom-2 before:left-0 before:top-2 before:w-1 before:rounded-full before:bg-yellow`}><Sparkles className="size-4" aria-hidden />Opportunities</Link></nav>
      <div className="border-t border-border-soft pt-4"><p className="truncate px-2 text-xs text-ink-tertiary">{email}</p><form action={signOut} className="mt-2"><button type="submit" className={`${item} border-transparent text-ink-secondary hover:bg-white/70`}><LogOut className="size-4" aria-hidden />Log out</button></form></div>
    </aside>
  );
}
