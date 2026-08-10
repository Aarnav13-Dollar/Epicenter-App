import * as React from "react";
import { Sparkles } from "lucide-react";
import { cn } from "./lib/cn";

// AI marker (Doctrine §7.10 / §35.7). Factual, not magical: sparkle icon,
// bold ink label. Permanent once applied (not a "pending" state). Explicitly
// NOT the superseded violet treatment; no gradient, neon, or promotional
// colour (CLAUDE.md §4).
//
// Deviation from Doctrine — glass treatment approved in place of the solid
// black fill this badge used before (CLAUDE.md's "AI badge is permanent
// solid black" rule is explicitly overridden for this one visual change,
// per direct instruction — the badge's permanence/placement/grounding rules
// are otherwise unchanged).
export interface AiBadgeProps extends React.ComponentProps<"span"> {
  /** "AI-assisted" (default) or "AI-generated". */
  label?: string;
}

export function AiBadge({
  label = "AI-assisted",
  className,
  ...props
}: AiBadgeProps) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 rounded-pill border border-ink/25 bg-glass-heavy px-2 py-1 text-[10px] font-bold uppercase tracking-wide text-ink shadow-glass backdrop-blur-glass",
        className,
      )}
      {...props}
    >
      <Sparkles className="size-3 shrink-0" aria-hidden />
      {label}
    </span>
  );
}
