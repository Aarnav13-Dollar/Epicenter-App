import Link from "next/link";
import { HandHelping, UserRound } from "lucide-react";
import { StatusPill, cn } from "@epicenter/ui";
import { shortYear, type AlumniProfile, type BuddyStatus } from "@/lib/alumni";
import { monogram } from "@/lib/university-format";

export function Avatar({ url, className }: { url: string | null; className?: string }) {
  return (
    <span aria-hidden className={cn("flex shrink-0 items-center justify-center overflow-hidden rounded-full border border-border-soft bg-surface-muted text-ink-tertiary", className)}>
      {/* eslint-disable-next-line @next/next/no-img-element -- remote photo slot, unused until real photos exist */}
      {url ? <img src={url} alt="" className="size-full object-cover" /> : <UserRound className="size-1/2" strokeWidth={1.5} />}
    </span>
  );
}

// A plain "in" glyph: lucide ships no brand marks.
export function LinkedInGlyph({ className }: { className?: string }) {
  return <span aria-hidden className={cn("inline-flex size-5 items-center justify-center rounded border border-border-strong text-[10px] font-bold leading-none text-ink", className)}>in</span>;
}

export function MentoringBadge() {
  return <span className="inline-flex items-center gap-1.5 rounded-pill border border-complete-border bg-complete-bg px-2.5 py-1 text-[11px] font-bold text-complete-ink"><HandHelping className="size-3.5" aria-hidden />Open to mentoring</span>;
}

export const BUDDY_PILL = { pending: ["pending", "Requested"], approved: ["complete", "Approved"], declined: ["neutral", "Not approved"] } as const;

export function AlumniCard({ a, status, compact = false }: { a: AlumniProfile; status?: BuddyStatus; compact?: boolean }) {
  return (
    <article className="group relative flex h-full flex-col gap-4 rounded-lg border border-border-soft bg-surface-raised p-5 shadow-glass transition-[transform,box-shadow] duration-150 ease-out focus-within:shadow-glass-float hover:-translate-y-1 hover:shadow-glass-float motion-reduce:transition-none motion-reduce:hover:translate-y-0">
      <div className="flex items-start gap-4">
        <Avatar url={a.avatar_url} className={compact ? "size-14" : "size-[72px]"} />
        <div className="min-w-0 flex-1">
          <h3 className="text-lg font-bold tracking-tight text-ink">
            {/* The stretched link makes the whole card open the profile. */}
            <Link href={`/student/alumni/${a.id}`} className="after:absolute after:inset-0 after:rounded-lg focus-visible:outline-none focus-visible:after:outline focus-visible:after:outline-[3px] focus-visible:after:outline-yellow">{a.full_name}</Link>
          </h3>
          <p className="mt-0.5 text-sm text-ink">{a.university_name}</p>
          <p className="text-sm text-ink-secondary">{a.course} · {shortYear(a.class_year)}</p>
          <p className="mt-0.5 text-xs text-ink-tertiary">Indus {shortYear(a.indus_graduation_year)}{a.is_demo ? " · Demo" : ""}</p>
        </div>
        <span aria-hidden className="flex size-9 shrink-0 items-center justify-center rounded-sm border border-border-soft bg-surface-subtle text-[11px] font-bold text-ink">{monogram(a.university_name)}</span>
      </div>
      {compact ? null : <ul className="flex flex-wrap gap-1.5" aria-label="Can help with">{a.help_topics.slice(0, 3).map((t) => <li key={t} className="rounded-pill border border-border-soft bg-surface-subtle px-2.5 py-1 text-xs text-ink-secondary">{t}</li>)}</ul>}
      <div className="mt-auto flex min-h-[30px] flex-wrap items-center gap-2">
        {a.open_to_mentoring ? <MentoringBadge /> : null}
        {status ? <StatusPill status={BUDDY_PILL[status][0]} label={BUDDY_PILL[status][1]} /> : null}
        {a.linkedin_url ? <a href={a.linkedin_url} target="_blank" rel="noopener noreferrer" aria-label={`${a.full_name} on LinkedIn (opens in a new tab)`} className="relative z-10 ml-auto rounded focus-visible:outline focus-visible:outline-2 focus-visible:outline-yellow"><LinkedInGlyph /></a> : null}
      </div>
    </article>
  );
}
