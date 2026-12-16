import { Skeleton } from "@epicenter/ui";

export default function Loading() {
  return (
    <div className="flex flex-col gap-6" role="status" aria-label="Loading">
      <div className="flex flex-col gap-2"><Skeleton className="h-3 w-20" /><Skeleton className="h-8 w-56" /><Skeleton className="mt-1 h-3 w-72" /></div>
      <div className="rounded-lg border border-border-soft bg-surface-raised p-6 shadow-glass">
        <div className="flex flex-col divide-y divide-border-soft">
          {Array.from({ length: 4 }, (_, i) => (
            <div key={i} className="flex items-center gap-4 px-2 py-3"><Skeleton className="h-3.5 w-48" /><Skeleton className="ml-auto h-3.5 w-24" /></div>
          ))}
        </div>
      </div>
    </div>
  );
}
