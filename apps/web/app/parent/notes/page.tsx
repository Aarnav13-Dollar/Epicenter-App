import { ParentGate } from "@/components/family/parent-gate";
import { FamilyNotes } from "@/components/family/family-dashboard";
import { FamilyReports } from "@/components/family/family-reports";
import { createClient } from "@/lib/supabase/server";
import type { Child } from "@/lib/family";

export default async function Page({ searchParams }: { searchParams: Promise<{ child?: string }> }) {
  const { child } = await searchParams;
  // The same choice ParentGate makes: their own child, never anyone else's.
  const { data } = await (await createClient()).rpc("my_children");
  const kids = (data ?? []) as Child[];
  const id = (kids.find((c) => c.student_id === child) ?? kids[0])?.student_id;
  return <ParentGate wanted={child} path="/parent/notes" title="Counsellor notes" sub={() => "Notes and monthly reports the counsellor has shared with family."}>{(v) => <><FamilyNotes view={v} />{id ? <FamilyReports studentId={id} /> : null}</>}</ParentGate>;
}
