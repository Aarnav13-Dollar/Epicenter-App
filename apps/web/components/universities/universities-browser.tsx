"use client";

import { useEarlyText } from "@/lib/use-early-text";
import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { ChevronRight, GraduationCap, MapPin, Search, Sparkles, Trophy, type LucideIcon } from "lucide-react";
import { AiBadge, Button, Card, Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, StatusPill, cn } from "@epicenter/ui";
import type { UniversityView } from "@/lib/university-data";
import type { RecommendationRun, RunResult } from "@/lib/recommendations";
import { findRecommendations } from "@/lib/actions/recommendations";
import { addScholarshipDeadline } from "@/lib/actions/scholarship-deadline";
import { acceptanceLabel, enrolmentLabel, monogram, NOT_VERIFIED, rankLabel, tuitionLabel } from "@/lib/university-format";
import { BasedOn } from "@/components/shared/based-on";
import { FitRing, Monogram } from "./fit-ring";
import { ShortlistButton } from "./shortlist-button";

type Mode = "matches" | "competitive" | "major";
const BAND_ORDER = { safety: 0, target: 1, reach: 2 } as const;

// Mirrors rankFits in @epicenter/ai, which is server-only.
function order(results: RunResult[], mode: Mode): RunResult[] {
  const fit = (a: RunResult, b: RunResult) => b.fitPct - a.fitPct;
  if (mode === "major") return results.filter((r) => r.offersMajor).sort((a, b) => b.course - a.course || fit(a, b));
  if (mode === "competitive")
    return results.filter((r) => r.band !== "reach" && r.fitPct >= 50)
      .sort((a, b) => BAND_ORDER[a.band] - BAND_ORDER[b.band] || b.academic - a.academic || fit(a, b));
  return [...results].sort(fit);
}

// What is particular to this student comes first; a drawback is never buried behind generic praise.
const lead = (r: RunResult["reasons"][number]) => (r.code.startsWith("signal_") || r.code.startsWith("life_") ? 3 : r.polarity === "negative" ? 2 : r.polarity === "positive" ? 1 : 0);
const ACCEPTANCE = { "Any acceptance rate": null, "Under 10%": [0, 10], "10% to 20%": [10, 20] } as const;
const field = "w-full rounded-md border border-border-strong bg-surface-raised px-3 py-2.5 text-sm text-ink outline-none focus-visible:ring-2 focus-visible:ring-yellow";

function Filter({ label, value, onChange, options }: { label: string; value: string; onChange: (v: string) => void; options: string[] }) {
  return (
    <label className="flex flex-col gap-1.5 text-sm font-medium text-ink">
      {label}
      <select value={value} onChange={(e) => onChange(e.target.value)} className={field}>
        {options.map((o) => <option key={o}>{o}</option>)}
      </select>
    </label>
  );
}

