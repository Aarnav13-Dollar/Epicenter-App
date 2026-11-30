"use client";

// UI Inspiration: University Detail Ref 1-4 (composition only, Doctrine skin).
import Link from "next/link";
import { useState } from "react";
import { BarChart3, BookOpen, Calendar, ChevronLeft, ChevronDown, CircleDollarSign, ExternalLink, FileText, GraduationCap, Globe, LayoutList, MapPin, Search, Sparkles, Target, Trophy, Users, type LucideIcon } from "lucide-react";
import { AiBadge, Button, Card, StatusPill, cn } from "@epicenter/ui";
import type { UniversityView } from "@/lib/university-data";
import type { RunResult } from "@/lib/recommendations";
import { monogram, rankLabel } from "@/lib/university-format";
import { TAB_LABELS, availableTabs, factSummary, money, type Tab } from "@/lib/university-tabs";
import { FitRing } from "./fit-ring";
import { ShortlistButton } from "./shortlist-button";
import { ShareButton } from "./share-button";
import { AdmissionsOutcomes, Costs, RankingOverTime, ScoreBand } from "./university-charts";

const TAB_ICONS: Record<Tab, LucideIcon> = { overview: LayoutList, admissions: FileText, academics: GraduationCap, costs: CircleDollarSign, "student-body": Users, programs: BookOpen };
const SOCIAL: Record<string, string> = { facebook: "Facebook", instagram: "Instagram", linkedin: "LinkedIn", x: "X", youtube: "YouTube" };
const H2 = ({ children }: { children: React.ReactNode }) => <h2 className="mb-4 text-2xl font-bold tracking-tight text-ink">{children}</h2>;

