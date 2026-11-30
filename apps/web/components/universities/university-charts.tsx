"use client";

import { useState } from "react";
import { BookOpen, Coins, GraduationCap, Home, Receipt, User, Utensils, Wallet, type LucideIcon } from "lucide-react";
import { Card, cn } from "@epicenter/ui";
import type { ScoreRange, UniversityView } from "@/lib/university-data";
import { INR_RATE, inr, money, pictogram, position, showPastYears } from "@/lib/university-tabs";

// Doctrine colours only: yellow, black and the warm greys.
const SHADES = ["#EDC001", "#000000", "#85857E", "#D7D7CF", "#E6CF5A", "#5F5F59", "#E8E8E2"];

export function Segmented<T extends string>({ label, value, options, onChange }: { label: string; value: T; options: { value: T; label: string }[]; onChange: (v: T) => void }) {
  return (
    <div role="group" aria-label={label} className="inline-flex rounded-md border border-border-soft bg-surface-muted p-1">
      {options.map((o) => (
        <button key={o.value} type="button" aria-pressed={value === o.value} onClick={() => onChange(o.value)}
          className={cn("rounded px-3 py-1.5 text-sm transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-yellow", value === o.value ? "bg-surface-raised font-semibold text-ink shadow-sm" : "text-ink-secondary hover:text-ink")}>{o.label}</button>
      ))}
    </div>
  );
}

function Source({ url, text }: { url: string; text: string }) {
  return <p className="mt-4 text-xs text-ink-tertiary"><a href={url} target="_blank" rel="noopener noreferrer" className="underline">Source</a>{text ? `, ${text}` : ""}</p>;
}

export function AdmissionsOutcomes({ u }: { u: UniversityView }) {
  const [view, setView] = useState<"single" | "past">("single");
  if (u.acceptanceRate === null) return null;
  const past = showPastYears(u);
  const s = u.sources.acceptance_rate;
  return (
    <section><h2 className="mb-4 text-2xl font-bold tracking-tight text-ink">Admissions outcomes</h2>
      <Card>
        <div className="flex flex-wrap items-center justify-between gap-3"><h3 className="text-lg font-semibold text-ink">Acceptance rate: {u.acceptanceRate}%</h3>
          {past ? <Segmented label="Period" value={view} onChange={setView} options={[{ value: "single", label: "Single year" }, { value: "past", label: "Past years" }]} /> : null}</div>
        {view === "single" ? (
          <div role="img" aria-label={`${u.acceptanceRate}% of applicants admitted`} className="mt-6 grid grid-cols-10 gap-2 lg:grid-cols-[repeat(20,minmax(0,1fr))]">
            {pictogram(u.acceptanceRate).map((fill, i) => (
              <span key={i} className="relative block" aria-hidden><User className="size-full max-h-9 fill-border-soft text-border-soft" />
                {fill > 0 ? <span className="absolute inset-0 overflow-hidden" style={{ clipPath: `inset(0 ${(1 - fill) * 100}% 0 0)` }}><User className="size-full max-h-9 fill-yellow text-yellow" /></span> : null}</span>
            ))}
          </div>
        ) : (
          <div className="mt-6 flex flex-col gap-3">{u.acceptanceHistory.map((h) => (
            <div key={h.year} className="grid grid-cols-[48px_minmax(0,1fr)_56px] items-center gap-3 text-sm"><span className="text-ink-secondary">{h.year}</span>
              <span className="h-2.5 overflow-hidden rounded-pill bg-surface-muted"><span className="block h-full rounded-pill bg-yellow" style={{ width: `${position(h.rate, 0, 30)}%` }} /></span><span className="text-right font-semibold text-ink">{h.rate}%</span></div>
          ))}<p className="text-xs text-ink-tertiary">Offers as a share of applications. Bars run from 0 to 30%.</p></div>
        )}
        {view === "past" ? <Source url={u.acceptanceHistory[0].url} text="computed from published applications and offers" /> : s ? <Source url={s.url} text={[s.year ? `as of ${s.year}` : "", s.note ?? ""].filter(Boolean).join(". ")} /> : null}
      </Card></section>
  );
}

