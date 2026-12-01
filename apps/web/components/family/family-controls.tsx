"use client";

import { useEarlyText } from "@/lib/use-early-text";
import { useRef, useState, useTransition } from "react";
import { useSafeActionState } from "@/lib/use-safe-action-state";
import { useRouter } from "next/navigation";
import { Check, Copy } from "lucide-react";
import { Button, Card, CardDescription, CardTitle, Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, StatusPill } from "@epicenter/ui";
import { acceptInvite, giveConsent, inviteParent, revokeInvite, setCompassForFamily, shareDocument, signUpParent, unlinkParent, withdrawConsent, type FamilyState } from "@/lib/actions/family";
import { fmtDate } from "@/lib/opportunity-view";

const field = "w-full rounded-md border border-border-strong bg-surface-raised px-3 py-2.5 text-sm text-ink outline-none focus-visible:ring-2 focus-visible:ring-yellow";
function useRun() {
  const [busy, setBusy] = useState(false); const [error, setError] = useState<string | null>(null); const [refreshing, start] = useTransition(); const router = useRouter(); const running = useRef(false);
  // A redirect() inside an action rejects on purpose; let Next handle it.
  const run = async (fn: () => Promise<FamilyState>) => { if (running.current) return {}; running.current = true; setBusy(true); setError(null); try { const r = await fn(); if (r?.error) setError(r.error); else start(() => router.refresh()); return r ?? {}; } catch (e) { if (String((e as { digest?: string })?.digest).startsWith("NEXT_REDIRECT")) throw e; setError("Something went wrong. Please try again."); return { error: "x" }; } finally { running.current = false; setBusy(false); } };
  return { busy: busy || refreshing, error, run };
}
export function ConsentForm({ studentId, version, firstName }: { studentId: string; version: string; firstName: string }) {
  const [ok, setOk] = useState(false); const { busy, error, run } = useRun();
  return <div className="mt-6 border-t border-border-soft pt-5"><label className="flex items-start gap-3 text-sm text-ink"><input type="checkbox" className="mt-0.5 size-4 accent-yellow" checked={ok} onChange={(e) => setOk(e.target.checked)} />I am {firstName}&rsquo;s parent or legal guardian. I have read this and I agree to Epicenter handling {firstName}&rsquo;s information in this way.</label>
    {error ? <p role="alert" className="mt-2 text-sm text-error-ink">{error}</p> : null}<Button className="mt-4" disabled={!ok || busy} onClick={() => run(() => giveConsent(studentId, version))}>{busy ? "Saving…" : "I agree"}</Button></div>;
}
export function WithdrawConsent({ studentId, firstName }: { studentId: string; firstName: string }) {
  const [open, setOpen] = useState(false); const { busy, error, run } = useRun();
  return <><button type="button" onClick={() => setOpen(true)} className="text-xs text-ink-secondary underline underline-offset-4">Withdraw my agreement</button>
    <Dialog open={open} onOpenChange={setOpen}><DialogContent strength="strong" className="bg-glass-heavy"><DialogHeader><DialogTitle>Withdraw your agreement?</DialogTitle><DialogDescription>You will stop seeing {firstName}&rsquo;s information here straight away. You can agree again at any time.</DialogDescription></DialogHeader>{error ? <p role="alert" className="text-sm text-error-ink">{error}</p> : null}<DialogFooter><Button variant="tertiary" onClick={() => setOpen(false)}>Keep it</Button><Button variant="destructive" disabled={busy} onClick={() => run(() => withdrawConsent(studentId))}>Withdraw</Button></DialogFooter></DialogContent></Dialog></>;
}
export function InviteSignup({ token }: { token: string }) {
  const [state, action, pending] = useSafeActionState(signUpParent.bind(null, token), {} as FamilyState);
  if (state.message) return <p role="status" className="mt-6 text-sm text-ink">{state.message}</p>;
  return <form action={action} className="mt-6 flex flex-col gap-4">{([["name", "Your name", "text", "name"], ["email", "The email you were invited with", "email", "email"], ["password", "Choose a password", "password", "new-password"]] as const).map(([n, l, t, a]) => <label key={n} className="flex flex-col gap-1.5 text-sm font-medium text-ink">{l}<input name={n} type={t} autoComplete={a} required minLength={t === "password" ? 8 : undefined} className={field} /></label>)}
    {state.error ? <p role="alert" className="text-sm text-error-ink">{state.error}</p> : null}<Button type="submit" disabled={pending}>{pending ? "Creating your account…" : "Create account"}</Button></form>;
}
export function AcceptInvite({ token }: { token: string }) { const { busy, error, run } = useRun(); return <div className="mt-6"><Button disabled={busy} onClick={() => run(() => acceptInvite(token))}>Link this child to my account</Button>{error ? <p role="alert" className="mt-2 text-sm text-error-ink">{error}</p> : null}</div>; }

