import { cn } from "@epicenter/ui";

// Fit, never "chance": guidance on match, not an admission probability.
export function FitRing({ pct, className }: { pct: number; className?: string }) {
  const r = 24;
  const c = 2 * Math.PI * r;
  return (
    <div className={cn("relative size-16 shrink-0", className)} role="img" aria-label={`Fit ${pct} percent`}>
      <svg viewBox="0 0 60 60" className="size-full -rotate-90" aria-hidden>
        <circle cx="30" cy="30" r={r} fill="none" strokeWidth="6" className="stroke-surface-muted" />
        <circle cx="30" cy="30" r={r} fill="none" strokeWidth="6" strokeLinecap="round"
          strokeDasharray={`${(pct / 100) * c} ${c}`} className="stroke-yellow" />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center leading-none" aria-hidden>
        <span className="text-sm font-bold text-ink">{pct}%</span>
        <span className="mt-0.5 text-[10px] text-ink-secondary">Fit</span>
      </div>
    </div>
  );
}

export function Monogram({ text }: { text: string }) {
  return (
    <span aria-hidden className="flex size-12 shrink-0 items-center justify-center rounded-md border border-border-strong bg-surface-muted text-sm font-bold text-ink">
      {text}
    </span>
  );
}