export function ScoreBand({ r, studentScore }: { r: ScoreRange; studentScore: number | null }) {
  // The axis starts part-way up so the band is readable; its start is labelled
  // and it drops to include the student's own score.
  const floor = r.scaleMax === 36 ? 24 : r.scaleMax === 800 ? 600 : 1200;
  const lo = Math.max(r.scaleMin, Math.min(floor, studentScore ?? floor, r.min));
  const a = position(r.min, lo, r.scaleMax);
  const b = position(r.max, lo, r.scaleMax);
  const m = studentScore === null ? null : position(studentScore, lo, r.scaleMax);
  return (
    <Card><div className="flex items-baseline justify-between gap-3"><h3 className="text-sm font-semibold text-ink">{r.label} middle 50%</h3><p className="whitespace-nowrap text-2xl font-bold tracking-tight text-ink">{r.min}–{r.max}</p></div>
      <div className="relative mt-12" role="img" aria-label={`Middle half of students score ${r.min} to ${r.max}${studentScore === null ? "" : `. Your score is ${studentScore}`}`}>
        <div className="h-4 overflow-hidden rounded-pill bg-surface-muted"><div className="h-full rounded-pill bg-yellow" style={{ marginLeft: `${a}%`, width: `${Math.max(b - a, 1.5)}%` }} /></div>
        {m !== null ? <div className="absolute -top-8 flex -translate-x-1/2 flex-col items-center" style={{ left: `${Math.min(Math.max(m, 8), 92)}%` }}><span className="whitespace-nowrap rounded-pill bg-ink px-2 py-0.5 text-[11px] font-bold text-paper">{studentScore}</span><span className="h-10 w-0.5 bg-ink" /></div> : null}
      </div>
      <div className="mt-2 flex justify-between text-xs text-ink-tertiary"><span>{lo}</span><span>{r.scaleMax}</span></div>
      <Source url={r.url} text={`as of ${r.year}`} /></Card>
  );
}

export function RankingOverTime({ u }: { u: UniversityView }) {
  const usable = u.rankingHistory.filter((h) => h.points.length >= 3);
  const [pub, setPub] = useState(usable[0]?.publisher ?? "");
  const h = usable.find((x) => x.publisher === pub);
  if (!h) return null;
  const years = h.points.map((p) => p.year), ranks = h.points.map((p) => p.rank);
  const max = Math.max(...ranks, 2);
  const xy = h.points.map((p) => [40 + position(p.year, Math.min(...years), Math.max(...years)) * 5.4, 20 + position(p.rank, 1, max) * 1.6]);
  return (
    <section><h2 className="mb-4 text-2xl font-bold tracking-tight text-ink">Ranking over time</h2><Card>
      <select aria-label="Ranking publisher" value={pub} onChange={(e) => setPub(e.target.value)} className="rounded-md border border-border-strong bg-surface-raised px-3 py-2 text-sm">{usable.map((x) => <option key={x.publisher}>{x.publisher}</option>)}</select>
      <svg viewBox="0 0 600 210" className="mt-4 w-full" role="img" aria-label={`${pub} rank by year`}><polyline points={xy.map((p) => p.join(",")).join(" ")} fill="none" stroke="#EDC001" strokeWidth="3" />{xy.map(([x, y], i) => <g key={i}><circle cx={x} cy={y} r="4" /><text x={x} y={205} textAnchor="middle" fontSize="11" fill="#5F5F59">{years[i]}</text></g>)}</svg>
    </Card></section>
  );
}