export function UniversitiesBrowser({ universities, studentId, audience, initialRun, listed, basePath }: {
  universities: UniversityView[]; studentId: string; audience: "student" | "counsellor";
  initialRun: RecommendationRun | null; listed: string[]; basePath: string;
}) {
  const [draft, setDraft] = useState(""); const early = useEarlyText<HTMLInputElement>(setDraft);
  const [query, setQuery] = useState("");
  const [chosen, setMode] = useState<Mode | null>(initialRun ? "matches" : null);
  // Counsellors get the engine's list and the plain directory as separate views.
  const staff = audience === "counsellor"; const [view, setView] = useState<"reco" | "all">("reco");
  const mode = staff && view === "all" ? null : chosen;
  const [run, setRun] = useState(initialRun);
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const [country, setCountry] = useState("All countries");
  const [acceptance, setAcceptance] = useState<keyof typeof ACCEPTANCE>("Any acceptance rate");
  const [school, setSchool] = useState("Any school type");
  const [degree, setDegree] = useState("Any degree");
  const [system, setSystem] = useState("Any system");
  const [compare, setCompare] = useState<string[]>([]);
  const [comparing, setComparing] = useState(false);
  const [listedNames, setListedNames] = useState(new Set(listed));

  // "Back to universities" restores the search, chip and filters.
  const key = `universities:${audience}:${studentId}`;
  const [restored, setRestored] = useState(false);
  useEffect(() => {
    try {
      const s = JSON.parse(sessionStorage.getItem(key) ?? "null");
      if (s) { setDraft(s.query); setQuery(s.query); setMode(initialRun ? (s.mode ?? "matches") : null); setCountry(s.country); if (s.acceptance in ACCEPTANCE) setAcceptance(s.acceptance); setSchool(s.school); setDegree(s.degree); setSystem(s.system); }
    } catch { /* unreadable state: start fresh */ }
    setRestored(true);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- restore once per list
  }, [key]);
  useEffect(() => {
    if (restored) sessionStorage.setItem(key, JSON.stringify({ query, mode: chosen, country, acceptance, school, degree, system }));
  }, [restored, key, query, chosen, country, acceptance, school, degree, system]);

  // Ranked as soon as the page opens, and again if anything behind it changed.
  // No model call here: AI wording is only asked for when someone presses a chip.
  useEffect(() => {
    let live = true;
    void findRecommendations(studentId).then((r) => { if (live && r.run) { setRun((old) => (old?.aiUsed && JSON.stringify(old.results.map((x) => x.fitPct)) === JSON.stringify(r.run!.results.map((x) => x.fitPct)) ? old : r.run!)); setMode((m) => m ?? "matches"); } }).catch(() => undefined);
    return () => { live = false; };
  }, [studentId]);

  const opts = (any: string, xs: (string | null)[]) => [any, ...[...new Set(xs.filter((x): x is string => Boolean(x)))].sort()];
  const results = useMemo(() => new Map(run?.results.map((r) => [r.universityId, r])), [run]);

  const visible = useMemo(() => {
    const ranked = mode && run
      ? order(run.results, mode).map((r) => universities.find((u) => u.id === r.universityId)).filter((u): u is UniversityView => Boolean(u))
      : universities;
    const q = query.trim().toLowerCase();
    const range = ACCEPTANCE[acceptance];
    return ranked.filter((u) =>
      (!q || `${u.name} ${u.city ?? ""} ${u.country}`.toLowerCase().includes(q)) &&
      (country === "All countries" || u.country === country) &&
      (!range || (u.acceptanceRate !== null && u.acceptanceRate >= range[0] && u.acceptanceRate < range[1])) &&
      (school === "Any school type" || u.schoolType === school.toLowerCase()) &&
      (degree === "Any degree" || u.courses.some((c) => c.toLowerCase().includes(degree === "Politics" ? "politic" : degree.toLowerCase()))) &&
      (system === "Any system" || u.applicationSystem === system));
  }, [universities, run, mode, query, country, acceptance, school, degree, system]);

  const choose = async (m: Mode) => {
    setView("reco");
    setPending(true);
    setError(null);
    const res = await findRecommendations(studentId);
    if (res.error || !res.run) setError(res.error ?? "Something went wrong.");
    else { setRun(res.run); setMode(m); }
    setPending(false);
    // Wording arrives afterwards, on the same ranking. If it doesn't, nothing is missing.
    if (res.run && !res.run.aiUsed) void fetch("/api/ai/universities", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ id: studentId }) }).then((r) => r.json() as ReturnType<typeof findRecommendations>).then((r) => { if (r.run?.aiUsed) setRun(r.run); }).catch(() => undefined);
  };

  const chips: { m: Mode; label: string; Icon: LucideIcon }[] = [
    { m: "matches", label: audience === "student" ? "Find my best matches" : "Find best matches", Icon: Sparkles },
    { m: "competitive", label: audience === "student" ? "Where am I most competitive?" : "Where are they most competitive?", Icon: Trophy },
    { m: "major", label: audience === "student" ? "Explore my major" : "Explore their major", Icon: GraduationCap },
  ];
  const compared = compare.map((id) => universities.find((u) => u.id === id)).filter((u): u is UniversityView => Boolean(u));

  return (
    <div className="flex flex-col gap-8">
      <div className="mx-auto flex w-full max-w-4xl flex-col items-center gap-3 pt-6 text-center">
        <p className="flex items-center gap-1.5 text-sm text-ink-secondary">University <ChevronRight className="size-4" aria-hidden /> <span className="text-ink">Universities</span></p>
        <h1 className="text-4xl font-bold tracking-tight text-ink">Find universities that fit {audience === "student" ? "you" : "this student"}.</h1>
        <p className="text-ink-secondary">Explore universities, compare the options, and build a list that feels right.</p>
        <form role="search" onSubmit={(e) => { e.preventDefault(); setQuery(draft); }}
          className="mt-3 flex w-full gap-2 rounded-xl border border-black/[0.08] bg-glass p-2 shadow-glass backdrop-blur-glass">
          <label className="relative flex-1">
            <span className="sr-only">Search universities, cities, and countries</span>
            <Search className="absolute left-4 top-1/2 size-5 -translate-y-1/2 text-ink-tertiary" aria-hidden />
            <input ref={early} value={draft} onChange={(e) => setDraft(e.target.value)} placeholder="Search universities, cities, and countries"
              className="w-full rounded-lg bg-surface-muted py-3.5 pl-12 pr-4 text-ink outline-none placeholder:text-ink-tertiary focus-visible:ring-2 focus-visible:ring-yellow" />
          </label>
          <Button type="submit" className="min-h-[52px] px-6">Search</Button>
        </form>
        <div className="flex w-full flex-wrap gap-2">
          {chips.map(({ m, label, Icon }) => (
            <button key={m} type="button" disabled={pending} aria-pressed={mode === m} onClick={() => choose(m)}
              className={cn("inline-flex items-center gap-2 rounded-pill border px-4 py-2.5 text-sm transition-colors duration-150 ease-out focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-yellow disabled:opacity-60",
                mode === m ? "border-yellow bg-glass-heavy font-bold text-ink shadow-glass" : "border-border-strong bg-surface-raised text-ink-secondary hover:text-ink")}>
              <Icon className="size-4" aria-hidden />{label}
            </button>
          ))}
        </div>
        <div aria-live="polite" className="w-full text-left text-sm">
          {pending ? <p className="text-ink-secondary">Working out the matches…</p> : null}
          {error ? <p role="alert" className="text-error-ink">{error}</p> : null}
        </div>
      </div>

      {staff ? <div role="tablist" aria-label="University list" className="flex gap-2 border-b border-border-soft pb-3">{([["reco", "Recommendations"], ["all", "All universities"]] as const).map(([v, l]) => <button key={v} type="button" role="tab" aria-selected={view === v} onClick={() => setView(v)} className={cn("relative rounded-pill px-3.5 py-1.5 text-sm transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-yellow", view === v ? "bg-glass-heavy font-bold text-ink shadow-glass after:absolute after:inset-x-3 after:bottom-0.5 after:h-[3px] after:rounded-pill after:bg-yellow" : "text-ink-secondary hover:bg-surface-muted hover:text-ink")}>{l}</button>)}</div> : null}

      <div className="grid gap-8 xl:grid-cols-[minmax(0,1fr)_260px]">
        <div className="flex min-w-0 flex-col gap-4">
          {mode && run ? (
            <div data-testid="reco-basis" className="text-sm text-ink-secondary">
              {run.parts ? <BasedOn parts={run.parts} /> : <p className="font-semibold text-ink">{run.basis}</p>}
              <p>Fit is guidance on how well a university matches, never a prediction of admission.
                {audience === "counsellor" ? " This view may draw on private notes. Don't share it with the student." : ""}</p>
            </div>
          ) : null}
          {mode && run?.funding ? <FundingPrompts funding={run.funding} you={audience === "student"} /> : null}
          {visible.length === 0 ? (
            <Card><p className="text-sm text-ink-secondary">
              {mode === "competitive" ? "No verified target or safety options match yet. This fills in as predicted grades and university data are added." : "No universities match. Try clearing a filter."}
            </p></Card>
          ) : null}
          <ul className="flex flex-col gap-4" data-testid="university-list">
            {visible.map((u) => {
              const r = mode ? results.get(u.id) : undefined;
              const rank = rankLabel(u);
              return (
                <li key={u.id}><Card className="p-5">
                  <div className="flex items-start gap-4">
                    <input type="checkbox" aria-label={`Compare ${u.name}`} checked={compare.includes(u.id)}
                      disabled={!compare.includes(u.id) && compare.length >= 3}
                      onChange={(e) => setCompare((c) => e.target.checked ? [...c, u.id] : c.filter((x) => x !== u.id))}
                      className="mt-4 size-4 accent-yellow" />
                    <Monogram text={monogram(u.name)} />
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        {rank ? <span className="text-sm text-ink-secondary" title="QS World University Rankings 2027">{rank}.</span> : null}
                        <Link href={`${basePath}/${u.id}`} className="text-lg font-bold text-ink underline-offset-4 hover:underline">{u.name}</Link>
                        <ShortlistButton iconOnly studentId={studentId} audience={audience} name={u.name} country={u.country}
                          initiallyListed={listedNames.has(u.name)} onListed={() => setListedNames((s) => new Set(s).add(u.name))} />
                      </div>
                      <p className="mt-1 flex items-center gap-1 text-sm text-ink-secondary"><MapPin className="size-3.5" aria-hidden />{[u.city, u.country].filter(Boolean).join(", ")}</p>
                    </div>
                    {r ? <div className="flex items-center gap-3">{r.funding?.length ? <FundingLabel label={r.label} /> : <StatusPill status={r.band} />}<FitRing pct={r.fitPct} /></div> : null}
                  </div>
                  <dl className="mt-4 grid grid-cols-3 gap-4">
                    {([["Acceptance", acceptanceLabel(u)], ["Students", enrolmentLabel(u)], ["Tuition (international)", tuitionLabel(u)]] as const).map(([k, v]) => (
                      <div key={k} className="flex flex-col-reverse">
                        <dt className="text-xs text-ink-secondary">{k}</dt>
                        <dd className={v === NOT_VERIFIED ? "text-sm text-ink-tertiary" : "font-semibold text-ink"}>{v}</dd>
                      </div>
                    ))}
                  </dl>
                  {r ? (
                    <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-border-soft pt-3 text-sm text-ink-secondary">
                      {r.explanation ? <AiBadge label="AI-generated" /> : null}
                      <span>{r.explanation?.line ?? [...r.reasons.slice(0, 1), ...r.reasons.slice(1).sort((a, b) => lead(b) - lead(a))].slice(0, 4).map((x) => x.text).join(". ")}</span>
                    </div>
                  ) : null}
                  {r ? <FundingDetail r={r} you={audience === "student"} studentId={studentId} /> : null}
                </Card></li>
              );
            })}
          </ul>
        </div>
        <aside aria-label="Filters" className="flex flex-col gap-4 xl:sticky xl:top-6 xl:self-start">
          <Filter label="Country" value={country} onChange={setCountry} options={opts("All countries", universities.map((u) => u.country))} />
          <Filter label="Acceptance rate" value={acceptance} onChange={(v) => setAcceptance(v as keyof typeof ACCEPTANCE)} options={Object.keys(ACCEPTANCE)} />
          <Filter label="School type" value={school} onChange={setSchool} options={["Any school type", "Public", "Private"]} />
          <Filter label="Degrees offered" value={degree} onChange={setDegree} options={["Any degree", "Economics", "Computer Science", "Engineering", "Biology", "Biochemistry", "Politics", "Law", "Psychology", "Mathematics"]} />
          <Filter label="Application system" value={system} onChange={setSystem} options={opts("Any system", universities.map((u) => u.applicationSystem))} />
          {compare.length ? <Button type="button" variant="secondary" disabled={compare.length < 2} onClick={() => setComparing(true)}>Compare {compare.length} of 3</Button> : null}
        </aside>
      </div>

      <Dialog open={comparing} onOpenChange={setComparing}>
        <DialogContent className="max-h-[85vh] w-[min(860px,calc(100vw-2rem))] overflow-auto bg-glass-heavy">
          <DialogHeader><DialogTitle>Compare universities</DialogTitle><DialogDescription>Verified facts, side by side.</DialogDescription></DialogHeader>
          <table className="w-full text-left text-sm">
            <thead><tr><th className="p-2"><span className="sr-only">Fact</span></th>{compared.map((u) => <th key={u.id} scope="col" className="p-2 font-bold text-ink">{u.name}</th>)}</tr></thead>
            <tbody>
              {([["Location", (u) => [u.city, u.country].filter(Boolean).join(", ")], ["QS 2027 rank", (u) => rankLabel(u) ?? NOT_VERIFIED], ["Acceptance", acceptanceLabel], ["Students", enrolmentLabel],
                ["Tuition", tuitionLabel], ["IB requirement", (u) => u.ibText ?? NOT_VERIFIED], ["Apply through", (u) => u.applicationSystem ?? NOT_VERIFIED],
                ...(mode ? [["Fit", (u: UniversityView) => { const r = results.get(u.id); return r ? `${r.fitPct}%, ${r.band}` : "-"; }] as [string, (u: UniversityView) => string]] : []),
              ] as [string, (u: UniversityView) => string][]).map(([k, f]) => (
                <tr key={k} className="border-t border-border-soft"><th scope="row" className="p-2 font-medium text-ink-secondary">{k}</th>{compared.map((u) => <td key={u.id} className="p-2 text-ink">{f(u)}</td>)}</tr>
              ))}
            </tbody>
          </table>
        </DialogContent>
      </Dialog>
    </div>
  );
}

