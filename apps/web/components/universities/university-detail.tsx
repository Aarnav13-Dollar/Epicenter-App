import Link from "next/link";
import { ChevronLeft, ExternalLink } from "lucide-react";
import { AiBadge, Card, StatusPill } from "@epicenter/ui";
import type { UniversityView } from "@/lib/university-data";
import type { RunResult } from "@/lib/recommendations";
import { acceptanceLabel, enrolmentLabel, monogram, NOT_VERIFIED, rankLabel, tuitionLabel } from "@/lib/university-format";
import { FitRing, Monogram } from "./fit-ring";
import { ShortlistButton } from "./shortlist-button";

export function UniversityDetail({ u, result, studentId, audience, listed, backHref }: {
  u: UniversityView; result: RunResult | null; studentId: string; audience: "student" | "counsellor"; listed: boolean; backHref: string;
}) {
  const Fact = ({ label, value, source }: { label: string; value: string | null; source?: string }) => {
    const s = source ? u.sources[source] : undefined;
    return (
      <div>
        <dt className="text-xs text-ink-secondary">{label}</dt>
        <dd className={value && value !== NOT_VERIFIED ? "mt-0.5 font-semibold text-ink" : "mt-0.5 text-sm text-ink-tertiary"}>{value ?? NOT_VERIFIED}</dd>
        {s && value && value !== NOT_VERIFIED ? (
          <dd className="mt-0.5 text-[11px] text-ink-tertiary">
            <a href={s.url} target="_blank" rel="noopener noreferrer" className="underline">Source</a>
            {s.year ? `, as of ${s.year}` : ""}{s.note ? `. ${s.note}` : ""}
          </dd>
        ) : null}
      </div>
    );
  };
  const Section = ({ title, children }: { title: string; children: React.ReactNode }) => (
    <Card><h2 className="mb-4 text-lg font-bold text-ink">{title}</h2>{children}</Card>
  );
  const grid = "grid gap-5 sm:grid-cols-2 lg:grid-cols-3";
  const cap = (s: string | null) => (s ? s[0].toUpperCase() + s.slice(1) : null);
  const rank = rankLabel(u);
  return (
    <div className="flex flex-col gap-5">
      <Link href={backHref} className="inline-flex w-fit items-center gap-1 text-sm text-ink-secondary hover:text-ink"><ChevronLeft className="size-4" aria-hidden />Universities</Link>
      <div className="flex flex-wrap items-center gap-4">
        <Monogram text={monogram(u.name)} />
        <div className="min-w-0 flex-1">
          <h1 className="text-3xl font-bold tracking-tight text-ink">{u.name}</h1>
          <p className="text-sm text-ink-secondary">{[u.city, u.country, rank ? `QS 2027 rank ${rank}` : null].filter(Boolean).join(" · ")}</p>
        </div>
        {result ? <><StatusPill status={result.band} /><FitRing pct={result.fitPct} /></> : null}
        <ShortlistButton studentId={studentId} audience={audience} name={u.name} country={u.country} initiallyListed={listed} />
      </div>
      {result ? (
        <Section title={audience === "student" ? "Why this fits you" : "Why this fits this student"}>
          {result.explanation ? <div className="mb-4 flex flex-col items-start gap-2"><AiBadge label="AI-generated" /><p className="text-ink">{result.explanation.paragraph}</p></div> : null}
          <ul className="flex list-disc flex-col gap-1 pl-5 text-sm text-ink-secondary">{result.reasons.map((r) => <li key={r.code}>{r.text}</li>)}</ul>
          <p className="mt-3 text-xs text-ink-tertiary">Guidance on match, never a prediction of admission.</p>
        </Section>
      ) : null}
      <Section title="Overview"><dl className={grid}>
        <Fact label="QS World University Rankings 2027" value={rank} source="qs_rank" />
        <Fact label="Type (our classification)" value={cap(u.schoolType)} />
        <Fact label="Website" value={u.website} />
      </dl></Section>
      <Section title="Key stats"><dl className={grid}>
        <Fact label="Acceptance rate" value={acceptanceLabel(u)} source="acceptance_rate" />
        <Fact label="Students" value={enrolmentLabel(u)} source="enrolment" />
        <Fact label="Student to faculty ratio" value={u.studentFacultyRatio ?? u.classSizeNote} source="student_faculty_ratio" />
        <Fact label="Setting (our classification)" value={cap(u.setting)} />
        <Fact label="Nearest major city" value={u.nearestCity ? [u.nearestCity, u.nearestCityDistance].filter(Boolean).join(", ") : null} />
      </dl></Section>
      <Section title="Courses">
        {u.flagship.length ? <p className="mb-2 text-sm text-ink"><span className="font-semibold">Highlights:</span> {u.flagship.join(", ")}</p> : null}
        <dl><Fact label="Verified course list" value={u.courses.length ? u.courses.join(" · ") : null} source="courses" /></dl>
      </Section>
      <Section title="Costs and scholarships"><dl className={grid}>
        <Fact label="Tuition per year (international)" value={tuitionLabel(u)} source="tuition_international" />
        {u.scholarships.length ? (
          <div><dt className="text-xs text-ink-secondary">Scholarships</dt>
            {u.scholarships.map((s) => <dd key={s.name} className="mt-0.5 font-semibold"><a className="underline" href={s.url} target="_blank" rel="noopener noreferrer">{s.name}</a></dd>)}</div>
        ) : <Fact label="Scholarships" value={null} />}
      </dl></Section>
      <Section title="Admissions"><dl className={grid}>
        <Fact label="Apply through" value={u.applicationSystem} source="application_system" />
        <Fact label="Deadline" value={u.deadlines} source="deadlines" />
        <Fact label="Typical IB requirement" value={u.ibText} source="typical_ib_requirement" />
      </dl></Section>
      <Section title="Location and student life"><dl className={grid}>
        <Fact label="City" value={u.city} />
        <Fact label="Internships and nearby industry" value={u.internships} source="internships_industry" />
        {u.tourUrl ? <div><dt className="text-xs text-ink-secondary">Campus tour</dt><dd><a className="inline-flex items-center gap-1 font-semibold underline" href={u.tourUrl} target="_blank" rel="noopener noreferrer">Take the tour <ExternalLink className="size-3.5" aria-hidden /></a></dd></div> : <Fact label="Campus tour" value={null} />}
      </dl></Section>
    </div>
  );
}
