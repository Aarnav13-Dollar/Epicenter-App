import { ParentGate } from "@/components/family/parent-gate";
import { FamilyProfile } from "@/components/family/family-dashboard";
import { FamilyDocuments } from "@/components/documents/family-documents";

export default async function Page({ searchParams }: { searchParams: Promise<{ child?: string }> }) {
  const { child } = await searchParams;
  return <ParentGate wanted={child} path="/parent/profile" title="Profile" sub={(n) => `${n}'s school profile.`}>{(v) => <><FamilyProfile view={v} /><FamilyDocuments wanted={child} /></>}</ParentGate>;
}
