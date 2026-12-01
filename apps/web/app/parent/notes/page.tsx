import { ParentGate } from "@/components/family/parent-gate";
import { FamilyNotes } from "@/components/family/family-dashboard";

export default async function Page({ searchParams }: { searchParams: Promise<{ child?: string }> }) {
  const { child } = await searchParams;
  return <ParentGate wanted={child} path="/parent/notes" title="Counsellor notes" sub={() => "Notes the counsellor has shared with family."}>{(v) => <FamilyNotes view={v} />}</ParentGate>;
}
