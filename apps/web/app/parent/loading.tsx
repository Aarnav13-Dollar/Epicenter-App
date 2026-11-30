import { Skeleton } from "@epicenter/ui";

export default function Loading() {
  return (
    <div role="status" aria-label="Loading" className="flex flex-col gap-6">
      <div className="flex flex-col gap-2"><Skeleton className="h-5 w-72" /><Skeleton className="h-9 w-96 max-w-full" /></div>
      <div className="grid gap-5 lg:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]"><Skeleton className="h-[480px] rounded-lg" /><Skeleton className="h-[480px] rounded-lg" /></div>
    </div>
  );
}
