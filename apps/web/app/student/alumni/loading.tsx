import { Skeleton } from "@epicenter/ui";

export default function Loading() {
  return (
    <div className="flex flex-col gap-7" role="status" aria-label="Loading">
      <Skeleton className="mx-auto mt-6 h-14 w-80 rounded-xl" />
      <Skeleton className="mx-auto h-16 w-full max-w-3xl rounded-xl" />
      <div className="grid gap-5 md:grid-cols-2 xl:grid-cols-3">{Array.from({ length: 6 }, (_, i) => <Skeleton key={i} className="h-44 rounded-lg" />)}</div>
    </div>
  );
}
