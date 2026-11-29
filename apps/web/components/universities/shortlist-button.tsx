"use client";

import { useState } from "react";
import { Bookmark, BookmarkCheck } from "lucide-react";
import { Button, cn } from "@epicenter/ui";
import { addUniversity, suggestUniversity } from "@/lib/actions/shortlist";

// Student: suggests to the counsellor (existing suggest -> approve flow).
// Counsellor: adds directly. Nothing reaches a student's list without one.
export function ShortlistButton({ studentId, audience, name, country, initiallyListed, iconOnly = false, onListed }: {
  studentId: string; audience: "student" | "counsellor"; name: string; country: string;
  initiallyListed: boolean; iconOnly?: boolean; onListed?: () => void;
}) {
  const [listed, setListed] = useState(initiallyListed);
  const [error, setError] = useState<string | null>(null);
  // Plain state, not a transition: transitions stay pending in production builds
  // after a revalidating action (SESSION_NOTES 23 Nov, defect 2).
  const [pending, setPending] = useState(false);
  const label = listed
    ? audience === "student" ? "Suggested to your counsellor" : "On the shortlist"
    : audience === "student" ? "Suggest to my counsellor" : "Add to shortlist";
  const submit = async () => {
    setPending(true);
    const fd = new FormData();
    fd.set("university", name);
    fd.set("country", country);
    fd.set("studentId", studentId);
    const res = audience === "student" ? await suggestUniversity({}, fd) : await addUniversity({}, fd);
    if (res.error) setError(res.error);
    else { setListed(true); setError(null); onListed?.(); }
    setPending(false);
  };
  const Icon = listed ? BookmarkCheck : Bookmark;
  return (
    <span className="inline-flex flex-col gap-1">
      {iconOnly ? (
        <button type="button" onClick={submit} disabled={listed || pending} aria-label={`${label}: ${name}`} title={label}
          className={cn("rounded-sm p-1 transition-colors duration-150 ease-out focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-yellow",
            listed ? "text-ink" : "text-ink-tertiary hover:text-ink")}>
          <Icon className="size-5" aria-hidden />
        </button>
      ) : (
        <Button type="button" onClick={submit} disabled={listed || pending}>
          <Icon className="size-4" aria-hidden />{pending ? "Sending…" : label}
        </Button>
      )}
      {error ? <span role="alert" className="text-xs text-error-ink">{error}</span> : null}
    </span>
  );
}
