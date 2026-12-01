import Link from "next/link";
import { notFound } from "next/navigation";
import { ChevronLeft } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { loadReportsFor, recentYears } from "@/lib/student-reports";
import { LmsChip } from "@/components/counsellor/lms-chip";
import { ReportsByYear, UploadReport } from "@/components/counsellor/student-reports";
import { todayIST } from "@/lib/opportunity-view";

export default async function StudentReportsPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/.test(id)) notFound();
  const db = await createClient();
  const [{ data: p }, rows, chip] = await Promise.all([db.from("student_profiles").select("grade, users:user_id(full_name)").eq("user_id", id).maybeSingle(), loadReportsFor(db, id), LmsChip()]);
  if (!p) notFound();
  return (
    <div className="flex flex-col gap-6">
      <div><Link href="/counsellor/reports" className="inline-flex items-center gap-1 text-sm text-ink-secondary hover:text-ink"><ChevronLeft className="size-4" aria-hidden />Reports</Link><div className="mt-2 flex flex-wrap items-end justify-between gap-3"><div><h1 className="text-3xl font-bold tracking-tight text-ink">{(p.users as unknown as { full_name: string | null } | null)?.full_name ?? "Student"}</h1><p className="mt-1 text-sm text-ink-secondary">{p.grade ? `Grade ${p.grade}` : "Grade not set"}</p></div><div className="flex flex-wrap items-center gap-3">{chip}<UploadReport studentId={id} years={recentYears(todayIST())} /></div></div></div>
      <ReportsByYear studentId={id} rows={rows} />
    </div>
  );
}
