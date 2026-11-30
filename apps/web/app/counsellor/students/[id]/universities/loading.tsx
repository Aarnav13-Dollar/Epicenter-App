import { Skeleton } from "@epicenter/ui";

export default function Loading() {
  return (
    <div role="status" aria-label="Loading" className="flex flex-col gap-6">
      <div className="mx-auto flex w-full max-w-4xl flex-col items-center gap-3 pt-6"><Skeleton className="h-5 w-40" /><Skeleton className="h-10 w-full max-w-xl" /><Skeleton className="h-[74px] w-full rounded-xl" /></div>
      <Skeleton className="h-96 rounded-lg" />
    </div>
  );
}