export interface InviteRow { id: string; email: string; expires_at: string; used_at: string | null; revoked_at: string | null }
export interface LinkRow { parent_id: string; email: string | null; consent: { version: string; agreed_at: string } | null }
export function FamilyPanel({ studentId, invites, links, compass, hasCompass }: { studentId: string; invites: InviteRow[]; links: LinkRow[]; compass: boolean; hasCompass: boolean }) {
  const [email, setEmail] = useState(""); const early = useEarlyText<HTMLInputElement>(setEmail); const [link, setLink] = useState<string | null>(null); const [copied, setCopied] = useState(false); const { busy, error, run } = useRun();
  const open = invites.filter((i) => !i.used_at && !i.revoked_at && Date.parse(i.expires_at) > Date.now()); const full = links.length + open.length >= 2;
  return <div className="flex flex-col gap-4">
    <Card><CardTitle>Parents</CardTitle><CardDescription>Up to two. A parent sees nothing until they have agreed to the consent text.</CardDescription>
      <ul className="mt-4 flex flex-col divide-y divide-border-soft">{links.map((l) => <li key={l.parent_id} className="flex flex-wrap items-center gap-3 py-3"><span className="flex-1 text-sm font-semibold text-ink">{l.email ?? "Linked parent"}</span><StatusPill status={l.consent ? "complete" : "pending"} label={l.consent ? `Agreed ${fmtDate(l.consent.agreed_at)}` : "Not agreed yet"} /><Button size="sm" variant="ghost" disabled={busy} onClick={() => run(() => unlinkParent(l.parent_id, studentId))}>Remove</Button></li>)}
        {open.map((i) => <li key={i.id} className="flex flex-wrap items-center gap-3 py-3"><span className="flex-1 text-sm text-ink">{i.email}</span><StatusPill status="pending" label={`Invited, until ${fmtDate(i.expires_at)}`} /><Button size="sm" variant="ghost" disabled={busy} onClick={() => run(() => revokeInvite(i.id))}>Cancel invite</Button></li>)}</ul>
      {full ? null : <form className="mt-4 flex flex-wrap items-end gap-3" onSubmit={async (e) => { e.preventDefault(); setLink(null); setCopied(false); const r = await run(() => inviteParent(studentId, email)); if (r.link) { setLink(r.link); setEmail(""); } }}><label className="flex min-w-64 flex-1 flex-col gap-1.5 text-sm font-medium text-ink">Parent&rsquo;s email<input type="email" required ref={early} value={email} onChange={(e) => setEmail(e.target.value)} className={field} /></label><Button type="submit" disabled={busy}>{busy ? "Creating…" : "Create invite"}</Button></form>}
      {link ? <div className="mt-4 rounded-md border border-border-soft bg-surface-subtle p-4"><p className="text-sm font-semibold text-ink">Send this link to the parent yourself. It is shown once and works for 14 days.</p><div className="mt-2 flex gap-2"><input readOnly aria-label="Invite link" value={link} className={field} onFocus={(e) => e.target.select()} /><Button size="sm" variant="tertiary" onClick={async () => { await navigator.clipboard.writeText(link).then(() => setCopied(true)).catch(() => undefined); }}>{copied ? <Check aria-hidden /> : <Copy aria-hidden />}{copied ? "Copied" : "Copy"}</Button></div></div> : null}
      {error ? <p role="alert" className="mt-3 text-sm text-error-ink">{error}</p> : null}</Card>
    <Card><CardTitle>Release the Compass to the family</CardTitle><CardDescription>Hidden from parents until you release it. They then see the description of who the student is, in the third person and without quotes from their story, and their interest and reasoning scores. Never conversation starters, gaps, working style scores or anything from counsellor-only notes.</CardDescription><label className="mt-3 flex w-fit items-center gap-2 text-sm text-ink"><input type="checkbox" className="size-4 accent-yellow" disabled={!hasCompass || busy} checked={compass} onChange={(e) => run(() => setCompassForFamily(studentId, e.target.checked))} />Release the Compass to parents</label>{hasCompass ? null : <p className="mt-2 text-sm text-ink-secondary">Release the Compass to the student first.</p>}</Card>
  </div>;
}
export function ShareDocuments({ docs }: { docs: { id: string; name: string; shared: boolean }[] }) {
  const { busy, error, run } = useRun();
  return <Card><CardTitle>Share your essays and documents</CardTitle><CardDescription>Your family can&rsquo;t see any of these unless you turn one on. You can turn it off again whenever you like.</CardDescription>
    {docs.length ? <ul className="mt-4 flex flex-col divide-y divide-border-soft">{docs.map((d) => <li key={d.id} className="py-2.5"><label className="flex items-center gap-3 text-sm text-ink"><input type="checkbox" className="size-4 accent-yellow" checked={d.shared} disabled={busy} onChange={(e) => run(() => shareDocument(d.id, e.target.checked))} /><span className="flex-1">{d.name}</span><span className="text-xs text-ink-secondary">{d.shared ? "Family can see this" : "Only you and your counsellor"}</span></label></li>)}</ul> : <p className="mt-3 text-sm text-ink-secondary">You haven&rsquo;t uploaded any documents yet.</p>}{error ? <p role="alert" className="mt-2 text-sm text-error-ink">{error}</p> : null}</Card>;
}
