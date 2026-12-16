import Link from "next/link";
import { ChevronLeft } from "lucide-react";
import { aiEnabled } from "@epicenter/ai";
import { createClient } from "@/lib/supabase/server";
import { loadReviewQueue } from "@/lib/parent-report";
import { FamilyReportQueue } from "@/components/counsellor/family-report-queue";

// Stage 16 Agent F: the counsellor's review queue for monthly family reports.
// Drafts are built from rules on the 1st; nothing reaches a parent until the
// counsellor edits and approves it here (approve_monthly_report).
export default async function FamilyReportsPage() {
  const db = await createClient();
  const { drafts, sent } = await loadReviewQueue(db);
  return (
    <div className="flex flex-col gap-6">
      <Link href="/counsellor/reports" className="flex w-fit items-center gap-1 rounded text-sm text-ink-secondary hover:text-ink focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-yellow"><ChevronLeft className="size-4" aria-hidden />Reports</Link>
      <div><h1 className="text-3xl font-bold tracking-tight text-ink">Monthly family reports</h1>
        <p className="mt-1 max-w-2xl text-sm text-ink-secondary">Each draft is written from the roadmap and from notes you marked for family. Edit it, then approve it to send it to the student and to parents who agree to the current consent.</p></div>
      <FamilyReportQueue drafts={drafts} sent={sent} aiOn={aiEnabled("parent_report")} />
    </div>
  );
}
