import { createClient } from "@/lib/supabase/server";
import { loadAlumni, type BuddyStatus } from "@/lib/alumni";
import { AlumniManager } from "@/components/alumni/alumni-manager";

export default async function CounsellorAlumniPage() {
  const supabase = await createClient();
  const [alumni, { data }] = await Promise.all([
    loadAlumni(supabase),
    supabase.from("buddy_requests").select("id, reason, status, student:student_id(full_name), alumni:alumni_id(full_name)").order("created_at", { ascending: false }),
  ]);
  const rows = (data ?? []) as unknown as { id: string; reason: string; status: BuddyStatus; student: { full_name: string | null } | null; alumni: { full_name: string } | null }[];
  return <AlumniManager alumni={alumni} requests={rows.map((r) => ({ id: r.id, reason: r.reason, status: r.status, studentName: r.student?.full_name ?? "A student", alumniName: r.alumni?.full_name ?? "an alumnus" }))} />;
}
