"use client";

import { Search } from "lucide-react";
import { useMemo, useState } from "react";
import { cn } from "@epicenter/ui";
import {
  IB_SUBJECT_GROUPS,
  parseSubjectString,
  type IbLevel,
} from "@/lib/ib-subjects";

// Stage 11 Prompt 11.6: replaces the free-text subjects textarea with a real
// structured selector over the six official IB DP subject groups. Checkbox +
// radiogroup semantics (not button-cycling) since this is exactly the kind
// of form control the onboarding wizard's a11y audit (Stage 3) cares about.
// Submits as a JSON array of "{Subject} {HL|SL}" strings via a hidden input,
// matching the storage format already used by seeded student_profiles data.
//
// All 6 groups x their subjects don't fit an unbounded dialog on a normal
// laptop screen — the search filter + capped-height scroll region below is
// what keeps the header/footer/selected-count visible instead of the whole
// dialog overflowing the viewport.
export function SubjectGroupSelector({
  name = "subjects",
  defaultValue,
}: {
  name?: string;
  defaultValue: string[];
}) {
  const [selected, setSelected] = useState<Record<string, IbLevel>>(() => {
    const map: Record<string, IbLevel> = {};
    for (const s of defaultValue) {
      const parsed = parseSubjectString(s);
      if (parsed) map[parsed.subject] = parsed.level;
    }
    return map;
  });
  const [query, setQuery] = useState("");

  const serialized = JSON.stringify(
    Object.entries(selected).map(([subject, level]) => `${subject} ${level}`),
  );

  const filteredGroups = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return IB_SUBJECT_GROUPS;
    return IB_SUBJECT_GROUPS.map((group) => ({
      ...group,
      subjects: group.subjects.filter((s) => s.toLowerCase().includes(q)),
    })).filter((group) => group.subjects.length > 0);
  }, [query]);

  function toggle(subject: string) {
    setSelected((prev) => {
      if (subject in prev) {
        const { [subject]: _removed, ...rest } = prev;
        return rest;
      }
      return { ...prev, [subject]: "HL" };
    });
  }

  function setLevel(subject: string, level: IbLevel) {
    setSelected((prev) => ({ ...prev, [subject]: level }));
  }

  const count = Object.keys(selected).length;

  return (
    <div className="flex flex-col gap-3">
      <input type="hidden" name={name} value={serialized} />

      <label className="relative flex items-center">
        <Search
          className="pointer-events-none absolute left-3 size-4 text-ink-tertiary"
          aria-hidden
        />
        <input
          type="text"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search subjects…"
          aria-label="Search subjects"
          className="w-full rounded-md border border-border-strong bg-surface-raised py-2 pl-9 pr-3 text-sm text-ink outline-none focus-visible:ring-2 focus-visible:ring-yellow"
        />
      </label>

      <div className="flex max-h-[min(50vh,420px)] flex-col gap-4 overflow-y-auto pr-1">
        {filteredGroups.length === 0 ? (
          <p className="py-2 text-sm text-ink-tertiary">
            No subjects match &ldquo;{query}&rdquo;.
          </p>
        ) : (
          filteredGroups.map((group) => (
        <fieldset key={group.name} className="flex flex-col gap-2">
          <legend className="text-xs font-bold uppercase tracking-wide text-ink-secondary">
            {group.name}
          </legend>
          <div className="flex flex-col gap-1.5">
            {group.subjects.map((subject) => {
              const level = selected[subject];
              const isSelected = Boolean(level);
              return (
                <div
                  key={subject}
                  className={cn(
                    "flex flex-wrap items-center gap-2 rounded-md border px-3 py-2 transition-colors",
                    isSelected
                      ? "border-ink/25 bg-glass-heavy shadow-glass"
                      : "border-border-soft bg-surface-raised",
                  )}
                >
                  <label className="flex flex-1 cursor-pointer items-center gap-2 text-sm text-ink">
                    <input
                      type="checkbox"
                      checked={isSelected}
                      onChange={() => toggle(subject)}
                      className="accent-yellow"
                    />
                    {subject}
                  </label>
                  {isSelected ? (
                    <div
                      role="radiogroup"
                      aria-label={`${subject} level`}
                      className="inline-flex shrink-0 rounded-md border border-border-soft bg-surface-muted p-0.5"
                    >
                      {(["HL", "SL"] as const).map((lvl) => (
                        <button
                          key={lvl}
                          type="button"
                          role="radio"
                          aria-checked={level === lvl}
                          onClick={() => setLevel(subject, lvl)}
                          className={cn(
                            "rounded px-2 py-1 text-xs font-bold transition-colors",
                            level === lvl
                              ? "bg-surface-raised text-ink shadow-sm"
                              : "text-ink-secondary hover:text-ink",
                          )}
                        >
                          {lvl}
                        </button>
                      ))}
                    </div>
                  ) : null}
                </div>
              );
            })}
          </div>
        </fieldset>
          ))
        )}
      </div>

      <p className="text-xs text-ink-tertiary">
        {count} subject{count === 1 ? "" : "s"} selected. The real IB DP is
        six subjects, three or four at Higher Level.
      </p>
    </div>
  );
}
