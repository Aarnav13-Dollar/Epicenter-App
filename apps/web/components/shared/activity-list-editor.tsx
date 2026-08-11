"use client";

import { useState } from "react";
import { X } from "lucide-react";
import { cn } from "@epicenter/ui";

export type Activity = { activity: string; role: string; duration: string };

const fieldClass =
  "w-full rounded-md border border-border-strong bg-surface-raised px-3 py-2 text-sm text-ink outline-none placeholder:text-ink-tertiary focus-visible:ring-2 focus-visible:ring-yellow";

function emptyRow(): Activity {
  return { activity: "", role: "", duration: "" };
}

// Stage 11 Prompt 11.5: individual addable/removable activity cards, replacing
// the old single free-text extracurriculars block. Submits as a JSON blob via
// a hidden input (same pattern as create-form-dialog.tsx's question list) so
// the parent form's server action gets a plain array, not a form-encoded
// mess. Every field is aria-labeled rather than visually <label>-wrapped so
// the remove button aligns on one flex row without a magic-number offset
// hack (the exact bug Prompt 11.8 later fixes elsewhere in the app).
export function ActivityListEditor({
  name = "extracurriculars",
  defaultValue,
}: {
  name?: string;
  defaultValue: Activity[];
}) {
  const [rows, setRows] = useState<Activity[]>(
    defaultValue.length ? defaultValue : [emptyRow()],
  );

  const serialized = JSON.stringify(
    rows
      .map((r) => ({
        activity: r.activity.trim(),
        role: r.role.trim(),
        duration: r.duration.trim(),
      }))
      .filter((r) => r.activity),
  );

  function update(index: number, field: keyof Activity, value: string) {
    setRows((prev) =>
      prev.map((r, i) => (i === index ? { ...r, [field]: value } : r)),
    );
  }

  function remove(index: number) {
    setRows((prev) => {
      const next = prev.filter((_, i) => i !== index);
      return next.length ? next : [emptyRow()];
    });
  }

  return (
    <div className="flex flex-col gap-3">
      <input type="hidden" name={name} value={serialized} />
      {rows.map((row, i) => (
        <div
          key={i}
          className="@container flex items-center gap-2 rounded-md border border-border-soft bg-surface-raised p-3"
        >
          {/* This row lives inside fixed-width columns (the 448px onboarding
              shell, the ~520px profile dialog) that are always narrower than
              the viewport — a viewport breakpoint (`sm:grid-cols-3`) fired on
              every desktop viewport regardless of actual available width,
              squeezing three fields into ~140px columns and truncating their
              placeholders. A container query reacts to the row's own width
              instead, so it only goes three-across when there's genuinely
              room. Plain fix, not an apple-design override. */}
          <div className="grid flex-1 gap-2 @lg:grid-cols-3">
            <input
              aria-label="Activity"
              placeholder="Activity, e.g. Robotics Club"
              value={row.activity}
              onChange={(e) => update(i, "activity", e.target.value)}
              className={fieldClass}
            />
            <input
              aria-label="Role"
              placeholder="Role (optional)"
              value={row.role}
              onChange={(e) => update(i, "role", e.target.value)}
              className={fieldClass}
            />
            <input
              aria-label="Duration"
              placeholder="Duration (optional)"
              value={row.duration}
              onChange={(e) => update(i, "duration", e.target.value)}
              className={fieldClass}
            />
          </div>
          <button
            type="button"
            aria-label="Remove activity"
            onClick={() => remove(i)}
            className={cn(
              "shrink-0 rounded-md p-1.5 text-ink-tertiary transition-colors hover:bg-surface-muted hover:text-ink",
              "focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-yellow",
            )}
          >
            <X className="size-4" aria-hidden />
          </button>
        </div>
      ))}
      <button
        type="button"
        onClick={() => setRows((prev) => [...prev, emptyRow()])}
        className="w-fit text-xs font-semibold text-ink-secondary underline hover:text-ink"
      >
        + Add Activity
      </button>
    </div>
  );
}
