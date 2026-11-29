"use client";

import { useMemo, useState } from "react";
import { ExternalLink, Search } from "lucide-react";
import { Button, Card, Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, StatusPill } from "@epicenter/ui";
import { NO_FILTERS, classLabel, filterAlumni, type AlumniFilters, type AlumniProfile, type BuddyStatus } from "@/lib/alumni";
import { requestBuddy } from "@/lib/actions/alumni";

const field = "w-full rounded-md border border-border-strong bg-surface-raised px-3 py-2.5 text-sm text-ink outline-none focus-visible:ring-2 focus-visible:ring-yellow";
const initials = (n: string) => n.split(/\s+/).map((w) => w[0]).slice(0, 2).join("");
const STATUS = { pending: ["pending", "Waiting for counsellor review"], approved: ["complete", "Buddy approved"], declined: ["neutral", "Not approved"] } as const;

function LinkedIn({ url }: { url: string }) {
  return (
    <a href={url} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1.5 rounded-md border border-border-soft bg-surface-raised px-3 py-2 text-[13px] font-bold text-ink hover:bg-surface-muted focus-visible:outline focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-yellow">
      LinkedIn<ExternalLink className="size-3.5" aria-hidden /><span className="sr-only">(opens in a new tab)</span>
    </a>
  );
}

