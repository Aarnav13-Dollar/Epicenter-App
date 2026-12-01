import { ParentGate } from "@/components/family/parent-gate";
import { FamilyProfile } from "@/components/family/family-dashboard";

export default async function Page({ searchParams }: { searchParams: Promise<{ child?: string }> }) {
  const { child } = await searchParams;
  return <ParentGate wanted={child} path="/parent/profile" title="Profile" sub={(n) => `${n}'s school profile.`}>{(v) => <FamilyProfile view={v} />}</ParentGate>;
}
