import { Skeleton } from "@epicenter/ui";

export default function Loading() {
  return (
    <div role="status" aria-label="Loading" className="flex flex-col gap-6">
      <Skeleton className="mx-auto h-72 w-full max-w-xl rounded-lg" />
    </div>
  );
}
