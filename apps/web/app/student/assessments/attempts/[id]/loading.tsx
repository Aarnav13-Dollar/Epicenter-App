import { Skeleton } from "@epicenter/ui";
export default function Loading() {
  return <div role="status" aria-label="Loading" className="mx-auto flex w-full max-w-3xl flex-col gap-5"><div><Skeleton className="h-5 w-28" /><Skeleton className="mt-2 h-9 w-80 max-w-full" /><Skeleton className="mt-1 h-5 w-64" /></div><Skeleton className="h-[640px] rounded-lg" /></div>;
}
