import * as Sentry from "@sentry/nextjs";
import { createClient } from "@/lib/supabase/server";
import { planPdfData, type PlanPdfData } from "@/lib/plan-pdf-data";
import { renderPlanPdf } from "@/lib/plan-pdf";

export const runtime = "nodejs";
const fail = (error: string, status: number) => new Response(error, { status, headers: { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "no-store" } });

// No version: a live, watermarked preview. With one: the copy a counsellor
// approved. RLS decides who may read either, and a parent may read neither.
export async function GET(req: Request, { params }: { params: Promise<{ studentId: string }> }) {
  const { studentId } = await params; const version = new URL(req.url).searchParams.get("version");
  if (!/^[0-9a-f-]{36}$/.test(studentId) || (version && !/^[0-9a-f-]{36}$/.test(version))) return fail("Not found", 404);
  const db = await createClient();
  const { data: { user } } = await db.auth.getUser();
  if (!user) return fail("Please sign in again.", 401);
  try {
    let data: PlanPdfData | null; let meta: Parameters<typeof renderPlanPdf>[1];
    if (version) {
      const { data: v } = await db.from("profile_plan_versions").select("snapshot, approved_at, users:approved_by(full_name)").eq("id", version).eq("student_id", studentId).maybeSingle();
      if (!v) return fail("Not found", 404);
      data = v.snapshot as PlanPdfData; meta = { preview: false, approvedAt: v.approved_at as string, approver: (v.users as unknown as { full_name: string | null } | null)?.full_name ?? null };
    } else {
      const { data: mine } = await db.from("student_profiles").select("user_id").eq("user_id", studentId).maybeSingle();
      if (!mine) return fail("Not found", 404);
      data = await planPdfData(db, studentId); meta = { preview: true };
    }
    if (!data) return fail("The plan opens after one assessment.", 409);
    const pdf = await renderPlanPdf(data, meta); const file = `${data.name.replace(/[^A-Za-z0-9]+/g, "-")}-Profile-Plan-${data.term.replace(" ", "-")}${meta.preview ? "-preview" : ""}.pdf`;
    return new Response(new Uint8Array(pdf), { headers: { "Content-Type": "application/pdf", "Content-Disposition": `attachment; filename="${file}"`, "Cache-Control": "private, no-store" } });
  } catch (err) {
    Sentry.captureException(err, { tags: { feature: "profile_plan_pdf" } });
    return fail("We couldn't make the PDF just now. Please try again.", 500);
  }
}
