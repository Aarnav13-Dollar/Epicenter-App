import { Skeleton } from "@epicenter/ui";

export default function Loading() {
  return (
    <div role="status" aria-label="Loading" className="flex flex-col gap-6">
      <div className="flex flex-col gap-2"><Skeleton className="h-9 w-64" /><Skeleton className="h-4 w-96 max-w-full" /></div>
      <Skeleton className="h-36 rounded-lg" />
      <Skeleton className="h-[560px] rounded-xl" />
    </div>
  );
}
