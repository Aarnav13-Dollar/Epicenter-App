"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Button, Card, Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, StatusPill } from "@epicenter/ui";
import { classLabel, type AlumniProfile, type BuddyStatus } from "@/lib/alumni";
import { decideBuddyRequest, saveAlumni } from "@/lib/actions/alumni";

export interface BuddyRow { id: string; studentName: string; alumniName: string; reason: string; status: BuddyStatus }
const field = "w-full rounded-md border border-border-strong bg-surface-raised px-3 py-2 text-sm text-ink outline-none focus-visible:ring-2 focus-visible:ring-yellow";
const FIELDS = [["full_name", "Name"], ["university_name", "University"], ["course", "Course"], ["country", "Country"], ["indus_graduation_year", "Indus graduation year"], ["class_year", "University class year"], ["current_position", "Current role (optional)"], ["linkedin_url", "LinkedIn (optional)"]] as const;

export function AlumniManager({ alumni, requests }: { alumni: AlumniProfile[]; requests: BuddyRow[] }) {
  const router = useRouter();
  const [rows, setRows] = useState(requests);
  const [editing, setEditing] = useState<AlumniProfile | "new" | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const decide = async (id: string, d: "approved" | "declined") => {
    setBusy(true); setError(null);
    try {
      const res = await decideBuddyRequest(id, d);
      if (res.error) setError(res.error);
      else setRows((rs) => rs.map((r) => (r.id === id ? { ...r, status: d } : r)));
    } catch { setError("We couldn't reach the server. Please try again."); }
    setBusy(false);
  };
  const save = async (fd: FormData) => {
    setBusy(true); setError(null);
    try {
      const res = await saveAlumni(editing && editing !== "new" ? editing.id : null, fd);
      if (res.error) setError(res.error);
      else { setEditing(null); router.refresh(); }
    } catch { setError("We couldn't reach the server. Please try again."); }
    setBusy(false);
  };
  const e = editing && editing !== "new" ? editing : null;
  const pending = rows.filter((r) => r.status === "pending");
  const decided = rows.filter((r) => r.status !== "pending");
  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <h1 className="text-3xl font-bold tracking-tight text-ink">Alumni Network</h1>
        <Button type="button" size="sm" onClick={() => { setError(null); setEditing("new"); }}>+ Add alumni profile</Button>
      </div>
      {error && !editing ? <p role="alert" className="text-sm text-error-ink">{error}</p> : null}
      <Card>
        <h2 className="text-lg font-bold text-ink">Buddy requests</h2>
        <p className="mt-1 text-sm text-ink-secondary">Students never contact alumni directly. If you approve, you make the introduction.</p>
        {rows.length === 0 ? <p className="mt-3 text-sm text-ink-tertiary">No requests yet.</p> : null}
        <ul className="mt-3 flex flex-col divide-y divide-border-soft">
          {[...pending, ...decided].map((r) => (
            <li key={r.id} className="flex flex-wrap items-center justify-between gap-3 py-3">
              <div className="min-w-0"><p className="text-sm font-bold text-ink">{r.studentName} would like {r.alumniName}</p><p className="text-sm text-ink-secondary">{r.reason}</p></div>
              {r.status === "pending" ? (
                <div className="flex gap-2"><Button type="button" size="sm" disabled={busy} onClick={() => decide(r.id, "approved")}>Approve</Button><Button type="button" size="sm" variant="tertiary" disabled={busy} onClick={() => decide(r.id, "declined")}>Decline</Button></div>
              ) : <StatusPill status={r.status === "approved" ? "complete" : "neutral"} label={r.status === "approved" ? "Approved" : "Declined"} />}
            </li>
          ))}
        </ul>
      </Card>
      <Card>
        <h2 className="text-lg font-bold text-ink">Profiles</h2>
        <ul className="mt-3 flex flex-col divide-y divide-border-soft">
          {alumni.map((a) => (
            <li key={a.id} className="flex items-center justify-between gap-3 py-2.5">
              <div className="min-w-0"><p className="text-sm font-bold text-ink">{a.full_name}{a.is_demo ? <span className="font-normal text-ink-tertiary"> · Demo</span> : null}{a.is_published ? null : <span className="font-normal text-ink-tertiary"> · Hidden</span>}</p>
                <p className="text-sm text-ink-secondary">{a.course}, {a.university_name} · {classLabel(a.class_year)}</p></div>
              <Button type="button" size="sm" variant="tertiary" aria-label={`Edit ${a.full_name}`} onClick={() => { setError(null); setEditing(a); }}>Edit</Button>
            </li>
          ))}
        </ul>
      </Card>
      <Dialog open={editing !== null} onOpenChange={(o) => { if (!o) setEditing(null); }}>
        {editing ? (
          <DialogContent className="max-h-[88vh] overflow-y-auto bg-glass-heavy">
            <DialogHeader><DialogTitle>{e ? "Edit alumni profile" : "Add alumni profile"}</DialogTitle><DialogDescription>Only add details this person has agreed to share with students.</DialogDescription></DialogHeader>
            <form key={e?.id ?? "new"} onSubmit={(ev) => { ev.preventDefault(); void save(new FormData(ev.currentTarget)); }} className="flex flex-col gap-3 text-sm">
              <div className="grid gap-3 sm:grid-cols-2">{FIELDS.map(([k, label]) => <label key={k} className="flex flex-col gap-1 font-medium text-ink">{label}<input name={k} defaultValue={e?.[k] ?? ""} className={field} /></label>)}</div>
              <label className="flex flex-col gap-1 font-medium text-ink">Short bio<textarea name="bio" rows={2} defaultValue={e?.bio ?? ""} className={field} /></label>
              <label className="flex flex-col gap-1 font-medium text-ink">Can help with (separate with commas)<input name="help_topics" defaultValue={e?.help_topics.join(", ") ?? ""} className={field} /></label>
              <label className="inline-flex items-center gap-2"><input type="checkbox" name="open_to_mentoring" defaultChecked={e?.open_to_mentoring ?? false} className="size-4 accent-yellow" />Open to mentoring</label>
              <label className="inline-flex items-center gap-2"><input type="checkbox" name="is_published" defaultChecked={e?.is_published ?? true} className="size-4 accent-yellow" />Visible to students</label>
              {error ? <p role="alert" className="text-error-ink">{error}</p> : null}
              <DialogFooter><Button type="button" variant="tertiary" onClick={() => setEditing(null)}>Cancel</Button><Button type="submit" disabled={busy}>{busy ? "Saving…" : "Save profile"}</Button></DialogFooter>
            </form>
          </DialogContent>
        ) : null}
      </Dialog>
    </div>
  );
}
