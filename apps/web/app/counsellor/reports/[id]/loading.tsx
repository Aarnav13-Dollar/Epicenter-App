import { Skeleton } from "@epicenter/ui";
export default function Loading() {
  return <div role="status" aria-label="Loading" className="flex flex-col gap-6"><div><Skeleton className="h-9 w-64" /><Skeleton className="mt-2 h-5 w-80 max-w-full" /></div><Skeleton className="h-[420px] rounded-lg" /></div>;
}
