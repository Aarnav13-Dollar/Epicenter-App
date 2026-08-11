"use client";

import { useState } from "react";
import dynamic from "next/dynamic";
import { ChevronDown } from "lucide-react";
import { Popover, PopoverTrigger, cn } from "@epicenter/ui";
import type { UniversityResult } from "@/lib/actions/universities";

// Only the cmdk-dependent search content is deferred (Stage 6.5 Prompt 6.5.7
// precedent) — the Popover/Trigger shell itself is the visible form field
// and has to be mounted immediately, so only this half is dynamic.
const UniversityComboboxContent = dynamic(
  () => import("./university-combobox-content").then((m) => m.UniversityComboboxContent),
  { ssr: false },
);

// Stage 11 Prompt 11.2: reusable searchable combobox over the real worldwide
// universities dataset (packages/db/migrations/0014-0015). Submits as plain
// text via a hidden input under `name`, so existing server actions that read
// FormData's "university" field need no changes — only the field a student
// or counsellor fills it in with changes, from free text to a real pick.
export function UniversityCombobox({
  name = "university",
  defaultValue,
  defaultCountry,
  onSelectUniversity,
  placeholder = "Search universities…",
  required,
  className,
}: {
  name?: string;
  defaultValue?: string;
  defaultCountry?: string;
  onSelectUniversity?: (university: UniversityResult) => void;
  placeholder?: string;
  required?: boolean;
  className?: string;
}) {
  const [open, setOpen] = useState(false);
  const [selected, setSelected] = useState<UniversityResult | null>(
    defaultValue ? { id: "", name: defaultValue, country: defaultCountry ?? "" } : null,
  );

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <input type="hidden" name={name} value={selected?.name ?? ""} required={required} />
      <PopoverTrigger
        type="button"
        className={cn(
          "flex w-full items-center justify-between gap-2 rounded-md border border-border-strong bg-surface-raised px-3 py-2 text-left text-ink outline-none focus-visible:ring-2 focus-visible:ring-yellow",
          !selected && "text-ink-tertiary",
          className,
        )}
      >
        <span className="truncate">{selected?.name || placeholder}</span>
        <ChevronDown className="size-4 shrink-0 text-ink-tertiary" aria-hidden />
      </PopoverTrigger>
      {open ? (
        <UniversityComboboxContent
          placeholder={placeholder}
          onSelect={(u) => {
            setSelected(u);
            onSelectUniversity?.(u);
            setOpen(false);
          }}
        />
      ) : null}
    </Popover>
  );
}
