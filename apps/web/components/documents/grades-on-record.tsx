import { AiBadge, Card } from "@epicenter/ui";
import type { GradeRow, LoadedDocument, YearOption } from "@/lib/documents-load";

const SOURCE = { lms: "School system", transcript: "From a document", manual: "Entered by hand" } as const;

/** Grades on record, newest year first. Transcript grades link back to their document. */
export function GradesOnRecord({ grades, years, docs }: { grades: GradeRow[]; years: YearOption[]; docs: Pick<LoadedDocument, "id" | "title">[] }) {
  if (!grades.length) return null;
  const label = (id: string | null) => years.find((y) => y.id === id)?.label ?? "Year not set";
  const order = (id: string | null) => { const i = years.findIndex((y) => y.id === id); return i < 0 ? 999 : i; };
  const byYear = [...new Set(grades.map((g) => g.academic_year_id))].sort((a, b) => order(a) - order(b));
  return (
    <Card className="p-5" data-testid="grades-on-record">
      <h2 className="text-base font-bold text-ink">Grades on record</h2>
      <p className="mt-0.5 text-sm text-ink-secondary">Grades from the school system always win over ones read from a document.</p>
      {byYear.map((y) => (
        <section key={y ?? "none"} className="mt-4" aria-label={label(y)}>
          <h3 className="text-xs font-semibold uppercase tracking-wide text-ink-tertiary">{label(y)}</h3>
          <ul className="mt-2 flex flex-col divide-y divide-border-soft">
            {grades.filter((g) => g.academic_year_id === y).map((g) => {
              const doc = g.source_document_id ? docs.find((d) => d.id === g.source_document_id) : undefined;
              return (
                <li key={g.id} className="flex flex-wrap items-center gap-x-3 gap-y-1 py-2 text-sm">
                  <span className="min-w-0 flex-1 text-ink">{g.subject}{g.level ? ` ${g.level}` : ""}<span className="text-ink-secondary"> · {g.term}</span></span>
                  <span className="font-bold tabular-nums text-ink">{g.grade}</span>
                  <span className="w-full text-xs text-ink-secondary sm:w-auto">
                    {doc ? <a href={`#doc-${doc.id}`} className="underline underline-offset-4 hover:text-ink">{doc.title}</a> : SOURCE[g.source]}
                  </span>
                  {g.ai_used ? <AiBadge label="AI-assisted" /> : null}
                </li>
              );
            })}
          </ul>
        </section>
      ))}
    </Card>
  );
}
