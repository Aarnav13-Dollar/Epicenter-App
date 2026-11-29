import { createClient } from "@/lib/supabase/server";
import { loadAlumni, type BuddyStatus } from "@/lib/alumni";
import { AlumniDirectory } from "@/components/alumni/alumni-directory";

export default async function StudentAlumniPage() {
  const supabase = await createClient();
  const [alumni, { data }] = await Promise.all([
    loadAlumni(supabase),
    supabase.from("buddy_requests").select("alumni_id, status").order("created_at"),
  ]);
  const requests = Object.fromEntries((data ?? []).map((r) => [r.alumni_id as string, r.status as BuddyStatus]));
  return <AlumniDirectory alumni={alumni} requests={requests} />;
}
