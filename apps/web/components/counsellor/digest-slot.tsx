import { Suspense } from "react";
import { Skeleton } from "@epicenter/ui";
import type { DigestItem } from "@epicenter/ai";
import { getDigest } from "@/lib/digest";
import { SafeSlot } from "@/components/shared/safe-slot";
import { DigestCard } from "./digest-card";

async function Phrased({ userId, facts }: { userId: string; facts: DigestItem[] }) {
  return <DigestCard lines={await getDigest(userId, facts)} />;
}
/** The placeholder has one line per fact, so nothing moves when the wording arrives. */
export function DigestSlot({ userId, facts }: { userId: string; facts: DigestItem[] }) {
  return (
    <SafeSlot><Suspense fallback={
      <div role="status" aria-label="Loading digest" className="rounded-lg border border-[#F2D9DE] bg-gradient-to-br from-[#FDEEF2] via-[#FBF3F6] to-glass p-6 shadow-glass">
        <Skeleton className="h-[26px] w-56" />
        <ul className="mt-3 flex flex-col gap-1.5">{Array.from({ length: Math.max(1, facts.length) }, (_, i) => <li key={i} className="flex h-5 items-center"><Skeleton className="h-3 w-2/3" /></li>)}</ul>
      </div>
    }>
      <Phrased userId={userId} facts={facts} />
    </Suspense></SafeSlot>
  );
}
