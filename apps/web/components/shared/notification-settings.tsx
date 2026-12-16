"use client";

import { useEffect, useState } from "react";
import { Button, Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@epicenter/ui";
import { getNotificationSettings, saveNotificationSettings, type NotifySettings } from "@/lib/actions/automation";

type Key = keyof NotifySettings;
// Only the choices that mean something for this role are shown; the rest keep their defaults.
const OPTIONS: { key: Key; label: string; hint: string; roles: string[] }[] = [
  { key: "in_app_reminders", label: "Reminders in Epicenter", hint: "Due dates, overdue tasks and applications with missing requirements, in this panel.", roles: ["student"] },
  { key: "email_reminders", label: "Reminder emails", hint: "One email on a day something new needs your attention.", roles: ["student"] },
  { key: "in_app_reminders", label: "Review reminders in Epicenter", hint: "Tasks waiting 3 or more days for your review.", roles: ["counsellor", "head_of_counselling"] },
  { key: "email_digest", label: "Weekly digest email", hint: "Monday: overdue work, reviews and applications across your caseload.", roles: ["counsellor", "head_of_counselling"] },
  { key: "email_reports", label: "Monthly report emails", hint: "A copy of the monthly report your counsellor sends.", roles: ["student", "parent"] },
];

export function NotificationSettingsDialog({ open, onOpenChange, role }: { open: boolean; onOpenChange: (o: boolean) => void; role: string | null }) {
  const [s, setS] = useState<NotifySettings | null>(null);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ error?: string; ok?: string } | null>(null);
  useEffect(() => {
    if (!open) return;
    setMsg(null);
    getNotificationSettings().then(setS).catch(() => setMsg({ error: "We couldn't load your settings." }));
  }, [open]);
  const options = OPTIONS.filter((o) => role && o.roles.includes(role));
  async function save() {
    if (!s) return;
    setBusy(true); setMsg(null);
    const r = await saveNotificationSettings(s).catch(() => ({ error: "We couldn't save your settings. Please try again." }));
    setBusy(false);
    setMsg(r.error ? { error: r.error } : { ok: "Saved." });
  }
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="bg-glass-heavy">
        <DialogHeader>
          <DialogTitle>Notification settings</DialogTitle>
          <DialogDescription>Choose what Epicenter sends you. Messages about your account are always sent.</DialogDescription>
        </DialogHeader>
        {!options.length ? <p className="text-sm text-ink-secondary">There are no optional notifications for your account.</p>
          : !s ? <p className="text-sm text-ink-secondary" role="status">Loading…</p>
          : <fieldset className="flex flex-col gap-3"><legend className="sr-only">Notifications</legend>{options.map((o) => (
            <label key={o.key + o.label} className="flex cursor-pointer items-start gap-3 rounded-md border border-border-soft bg-surface-raised p-3">
              <input type="checkbox" checked={s[o.key]} onChange={(e) => setS({ ...s, [o.key]: e.target.checked })} className="mt-0.5 size-4 accent-[#EDC001]" />
              <span><span className="block text-sm font-semibold text-ink">{o.label}</span><span className="block text-xs text-ink-secondary">{o.hint}</span></span>
            </label>))}</fieldset>}
        {msg?.error ? <p role="alert" className="text-sm text-error-ink">{msg.error}</p> : null}
        {msg?.ok ? <p role="status" className="text-sm text-ink-secondary">{msg.ok}</p> : null}
        <DialogFooter>
          <Button variant="tertiary" onClick={() => onOpenChange(false)}>Close</Button>
          {options.length ? <Button disabled={busy || !s} onClick={save}>{busy ? "Saving…" : "Save settings"}</Button> : null}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
