"use client";

import { useEffect, useReducer } from "react";

// Works around a lost wake-up in the React canary that Next 15.5 bundles
// (19.2.0-canary-0bdb9206-20250818, the same in 15.5.20 and 15.5.29).
//
// In production, when a server action or router.refresh() streams through a
// Suspense boundary that is already on screen, the transition suspends and is
// never retried after its data arrives: a button says "Saving…" for ever, or a
// list never updates, until something else happens to set state. React clears
// its "suspended" mark on any update, so one empty update after a server
// response has finished is enough. It renders nothing and costs nothing idle.
//
// Evidence and the reproduction are in docs/DECISIONS_LOG.md (Stage 14).
// Remove when Next ships a React with the fix and tests/perf/stuck.mjs passes.
const AFTER_MS = [0, 80, 300, 1000];

export function TransitionWake() {
  const [, wake] = useReducer((n: number) => n + 1, 0);
  useEffect(() => {
    const timers = new Set<ReturnType<typeof setTimeout>>();
    const observer = new PerformanceObserver((list) => {
      const served = list.getEntries().some((e) => (e as PerformanceResourceTiming).initiatorType === "fetch" && e.name.startsWith(location.origin) && !e.name.includes("/_next/static/") && !e.name.includes("/monitoring"));
      if (!served) return;
      for (const ms of AFTER_MS) { const t = setTimeout(() => { timers.delete(t); wake(); }, ms); timers.add(t); }
    });
    observer.observe({ type: "resource" });
    return () => { observer.disconnect(); timers.forEach(clearTimeout); };
  }, []);
  return null;
}
