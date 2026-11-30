import { Skeleton } from "@epicenter/ui";

export default function Loading() {
  return (
    <div role="status" aria-label="Loading" className="flex flex-col gap-6">
      <div className="flex flex-col gap-2"><Skeleton className="h-5 w-72" /><Skeleton className="h-9 w-56" /><Skeleton className="h-5 w-96 max-w-full" /></div>
      <Skeleton className="h-[560px] rounded-lg" />
      <div className="grid gap-5 lg:grid-cols-3">{[0, 1, 2].map((i) => <Skeleton key={i} className="h-96 rounded-lg" />)}</div>
    </div>
  );
}
