"use client";

import { useState } from "react";
import { X } from "lucide-react";

// Stage 11 Prompt 11.8: a generic add/remove chip list for plain strings
// (multiple-choice options here), matching the extracurriculars rebuild's
// add/remove pattern from Prompt 11.5 rather than a comma-separated text
// input a typo could silently corrupt.
export function ChipListEditor({
  values,
  onChange,
  placeholder = "Add an option…",
  ariaLabel = "New option",
}: {
  values: string[];
  onChange: (next: string[]) => void;
  placeholder?: string;
  ariaLabel?: string;
}) {
  const [draft, setDraft] = useState("");

  function add() {
    const v = draft.trim();
    if (!v || values.includes(v)) return;
    onChange([...values, v]);
    setDraft("");
  }

  function remove(v: string) {
    onChange(values.filter((o) => o !== v));
  }

  return (
    <div className="flex flex-col gap-2">
      {values.length ? (
        <div className="flex flex-wrap gap-1.5">
          {values.map((v) => (
            <span
              key={v}
              className="inline-flex items-center gap-1 rounded-pill border border-border-strong bg-surface-muted py-1 pl-2.5 pr-1.5 text-xs font-medium text-ink"
            >
              {v}
              <button
                type="button"
                aria-label={`Remove option ${v}`}
                onClick={() => remove(v)}
                className="rounded-full p-0.5 text-ink-tertiary transition-colors hover:text-ink"
              >
                <X className="size-3" aria-hidden />
              </button>
            </span>
          ))}
        </div>
      ) : null}
      <div className="flex gap-2">
        <input
          type="text"
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              e.preventDefault();
              add();
            }
          }}
          placeholder={placeholder}
          aria-label={ariaLabel}
          className="w-full rounded-md border border-border-strong bg-surface-raised px-3 py-1.5 text-sm text-ink outline-none focus-visible:ring-2 focus-visible:ring-yellow"
        />
        <button
          type="button"
          onClick={add}
          className="shrink-0 rounded-md border border-border-strong px-3 py-1.5 text-xs font-semibold text-ink-secondary transition-colors hover:text-ink"
        >
          Add
        </button>
      </div>
    </div>
  );
}
