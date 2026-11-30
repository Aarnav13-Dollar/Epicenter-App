"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@epicenter/ui";

// Student workspace tabs. Overview is built now; the rest are their own routes,
// filled in over Stage 2 (Meeting Notes, Roadmap) and later stages.
export function StudentTabs({ studentId }: { studentId: string }) {
  const pathname = usePathname();
  const base = `/counsellor/students/${studentId}`;
  const tabs = [
    { label: "Overview", href: base, exact: true },
    { label: "Meeting Notes", href: `${base}/notes` },
    { label: "Compass", href: `${base}/compass` },
    { label: "Plan", href: `${base}/plan` },
    { label: "Roadmap", href: `${base}/roadmap` },
    { label: "Universities", href: `${base}/universities` },
    { label: "Shortlist", href: `${base}/shortlist` },
    { label: "Applications", href: `${base}/applications` },
    { label: "Documents", href: `${base}/documents` },
    { label: "Family", href: `${base}/family` },
  ];

  return (
    <nav className="flex flex-wrap gap-2 border-b border-border-soft pb-3">
      {tabs.map((t) => {
        const active = t.exact
          ? pathname === t.href
          : pathname.startsWith(t.href);
        return (
          <Link
            key={t.href}
            href={t.href}
            aria-current={active ? "page" : undefined}
            className={cn(
              // Deviation from Doctrine — glass treatment approved in place of
              // solid black fill (precedent: Doctrine's own .glass-nav .active
              // recipe — translucent white, blur, soft shadow, yellow underline
              // in place of fill contrast).
              "relative rounded-pill px-3.5 py-1.5 text-sm transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-yellow",
              active
                ? "bg-glass-heavy font-bold text-ink shadow-glass backdrop-blur-glass after:absolute after:inset-x-3 after:bottom-0.5 after:h-[3px] after:rounded-pill after:bg-yellow"
                : "text-ink-secondary hover:bg-surface-muted hover:text-ink",
            )}
          >
            {t.label}
          </Link>
        );
      })}
    </nav>
  );
}
