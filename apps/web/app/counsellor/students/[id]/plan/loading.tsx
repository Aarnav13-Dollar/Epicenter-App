import { Skeleton } from "@epicenter/ui";

export default function Loading() {
  return (
    <div role="status" aria-label="Loading" className="flex flex-col gap-6">
      <Skeleton className="h-10 w-full" />
      <Skeleton className="h-[420px] rounded-lg" />
      <div className="grid gap-5 lg:grid-cols-3">{[0, 1, 2].map((i) => <Skeleton key={i} className="h-96 rounded-lg" />)}</div>
    </div>
  );
}
