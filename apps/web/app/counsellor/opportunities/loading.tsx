import { Skeleton } from "@epicenter/ui";

export default function Loading() {
  return <div className="flex flex-col gap-6"><Skeleton className="h-10 w-64" /><div className="grid gap-4 md:grid-cols-2">{[0, 1, 2, 3].map((i) => <Skeleton key={i} className="h-48 rounded-lg" />)}</div></div>;
}
