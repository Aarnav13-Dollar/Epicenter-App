import { FileText } from "lucide-react";
import { Card, CardDescription, CardTitle } from "@epicenter/ui";
import { createClient } from "@/lib/supabase/server";
import { loadReportsFor, REPORT_KINDS } from "@/lib/student-reports";

/** RLS returns only what the counselling team chose to share. Nothing shared, nothing shown. */
export async function SharedReports({ studentId }: { studentId: string }) {
  const rows = await loadReportsFor(await createClient(), studentId);
  if (!rows.length) return null;
  return <Card><CardTitle>School reports</CardTitle><CardDescription>Shared with you by your counsellor.</CardDescription><ul className="mt-3 flex flex-col gap-2">{rows.map((r) => <li key={r.id} className="text-sm text-ink">{r.url ? <a href={r.url} target="_blank" rel="noreferrer" className="inline-flex items-center gap-2 font-semibold underline underline-offset-4"><FileText className="size-4" aria-hidden />{r.title}</a> : r.title}<span className="text-ink-secondary"> · {REPORT_KINDS[r.kind]}, {r.academic_year}, version {r.version}</span></li>)}</ul></Card>;
}
