import { Skeleton } from "@epicenter/ui";
export default function Loading() {
  return <div role="status" aria-label="Loading" className="flex flex-col gap-6"><div><Skeleton className="h-9 w-64" /><Skeleton className="mt-2 h-5 w-96 max-w-full" /></div><Skeleton className="h-11 w-72" /><Skeleton className="h-44 rounded-lg" /><div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">{[0, 1, 2, 3, 4, 5].map((i) => <Skeleton key={i} className="h-96 rounded-lg" />)}</div></div>;
}
