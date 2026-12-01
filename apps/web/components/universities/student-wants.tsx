import { Check } from "lucide-react";
import type { Want } from "@/lib/student-wants";

export function StudentWants({ wants, name }: { wants: Want[]; name: string }) {
  return (
    <section aria-label={`What ${name} wants`} className="flex flex-col gap-3"><h2 className="text-lg font-bold text-ink">What {name} wants</h2>
      {wants.length ? <ul className="flex flex-wrap gap-2">{wants.map((w) => <li key={w.text} title={`From: ${w.from}`} className="inline-flex min-h-9 items-center gap-1.5 rounded-pill bg-yellow px-3.5 py-1.5 text-sm font-semibold text-ink"><Check className="size-4 shrink-0" strokeWidth={3} aria-hidden />{w.text}<span className="sr-only">, from {w.from}</span></li>)}</ul>
        : <p className="text-sm text-ink-secondary">{name} hasn&rsquo;t said yet. Ask them to take University and life in Assessments.</p>}</section>
  );
}