const ICONS: [RegExp, LucideIcon][] = [[/tuition/i, GraduationCap], [/housing|room/i, Home], [/food/i, Utensils], [/book|study/i, BookOpen], [/personal/i, Wallet], [/fee/i, Receipt]];
export function Costs({ u }: { u: UniversityView }) {
  const [i, setI] = useState(0);
  const [view, setView] = useState<"sticker" | "aid">("sticker");
  const c = u.costs[i];
  if (!c) {
    if (u.tuition === null || !u.currency) return null;
    const s = u.sources.tuition_international;
    return <Card><p className="text-sm text-ink-secondary">Tuition per year (international)</p><p className="mt-1 text-3xl font-bold text-ink">{money(u.tuition, u.currency)}</p>{inr(u.tuition, u.currency) ? <p className="text-sm text-ink-secondary">{inr(u.tuition, u.currency)} at the {INR_RATE.date} RBI reference rate</p> : null}{s ? <Source url={s.url} text={s.note ?? ""} /> : null}</Card>;
  }
  const total = c.lines.reduce((a, l) => a + l.amount, 0);
  const R = 70, L = 2 * Math.PI * R;
  let run = 0;
  const np = u.netPrice;
  const complete = c.lines.length > 1;
  return (
    <section><h2 className="mb-4 text-2xl font-bold tracking-tight text-ink">Tuition and living costs</h2>
      <Card><div className={cn("grid items-center gap-8", complete && view === "sticker" && "md:grid-cols-[220px_minmax(0,1fr)]")}>
        {complete && view === "sticker" ? (
          <div className="flex flex-col items-center gap-2"><div className="relative size-48">
            <svg viewBox="0 0 180 180" className="size-full -rotate-90" role="img" aria-label={`Total ${money(total, c.currency)} per academic year`}>
              {c.lines.map((l, k) => { const len = (l.amount / total) * L; const gap = Math.min(3, len / 3); const el = <circle key={l.label} cx="90" cy="90" r={R} fill="none" stroke={SHADES[k % SHADES.length]} strokeWidth="18" strokeDasharray={`${len - gap} ${L - len + gap}`} strokeDashoffset={-run} />; run += len; return el; })}
            </svg><span className="absolute inset-0 flex items-center justify-center text-2xl font-bold text-ink">{money(total, c.currency)}</span></div>
            <p className="text-sm text-ink-secondary">{c.partial ? "Living costs per academic year" : "Per academic year"}</p>{inr(total, c.currency) ? <p className="text-sm text-ink-secondary">{inr(total, c.currency)}</p> : null}</div>
        ) : null}
        <div className="flex flex-col gap-4">
          {np ? <div><Segmented label="Price" value={view} onChange={setView} options={[{ value: "sticker", label: "Sticker price" }, { value: "aid", label: "After financial aid" }]} /></div> : null}
          {view === "aid" && np ? (
            <div><p className="text-3xl font-bold text-ink">{money(np.amount, np.currency)}</p><p className="text-sm text-ink-secondary">{inr(np.amount, np.currency)}</p><p className="mt-2 text-sm text-ink">{np.label}, {np.year}.</p><p className="text-sm text-ink-secondary">US average, may not apply to international students.</p><Source url={np.url} text="" /></div>
          ) : (<>
            <select aria-label="Academic year" value={i} onChange={(e) => setI(Number(e.target.value))} className="w-full rounded-md border border-border-strong bg-surface-raised px-3 py-2.5 text-sm text-ink outline-none focus-visible:ring-2 focus-visible:ring-yellow">{u.costs.map((x, k) => <option key={x.year} value={k}>{x.year}</option>)}</select>
            {c.lines.map((l, k) => { const Icon = ICONS.find(([re]) => re.test(l.label))?.[1] ?? Coins; return (
              <div key={l.label}><div className="mb-1.5 flex items-center justify-between gap-3 text-sm"><span className="inline-flex items-center gap-2 text-ink-secondary"><Icon className="size-4" aria-hidden />{l.label}</span><span className="text-right font-semibold text-ink">{money(l.amount, c.currency)}{inr(l.amount, c.currency) ? <span className="block text-xs font-normal text-ink-tertiary">{inr(l.amount, c.currency)}</span> : null}</span></div>
                <div className="h-2 overflow-hidden rounded-pill bg-surface-muted"><div className="h-full rounded-pill" style={{ width: `${(l.amount / total) * 100}%`, background: SHADES[k % SHADES.length] }} /></div></div>); })}
          </>)}
        </div></div>
        {c.application_fee ? <p className="mt-6 flex justify-between border-t border-border-soft pt-4 text-sm text-ink-secondary"><span className="inline-flex items-center gap-2"><Receipt className="size-4" aria-hidden />Application fee</span><span className="font-semibold text-ink">{money(c.application_fee, c.currency)}</span></p> : null}
        {view === "sticker" ? <Source url={c.url} text={`${c.year}. ${c.note ?? ""}${inr(1, c.currency) ? ` Rupee figures use the RBI reference rate of ${INR_RATE.date}.` : ""}`} /> : null}
      </Card></section>
  );
}
