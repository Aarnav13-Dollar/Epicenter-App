"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@epicenter/ui";

export function BuilderTabs() {
  const path = usePathname();
  return <nav aria-label="Profile Builder" className="flex gap-2 border-b border-border-soft pb-3">{[["My plan", "/student/builder"], ["Browse everything", "/student/builder/browse"]].map(([l, h]) => <Link key={h} href={h!} aria-current={path === h ? "page" : undefined} className={cn("relative rounded-pill px-3.5 py-1.5 text-sm transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-yellow", path === h ? "bg-glass-heavy font-bold text-ink shadow-glass after:absolute after:inset-x-3 after:bottom-0.5 after:h-[3px] after:rounded-pill after:bg-yellow" : "text-ink-secondary hover:bg-surface-muted hover:text-ink")}>{l}</Link>)}</nav>;
}
