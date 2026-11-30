import { Skeleton } from "@epicenter/ui";

export default function Loading() {
  return (
    <div role="status" aria-label="Loading" className="flex flex-col gap-6">
      <div className="flex flex-col gap-2"><Skeleton className="h-9 w-64" /><Skeleton className="h-4 w-96 max-w-full" /></div>
      <Skeleton className="h-10 w-full" />
      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">{Array.from({ length: 6 }, (_, i) => <Skeleton key={i} className="h-80 rounded-lg" />)}</div>
    </div>
  );
}
