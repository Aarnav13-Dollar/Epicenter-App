"use client";

import { useEffect, useRef, useState } from "react";
import * as Sentry from "@sentry/nextjs";
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
  PopoverContent,
  cn,
} from "@epicenter/ui";
import {
  listUniversityCountries,
  searchUniversities,
  type UniversityResult,
} from "@/lib/actions/universities";

// The cmdk-dependent half of UniversityCombobox — only mounted once the
// popover is actually opened (dynamically imported by the wrapper), same
// deferred-load reasoning as SearchCommandContent (Stage 6.5 Prompt 6.5.7).
export function UniversityComboboxContent({
  placeholder,
  onSelect,
}: {
  placeholder: string;
  onSelect: (university: UniversityResult) => void;
}) {
  const [query, setQuery] = useState("");
  const [country, setCountry] = useState("");
  const [countries, setCountries] = useState<string[]>([]);
  const [results, setResults] = useState<UniversityResult[]>([]);
  const [loading, setLoading] = useState(false);
  const requestId = useRef(0);

  useEffect(() => {
    listUniversityCountries()
      .then(setCountries)
      .catch((err) => Sentry.captureException(err, { tags: { feature: "university-combobox" } }));
  }, []);

  useEffect(() => {
    if (query.trim().length < 2) {
      setResults([]);
      setLoading(false);
      return;
    }
    setLoading(true);
    const id = ++requestId.current;
    const timeout = setTimeout(() => {
      searchUniversities(query, country || undefined)
        .then((r) => {
          if (id === requestId.current) {
            setResults(r);
            setLoading(false);
          }
        })
        .catch((err) => {
          Sentry.captureException(err, { tags: { feature: "university-combobox" } });
          if (id === requestId.current) {
            setResults([]);
            setLoading(false);
          }
        });
    }, 200);
    return () => clearTimeout(timeout);
  }, [query, country]);

  return (
    // In place, not portalled (see PopoverContent). preventDefault stops a click
    // here from also activating the <label> that wraps the trigger.
    <PopoverContent portal={false} onClick={(e) => e.preventDefault()}>
      <Command shouldFilter={false}>
        <CommandInput value={query} onValueChange={setQuery} placeholder={placeholder} />
        {countries.length ? (
          <div className="flex items-center gap-1.5 overflow-x-auto border-b border-border-soft px-3 py-2">
            <button
              type="button"
              onClick={() => setCountry("")}
              className={cn(
                "shrink-0 rounded-pill border px-2 py-0.5 text-xs font-semibold transition-colors",
                country === ""
                  ? "border-ink/25 bg-glass-heavy text-ink shadow-glass"
                  : "border-border-soft text-ink-secondary hover:bg-surface-muted",
              )}
            >
              All countries
            </button>
            {countries.map((c) => (
              <button
                key={c}
                type="button"
                onClick={() => setCountry(c === country ? "" : c)}
                className={cn(
                  "shrink-0 rounded-pill border px-2 py-0.5 text-xs font-semibold transition-colors",
                  country === c
                    ? "border-ink/25 bg-glass-heavy text-ink shadow-glass"
                    : "border-border-soft text-ink-secondary hover:bg-surface-muted",
                )}
              >
                {c}
              </button>
            ))}
          </div>
        ) : null}
        <CommandList>
          {query.trim().length < 2 ? (
            <CommandEmpty>Type at least 2 characters to search.</CommandEmpty>
          ) : loading ? (
            <CommandEmpty>Searching…</CommandEmpty>
          ) : results.length === 0 ? (
            <CommandEmpty>No universities match &ldquo;{query}&rdquo;.</CommandEmpty>
          ) : (
            <CommandGroup>
              {results.map((u) => (
                <CommandItem key={u.id} value={u.id} onSelect={() => onSelect(u)}>
                  <div className="flex min-w-0 flex-1 flex-col">
                    <span className="truncate">{u.name}</span>
                    <span className="truncate text-xs text-ink-secondary">{u.country}</span>
                  </div>
                </CommandItem>
              ))}
            </CommandGroup>
          )}
        </CommandList>
      </Command>
    </PopoverContent>
  );
}