export function AlumniDirectory({ alumni, requests }: { alumni: AlumniProfile[]; requests: Record<string, BuddyStatus> }) {
  const [f, setF] = useState<AlumniFilters>(NO_FILTERS);
  const [open, setOpen] = useState<AlumniProfile | null>(null);
  const [status, setStatus] = useState(requests);
  const [reason, setReason] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const shown = useMemo(() => filterAlumni(alumni, f), [alumni, f]);
  const set = <K extends keyof AlumniFilters>(k: K, v: AlumniFilters[K]) => setF((x) => ({ ...x, [k]: v }));
  const uniq = (xs: (string | number)[]) => [...new Set(xs.map(String))].sort();
  const selects = [
    ["University", "university", uniq(alumni.map((a) => a.university_name))], ["Country", "country", uniq(alumni.map((a) => a.country))],
    ["Course", "course", uniq(alumni.map((a) => a.course))], ["Indus graduation year", "year", uniq(alumni.map((a) => a.indus_graduation_year)).reverse()],
  ] as const;
  const show = (a: AlumniProfile) => { setOpen(a); setReason(""); setError(null); };
  const send = async () => {
    if (!open) return;
    setPending(true);
    try {
      const res = await requestBuddy(open.id, reason);
      if (res.error) setError(res.error);
      else { setStatus((s) => ({ ...s, [open.id]: "pending" })); setError(null); }
    } catch { setError("We couldn't reach the server. Please try again."); }
    setPending(false);
  };
  const pill = (id: string) => (status[id] ? <StatusPill status={STATUS[status[id]][0]} label={STATUS[status[id]][1]} /> : null);

  return (
    <div className="flex flex-col gap-6">
      <div>
        <h1 className="text-3xl font-bold tracking-tight text-ink">Alumni Network</h1>
        <p className="mt-1 text-ink-secondary">See where Indus graduates went, and ask for a buddy who&rsquo;s been there.</p>
      </div>
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-5">
        <label className="relative sm:col-span-2 xl:col-span-1"><span className="sr-only">Search alumni</span>
          <Search className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-ink-tertiary" aria-hidden />
          <input value={f.query} onChange={(e) => set("query", e.target.value)} placeholder="Search alumni" className={`${field} pl-9`} /></label>
        {selects.map(([label, key, options]) => (
          <label key={key}><span className="sr-only">{label}</span>
            <select value={f[key]} onChange={(e) => set(key, e.target.value)} className={field}>
              <option value="">{label}: any</option>{options.map((o) => <option key={o}>{o}</option>)}
            </select></label>
        ))}
      </div>
      <div className="flex flex-wrap items-center justify-between gap-2 text-sm text-ink-secondary">
        <label className="inline-flex items-center gap-2"><input type="checkbox" checked={f.mentoring} onChange={(e) => set("mentoring", e.target.checked)} className="size-4 accent-yellow" />Open to mentoring</label>
        {alumni.some((a) => a.is_demo) ? <span className="text-xs text-ink-tertiary">Profiles marked Demo are made up for this preview.</span> : null}
      </div>
      {shown.length === 0 ? <Card><p className="text-sm text-ink-secondary">No alumni match. Try clearing a filter.</p></Card> : null}
      <ul className="grid gap-4 md:grid-cols-2 2xl:grid-cols-3" data-testid="alumni-list">
        {shown.map((a) => (
          <li key={a.id}><Card className="flex h-full flex-col gap-3 p-5">
            <div className="flex items-start gap-3">
              <span aria-hidden className="flex size-12 shrink-0 items-center justify-center rounded-full bg-surface-muted font-bold text-ink">{initials(a.full_name)}</span>
              <div className="min-w-0 flex-1">
                <button type="button" onClick={() => show(a)} className="text-left text-lg font-bold text-ink underline-offset-4 hover:underline focus-visible:outline focus-visible:outline-2 focus-visible:outline-yellow">{a.full_name}</button>
                <p className="text-sm text-ink">{a.university_name}</p>
                <p className="text-sm text-ink-secondary">{a.course} · {classLabel(a.class_year)}</p>
                <p className="text-xs text-ink-tertiary">Indus {a.indus_graduation_year}{a.is_demo ? " · Demo" : ""}</p>
              </div>
            </div>
            <div className="flex flex-wrap gap-1.5">{a.help_topics.map((t) => <span key={t} className="rounded-pill border border-border-soft bg-surface-subtle px-2.5 py-1 text-xs text-ink-secondary">{t}</span>)}</div>
            <div className="mt-auto flex flex-wrap items-center gap-2">
              {a.linkedin_url ? <LinkedIn url={a.linkedin_url} /> : null}
              <Button type="button" size="sm" variant="tertiary" onClick={() => show(a)}>View profile</Button>
              {pill(a.id)}
            </div>
          </Card></li>
        ))}
      </ul>
      <Dialog open={open !== null} onOpenChange={(o) => { if (!o) setOpen(null); }}>
        {open ? (
          <DialogContent className="max-h-[85vh] overflow-y-auto bg-glass-heavy">
            <DialogHeader><DialogTitle>{open.full_name}</DialogTitle>
              <DialogDescription>{open.course}, {open.university_name} · {classLabel(open.class_year)} · Indus {open.indus_graduation_year}{open.is_demo ? " · Demo profile" : ""}</DialogDescription></DialogHeader>
            <div className="flex flex-col gap-4 text-sm text-ink">
              {open.bio ? <p>{open.bio}</p> : null}
              {open.current_position ? <p><span className="font-semibold">Now:</span> {open.current_position}</p> : null}
              {open.help_topics.length ? <p><span className="font-semibold">Can help with:</span> {open.help_topics.join(", ")}</p> : null}
              {open.linkedin_url ? <div><LinkedIn url={open.linkedin_url} /></div> : null}
              <div className="border-t border-border-soft pt-4">
                {status[open.id] && status[open.id] !== "declined" ? pill(open.id) : !open.open_to_mentoring ? <p className="text-ink-secondary">Not taking buddies at the moment.</p> : (
                  <div className="flex flex-col gap-2">
                    <label className="flex flex-col gap-1.5 font-semibold">Why would you like {open.full_name.split(" ")[0]} as a buddy?
                      <textarea value={reason} maxLength={500} rows={3} onChange={(e) => setReason(e.target.value)} className={`${field} font-normal`} /></label>
                    <p className="text-xs text-ink-tertiary">This goes to your counsellor, who arranges any introduction. Your contact details aren&rsquo;t shared.</p>
                    {error ? <p role="alert" className="text-error-ink">{error}</p> : null}
                    <Button type="button" onClick={send} disabled={pending || !reason.trim()}>{pending ? "Sending…" : "Request a buddy"}</Button>
                  </div>
                )}
              </div>
            </div>
          </DialogContent>
        ) : null}
      </Dialog>
    </div>
  );
}
