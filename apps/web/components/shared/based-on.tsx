import type { BasisPart } from "@epicenter/ai";

/** What was read, and the fact in it that mattered. */
export function BasedOn({ parts }: { parts?: BasisPart[] }) {
  if (!parts?.length) return null;
  return <p className="text-sm leading-relaxed text-ink-secondary" data-testid="based-on"><span className="font-semibold text-ink">Based on: </span>{parts.map((p, i) => <span key={p.source}>{i ? ", " : ""}<span className="text-ink">{p.label}</span>{p.because ? ` (${p.because})` : ""}</span>)}.</p>;
}
