import { ParentGate } from "@/components/family/parent-gate";
import { FamilyCompass } from "@/components/family/family-dashboard";

export default async function Page({ searchParams }: { searchParams: Promise<{ child?: string }> }) {
  const { child } = await searchParams;
  return <ParentGate wanted={child} path="/parent/compass" title="Compass" sub={(n) => `Who ${n} is, in terms of university and life.`}>{(v) => <FamilyCompass view={v} />}</ParentGate>;
}