export function UniversityDetail({ u, result, studentId, audience, listed, backHref, student, initialTab }: {
  u: UniversityView; result: RunResult | null; studentId: string; audience: "student" | "counsellor"; listed: boolean; backHref: string;
  student: { major: string | null; sat: number | null; act: number | null }; initialTab: Tab;
}) {
  const tabs = availableTabs(u);
  const [tab, setTab] = useState<Tab>(tabs.includes(initialTab) ? initialTab : "overview");
  const [query, setQuery] = useState("");
  const [aid, setAid] = useState(false);
  const go = (t: Tab) => {
    setTab(t);
    window.history.replaceState(null, "", t === "overview" ? window.location.pathname : `?tab=${t}`);
  };
  const rank = rankLabel(u);
  const place = [u.city, u.country].filter(Boolean).join(", ");
  const you = audience === "student";
  const rankings = [...(rank ? [{ publisher: "QS World University Rankings", rank, year: 2027, url: u.sources.qs_rank?.url ?? "" }] : []), ...u.rankings];
  const cite = (k: string) => { const s = u.sources[k]; return s ? <span className="mt-0.5 block text-[11px] font-normal text-ink-tertiary"><a href={s.url} target="_blank" rel="noopener noreferrer" className="underline">Source</a>{s.year ? `, as of ${s.year}` : ""}{s.note ? `. ${s.note}` : ""}</span> : null; };
  const glance: [LucideIcon, string, string | null][] = [
    [MapPin, "Location", place || null], [BarChart3, "Acceptance rate", u.acceptanceRate === null ? null : `${u.acceptanceRate}%`], [Users, "Enrolment", u.enrolment === null ? null : u.enrolment.toLocaleString("en-GB")],
    [GraduationCap, "Graduation", u.graduationRate === null ? null : `${u.graduationRate}%`], [Calendar, "Founded", u.founded === null ? null : String(u.founded)],
    [Target, "Typical IB", u.ibByCourse.length ? u.ibByCourse.map((c) => `${c.points} (${c.course})`).join(", ") : u.typicalIbPoints ? String(u.typicalIbPoints) : null],
    [CircleDollarSign, "Median salary", u.medianSalary === null ? null : money(u.medianSalary, "USD")],
  ];
  const meta: [LucideIcon, string | null][] = [[MapPin, place || null], [GraduationCap, u.institutionType], [BarChart3, u.acceptanceRate === null ? null : `${u.acceptanceRate}% acceptance rate`], [Trophy, rank ? `QS #${rank}` : null]];
  const q = query.trim().toLowerCase();
  const mine = (c: string) => Boolean(student.major && c.toLowerCase().includes(student.major.toLowerCase()));
  const courses = u.courses.filter((c) => c.toLowerCase().includes(q)).sort((a, b) => Number(mine(b)) - Number(mine(a)));
  const Row = ({ label, value, source }: { label: string; value: string | null; source: string }) => value ? <div><dt className="text-sm text-ink-secondary">{label}</dt><dd className="mt-0.5 font-semibold text-ink">{value}{cite(source)}</dd></div> : null;
  const aside = "text-lg font-bold tracking-tight text-ink";

  return (
    <div className="flex flex-col">
      {/* Abstract Doctrine band in place of a campus photo. */}
      <header className="-mx-6 rounded-xl bg-[radial-gradient(60%_120%_at_85%_0%,rgba(237,192,1,.20),transparent_70%),linear-gradient(to_bottom,#F5F5F2,#FDFDFD)] px-6 pb-8 pt-5">
        <Link href={backHref} className="inline-flex items-center gap-1 text-sm text-ink-secondary hover:text-ink focus-visible:outline focus-visible:outline-2 focus-visible:outline-yellow"><ChevronLeft className="size-4" aria-hidden />Back to universities</Link>
        <div className="mt-7 flex flex-wrap items-start gap-5">
          <span aria-hidden className="flex size-20 shrink-0 items-center justify-center rounded-lg border border-black/[0.08] bg-glass-heavy text-2xl font-bold text-ink shadow-glass backdrop-blur-glass">{monogram(u.name)}</span>
          <div className="min-w-0 flex-1 basis-80"><h1 className="text-4xl font-bold tracking-tight text-ink">{u.name}</h1>
            <ul className="mt-3 flex flex-wrap gap-x-5 gap-y-1.5 text-sm text-ink-secondary">{meta.map(([Icon, t]) => t ? <li key={t} className="inline-flex items-center gap-1.5"><Icon className="size-4" aria-hidden />{t}</li> : null)}</ul></div>
          <div className="flex gap-2"><ShortlistButton studentId={studentId} audience={audience} name={u.name} country={u.country} initiallyListed={listed} /><ShareButton path={`${backHref}/${u.id}${tab === "overview" ? "" : `?tab=${tab}`}`} /></div>
        </div>
      </header>
      <nav aria-label="University sections" className="sticky top-2 z-20 -mx-2 flex gap-1 overflow-x-auto rounded-xl bg-glass-heavy p-1.5 backdrop-blur-glass">
        {tabs.map((t) => { const Icon = TAB_ICONS[t]; const on = t === tab; return (
          <button key={t} type="button" aria-current={on ? "page" : undefined} onClick={() => go(t)}
            className={cn("inline-flex shrink-0 items-center gap-2 rounded-pill border px-4 py-2 text-sm transition-colors duration-150 ease-out focus-visible:outline focus-visible:outline-2 focus-visible:outline-yellow", on ? "border-ink/25 bg-glass-heavy font-bold text-ink shadow-glass" : "border-transparent text-ink-secondary hover:text-ink")}>
            <Icon className={cn("size-4", on && "fill-yellow/40")} aria-hidden />{TAB_LABELS[t]}</button>); })}
      </nav>
      <div className="mt-6 grid gap-8 lg:grid-cols-[minmax(0,1fr)_290px]">
        <div className="flex min-w-0 flex-col gap-9">
          {tab === "overview" ? (<>
            {(
              <Card className="flex gap-5"><span aria-hidden className="flex size-12 shrink-0 items-center justify-center rounded-md bg-yellow"><Sparkles className="size-5 text-ink" /></span>
                <div><div className="flex flex-wrap items-center gap-2"><h2 className="text-lg font-bold text-ink">Epicenter summary</h2>{u.aiSummary ? <AiBadge label="AI-generated" /> : null}</div><p className="mt-2 leading-relaxed text-ink">{u.aiSummary ?? factSummary(u)}</p>
                  {result ? <Button type="button" variant="secondary" className="mt-4" onClick={() => document.getElementById("fit")?.scrollIntoView({ block: "center" })}>{you ? "See my fit" : "See their fit"}</Button> : null}</div></Card>
            )}
            {result ? (
              <section id="fit"><H2>{you ? "Why this fits you" : "Why this fits this student"}</H2><Card><div className="flex flex-wrap items-start gap-5"><FitRing pct={result.fitPct} /><div className="min-w-0 flex-1 basis-72">
                <div className="flex flex-wrap gap-2"><StatusPill status={result.band} />{result.explanation ? <AiBadge label="AI-generated" /> : null}</div>
                {result.explanation ? <p className="mt-3 text-ink">{result.explanation.paragraph}</p> : null}
                <ul className="mt-3 flex list-disc flex-col gap-1 pl-5 text-sm text-ink-secondary">{result.reasons.map((r) => <li key={r.code}>{r.text}</li>)}</ul>
                <p className="mt-3 text-xs text-ink-tertiary">Guidance on match, never a prediction of admission.{you ? "" : " May draw on private notes. Don't share it with the student."}</p></div></div></Card></section>
            ) : (
              <Card><h2 className="text-lg font-bold text-ink">{you ? "See how this fits you" : "See how this fits this student"}</h2><p className="mt-1 text-sm text-ink-secondary">Run the matches on the Universities page and the reasons will appear here.</p><Link href={backHref} className="mt-3 inline-block text-sm font-bold underline">Go to matches</Link></Card>
            )}
            <AdmissionsOutcomes u={u} />
          </>) : null}
          {tab === "admissions" ? (<>
            {u.satRange.length || u.actRange.length ? <section><H2>Typical test scores</H2><div className="grid gap-5 md:grid-cols-2">{[...u.satRange, ...u.actRange].map((r) => <ScoreBand key={r.label} r={r} studentScore={r.label === "SAT Composite" ? student.sat : r.label === "ACT Composite" ? student.act : null} />)}</div></section> : null}
            {u.ibByCourse.length || u.ibText ? <section><H2>IB requirement</H2><Card><dl className="flex flex-col gap-5">{u.ibByCourse.length ? u.ibByCourse.map((c) => <div key={c.course}><dt className="font-semibold text-ink">{c.course} <span className="ml-1 rounded-pill bg-reach-bg px-2 py-0.5 text-sm">{c.points}</span></dt><dd className="mt-1 text-sm text-ink-secondary">{c.text} <a className="text-[11px] underline" href={c.url} target="_blank" rel="noopener noreferrer">Source, {c.year}</a></dd></div>) : <Row label="Published requirement" value={u.ibText} source="typical_ib_requirement" />}</dl></Card></section> : null}
            {u.applicationSystem || u.deadlines || u.requiredDocuments.length ? <section><H2>How to apply</H2><Card><dl className="grid gap-5 sm:grid-cols-2"><Row label="Apply through" value={u.applicationSystem} source="application_system" /><Row label="Deadline" value={u.deadlines} source="deadlines" /></dl>
              {u.requiredDocuments.length ? <div className="mt-5"><h3 className="text-sm text-ink-secondary">What you&rsquo;ll need</h3><ul className="mt-1 list-disc pl-5 text-sm text-ink">{u.requiredDocuments.map((d) => <li key={d}>{d}</li>)}</ul>{cite("required_documents")}</div> : null}</Card></section> : null}
            <RankingOverTime u={u} />
          </>) : null}
          {tab === "academics" ? <section><H2>Academics</H2><Card><dl className="grid gap-5 sm:grid-cols-2"><Row label="Student to faculty ratio" value={u.studentFacultyRatio} source="student_faculty_ratio" /><Row label="Class size" value={u.classSizeNote} source="class_size_note" /></dl></Card></section> : null}
          {tab === "costs" ? (<>
            {u.scholarships.length ? <Card><h2 className="text-lg font-bold text-ink">Scholarships</h2><Button type="button" className="mt-3" aria-expanded={aid} onClick={() => setAid((x) => !x)}>{aid ? "Hide scholarships" : "Find scholarships"}<ChevronDown className={cn("transition-transform", aid && "rotate-180")} aria-hidden /></Button>
              {aid ? <ul className="mt-4 flex flex-col divide-y divide-border-soft">{u.scholarships.map((s) => <li key={s.name} className="py-3"><a href={s.url} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1.5 font-semibold text-ink underline">{s.name}<ExternalLink className="size-3.5" aria-hidden /></a>{s.amount ? <p className="text-sm text-ink">{s.amount}</p> : null}{s.eligibility ? <p className="text-sm text-ink-secondary">{s.eligibility}</p> : null}</li>)}</ul> : null}</Card> : null}
            <Costs u={u} />
          </>) : null}
          {tab === "student-body" ? <section><H2>Student body</H2><Card><dl className="grid gap-5 sm:grid-cols-2"><Row label="Enrolment" value={u.enrolment === null ? null : u.enrolment.toLocaleString("en-GB")} source="enrolment" /><Row label="International students" value={u.internationalPct === null ? null : `${u.internationalPct}%`} source="international_pct" /><Row label="Setting (our classification)" value={u.setting ? u.setting[0].toUpperCase() + u.setting.slice(1) : null} source="" /><Row label="Nearest major city" value={u.nearestCity} source="nearest_major_city" /></dl></Card></section> : null}
          {tab === "programs" ? (<section>
            <div className="mb-5 flex flex-wrap items-center justify-between gap-3"><h2 className="text-3xl font-bold tracking-tight text-ink">Programs</h2><label className="relative w-full sm:w-80"><span className="sr-only">Search programs</span><Search className="absolute left-4 top-1/2 size-5 -translate-y-1/2 text-ink-tertiary" aria-hidden /><input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search programs" className="w-full rounded-lg bg-surface-muted py-3 pl-12 pr-4 text-ink outline-none placeholder:text-ink-tertiary focus-visible:ring-2 focus-visible:ring-yellow" /></label></div>
            {u.popularMajors.length ? <Card className="mb-5"><h3 className="text-lg font-bold">Popular majors</h3><table className="mt-3 w-full text-sm"><thead><tr className="text-left"><th className="py-2">Major</th><th className="text-right">Graduates</th><th className="text-right">Salary</th></tr></thead><tbody>{u.popularMajors.map((m) => <tr key={m.major} className="border-t border-border-soft"><td className="py-3">{m.major}</td><td className="text-right">{m.gradPct}%</td><td className="text-right">{m.salary}</td></tr>)}</tbody></table></Card>
              : u.flagship.length && !q ? <Card className="mb-5"><h3 className="text-lg font-bold text-ink">Featured courses</h3><ul className="mt-3 flex flex-col divide-y divide-border-soft">{u.flagship.map((c) => <li key={c} className="flex items-center gap-3 py-3.5 font-medium text-ink"><BookOpen className="size-4 text-ink-secondary" aria-hidden />{c}</li>)}</ul></Card> : null}
            <Card><h3 className="text-lg font-bold text-ink">All verified courses</h3>{courses.length ? <ul className="mt-3 flex flex-col divide-y divide-border-soft">{courses.map((c) => <li key={c} className={cn("flex items-center justify-between gap-3 py-3 text-sm text-ink", mine(c) && "font-bold")}>{c}{mine(c) ? <span className="rounded-pill border border-ink/25 bg-glass-heavy px-2.5 py-1 text-[11px] font-bold shadow-glass">{you ? "Your major" : "Their major"}</span> : null}</li>)}</ul> : <p className="mt-2 text-sm text-ink-secondary">No courses match that search.</p>}{cite("courses")}</Card>
          </section>) : null}
        </div>
        <aside className="flex flex-col gap-4">
          <Card className="p-5"><h2 className={aside}>At a glance</h2><ul className="mt-4 flex flex-col gap-3 text-sm">{glance.map(([Icon, l, v]) => v ? <li key={l} className="flex gap-2.5"><Icon className="mt-0.5 size-4 shrink-0 text-ink-secondary" aria-hidden /><span className="text-ink-secondary">{l}: <strong className="text-ink">{v}</strong></span></li> : null)}</ul></Card>
          {rankings.length ? <Card className="p-5"><h2 className={aside}>Rankings</h2><ul className="mt-4 flex flex-col gap-3 text-sm">{rankings.map((r) => <li key={r.publisher} className="flex gap-2.5"><Trophy className="mt-0.5 size-4 shrink-0 text-ink-secondary" aria-hidden /><a href={r.url} target="_blank" rel="noopener noreferrer" className="flex-1 text-ink underline-offset-2 hover:underline">{r.publisher} <span className="text-ink-tertiary">{r.year}</span></a><strong>#{r.rank}</strong></li>)}</ul></Card> : null}
          {u.website || Object.keys(u.social).length ? <Card className="p-5"><h2 className={aside}>Contact</h2><ul className="mt-4 flex flex-col gap-3 text-sm">{[...(u.website ? [["Official website", u.website]] : []), ...Object.entries(SOCIAL).filter(([k]) => u.social[k]).map(([k, l]) => [l, u.social[k]])].map(([l, href]) => <li key={l}><a href={href} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-2.5 text-ink hover:underline">{l === "Official website" ? <Globe className="size-4 text-ink-secondary" aria-hidden /> : <ExternalLink className="size-4 text-ink-secondary" aria-hidden />}{l}</a></li>)}</ul></Card> : null}
        </aside>
      </div>
    </div>
  );
}
