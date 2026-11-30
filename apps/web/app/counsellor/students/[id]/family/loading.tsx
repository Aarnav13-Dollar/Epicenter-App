import { Skeleton } from "@epicenter/ui";

export default function Loading() {
  return (
    <div role="status" aria-label="Loading" className="flex flex-col gap-6">
      <Skeleton className="h-56 rounded-lg" />
      <Skeleton className="h-36 rounded-lg" />
    </div>
  );
}