// ---- Stage 17: funding ------------------------------------------------------
// Every route comes from a verified row with its own official source, and is shown
// only when the student meets every criterion (the engine checks eligibility first).

function FundingLabel({ label }: { label: RunResult["label"] }) {
  return <span data-testid="funding-label" className="rounded-pill border border-yellow bg-glass-heavy px-3 py-1 text-xs font-bold text-ink shadow-glass">{label}</span>;
}

function FundingDetail({ r, you, studentId }: { r: RunResult; you: boolean; studentId: string }) {
  const routes = r.funding ?? [];
  const exams = r.missingExams ?? [];
  if (!routes.length && !exams.length) return null;
  return (
    <div className="mt-3 flex flex-col gap-2 text-sm" data-testid="funding-detail">
      {routes.map((f) => (
        <div key={`${f.kind}:${f.route}`} className="rounded-lg bg-surface-muted px-3 py-2">
          <p className="font-semibold text-ink">{f.route}{f.amountText ? <span className="font-normal text-ink-secondary">, {f.amountText}</span> : null}{f.deadlineText || f.deadline ? <span className="font-normal text-ink-secondary">. Deadline: {f.deadlineText ?? f.deadline}</span> : null}</p>
          <p className="text-ink-secondary">Qualifies because {f.qualifiesBecause.join("; ")}.{" "}
            {f.sourceUrl ? <a href={f.sourceUrl} target="_blank" rel="noopener noreferrer" className="text-ink underline decoration-yellow decoration-2 underline-offset-2">Official page</a> : null}
          </p>
          {f.scholarshipId && f.deadline ? <AddDeadline studentId={studentId} scholarshipId={f.scholarshipId} you={you} /> : null}
        </div>
      ))}
      {exams.map((e) => (
        <p key={e} className="text-ink-secondary">Needs the {e}, which isn&rsquo;t on {you ? "your" : "their"} record yet, so this isn&rsquo;t counted as a likely option.</p>
      ))}
    </div>
  );
}

