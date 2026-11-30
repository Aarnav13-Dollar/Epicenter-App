"use client";

import dynamic from "next/dynamic";
import type { ComponentProps } from "react";
import { Skeleton } from "@epicenter/ui";
import type { CalendarView as View } from "./calendar-view";

// Browser only: it lays out days in the viewer's own time zone, which the
// server cannot know, so rendering it there could only ever mismatch.
const Lazy = dynamic(() => import("./calendar-view").then((m) => m.CalendarView), {
  ssr: false,
  loading: () => <div role="status" aria-label="Loading calendar" className="flex flex-col gap-4"><Skeleton className="h-10 w-full" /><Skeleton className="h-[640px] w-full rounded-lg" /></div>,
});
export function CalendarView(props: ComponentProps<typeof View>) { return <Lazy {...props} />; }
