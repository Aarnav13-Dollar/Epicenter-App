import { Skeleton } from "@epicenter/ui";

// Mirrors the Documents page: header, then two columns of category cards.
export default function Loading() {
  return (
    <div className="flex flex-col gap-6" role="status" aria-label="Loading">
      <div className="flex flex-col gap-2">
        <Skeleton className="h-3 w-20" />
        <Skeleton className="h-8 w-40" />
      </div>
      <div className="grid gap-4 lg:grid-cols-2">
        {Array.from({ length: 6 }, (_, i) => (
          <div key={i} className="rounded-lg border border-border-soft bg-surface-raised p-5 shadow-glass">
            <div className="flex items-center justify-between"><Skeleton className="h-4 w-44" /><Skeleton className="h-6 w-12" /></div>
            <Skeleton className="mt-4 h-10 w-full" />
            <Skeleton className="mt-4 h-8 w-36" />
          </div>
        ))}
      </div>
    </div>
  );
}