function FundingPrompts({ funding, you }: { funding: NonNullable<RecommendationRun["funding"]>; you: boolean }) {
  if (!funding.questions.length && !funding.external.length) return null;
  return (
    <Card className="p-5" data-testid="funding-prompts">
      {funding.questions.length ? (
        <>
          <p className="font-bold text-ink">{you ? "A few answers could open funding you may qualify for" : "Ask the student, to check funding they may qualify for"}</p>
          <ul className="mt-2 flex list-disc flex-col gap-1 pl-5 text-sm text-ink-secondary">{funding.questions.map((q) => <li key={q.key}>{q.text}</li>)}</ul>
          {you ? <Link href="/student/profile#funding" className="mt-3 inline-block text-sm font-semibold text-ink underline decoration-yellow decoration-2 underline-offset-2">Answer on My Profile</Link> : null}
        </>
      ) : null}
      {funding.external.length ? (
        <div className={funding.questions.length ? "mt-4 border-t border-border-soft pt-3" : ""}>
          <p className="font-bold text-ink">Scholarships not tied to one university</p>
          <ul className="mt-2 flex flex-col gap-2 text-sm">{funding.external.map((f) => (
            <li key={f.route}><span className="font-semibold text-ink">{f.route}</span>{f.amountText ? `, ${f.amountText}` : ""}. <span className="text-ink-secondary">Qualifies because {f.qualifiesBecause.join("; ")}.</span>{" "}
              {f.sourceUrl ? <a href={f.sourceUrl} target="_blank" rel="noopener noreferrer" className="text-ink underline decoration-yellow decoration-2 underline-offset-2">Official page</a> : null}</li>
          ))}</ul>
        </div>
      ) : null}
    </Card>
  );
}

function AddDeadline({ studentId, scholarshipId, you }: { studentId: string; scholarshipId: string; you: boolean }) {
  const [state, setState] = useState<"idle" | "busy" | "done" | string>("idle");
  if (state === "done") return <p className="mt-1 text-ink-secondary" role="status">Added to {you ? "your" : "their"} roadmap, under Scholarships.</p>;
  return (
    <div className="mt-1 flex items-center gap-3">
      <Button size="sm" variant="tertiary" disabled={state === "busy"} onClick={async () => { setState("busy"); const r = await addScholarshipDeadline(studentId, scholarshipId); setState(r.ok ? "done" : r.error ?? "error"); }}>
        Add the deadline to {you ? "my" : "their"} roadmap
      </Button>
      {state !== "idle" && state !== "busy" ? <span role="alert" className="text-error-ink">{state}</span> : null}
    </div>
  );
}
