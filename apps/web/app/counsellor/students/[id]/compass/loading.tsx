import { Skeleton } from "@epicenter/ui";

export default function Loading() {
  return (
    <div role="status" aria-label="Loading" className="flex flex-col gap-6">
      <Skeleton className="h-20 rounded-lg" />
      <div className="grid gap-4 md:grid-cols-2"><Skeleton className="h-72 rounded-lg" /><Skeleton className="h-72 rounded-lg" /></div>
      <Skeleton className="h-40 rounded-lg" />
    </div>
  );
}
