"use client";

import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import { Compass, LayoutDashboard, NotebookPen, User } from "lucide-react";
import { cn } from "@epicenter/ui";
import { PARENT_NAV } from "@/lib/family";

const ICONS = [LayoutDashboard, User, Compass, NotebookPen];
/** Four pages and nothing else. A column on a laptop, a scrolling row on a phone. */
export function ParentNav() {
  const path = usePathname(); const child = useSearchParams().get("child");
  return <ParentNavList path={path} child={child} />;
}
export function ParentNavList({ path, child }: { path: string | null; child: string | null }) {
  return <nav aria-label="Family" className="flex gap-1 overflow-x-auto md:flex-col">{PARENT_NAV.map(([label, href], i) => { const Icon = ICONS[i]!; const on = path === href; return (
    <Link key={href} href={child ? `${href}?child=${child}` : href} aria-current={on ? "page" : undefined} className={cn("relative flex shrink-0 items-center gap-3 rounded-md px-3 py-2 text-sm transition-colors duration-150 ease-out focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-yellow", on ? "border border-black/[0.08] bg-white/85 font-bold text-ink shadow-sm before:absolute before:bottom-2 before:left-0 before:top-2 before:w-1 before:rounded-full before:bg-yellow" : "border border-transparent text-ink-secondary hover:bg-white/70 hover:text-ink")}><Icon className="size-4 shrink-0" aria-hidden />{label}</Link>); })}</nav>;
}
