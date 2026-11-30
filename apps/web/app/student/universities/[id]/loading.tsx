import { Skeleton } from "@epicenter/ui";

export default function Loading() {
  return (
    <div role="status" aria-label="Loading" className="flex flex-col gap-6">
      <Skeleton className="h-4 w-40" />
      <Skeleton className="h-56 rounded-lg" />
      <Skeleton className="h-10 w-full" />
      <Skeleton className="h-72 rounded-lg" />
    </div>
  );
}
