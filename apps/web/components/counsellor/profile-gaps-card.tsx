import type { ReactNode } from "react";
import Link from "next/link";
import { ArrowRight, Check } from "lucide-react";
import { Card } from "@epicenter/ui";
import type { ProfileGap } from "@/lib/profile-gaps";

export function ProfileGapsCard({ gaps, percent, action }: { gaps: ProfileGap[]; percent: number; action: ReactNode }) {
  return (
    <Card>
      <div className="flex flex-wrap items-center justify-between gap-4"><div><p className="text-sm text-ink-secondary">Profile completion</p><p className="mt-1 text-3xl font-bold tracking-tight text-ink">{percent}%</p></div>{action}</div>
      <div className="mt-4 h-2 overflow-hidden rounded-pill bg-surface-muted"><div className="h-full rounded-pill bg-yellow" style={{ width: `${percent}%` }} /></div>
      {gaps.length ? <section aria-label="Missing from profile" className="mt-5"><h2 className="text-sm font-bold text-ink">Missing from profile</h2>
        <ul className="mt-2 grid gap-x-6 md:grid-cols-2">{gaps.map((g) => <li key={g.id} className="border-t border-border-soft"><Link href={g.href} className="group flex min-h-11 items-center gap-3 py-2 focus-visible:outline focus-visible:outline-2 focus-visible:outline-yellow"><span className="min-w-0 flex-1"><span className="text-sm font-semibold text-ink group-hover:underline">{g.label}</span><span className="block text-xs text-ink-secondary">{g.why}{g.student ? ". The student adds this" : ""}</span></span><ArrowRight className="size-4 shrink-0 text-ink-tertiary" aria-hidden /></Link></li>)}</ul></section>
        : <p className="mt-4 flex items-center gap-2 text-sm text-ink"><Check className="size-4" aria-hidden />Nothing is missing from this profile.</p>}
    </Card>
  );
}
