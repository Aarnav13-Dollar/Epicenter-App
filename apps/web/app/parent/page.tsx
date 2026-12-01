import { ParentGate } from "@/components/family/parent-gate";
import { FamilyDashboard } from "@/components/family/family-dashboard";

export default async function Page({ searchParams }: { searchParams: Promise<{ child?: string }> }) {
  const { child } = await searchParams;
  return <ParentGate wanted={child} path="/parent">{(v) => <FamilyDashboard view={v} />}</ParentGate>;
}
