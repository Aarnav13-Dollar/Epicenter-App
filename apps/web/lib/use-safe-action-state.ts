"use client";

import { useActionState, useEffect, useState } from "react";

const MESSAGE = "We couldn't reach the server, so nothing was saved. Please try again.";

// React clears a form after its action finishes, even when the action failed.
// Remember which form was submitted, and refuse that one reset on failure.
let submitted: HTMLFormElement | null = null;
const keep = new WeakSet<HTMLFormElement>();
if (typeof document !== "undefined") {
  document.addEventListener("submit", (e) => { submitted = e.target as HTMLFormElement; }, true);
  document.addEventListener("reset", (e) => { const f = e.target as HTMLFormElement; if (keep.delete(f)) e.preventDefault(); }, true);
}

/** useActionState, except that a lost connection becomes an inline error instead of replacing the screen, and a failed submit keeps what was typed. */
export function useSafeActionState<S extends object>(action: (prev: S, data: FormData) => Promise<S>, initial: Awaited<S>) {
  // Until the page is interactive the form posts straight to the server action,
  // so an early click on Log in still works.
  const [ready, setReady] = useState(false);
  useEffect(() => setReady(true), []);
  const safe = async (prev: Awaited<S>, data: FormData): Promise<S> => {
    const form = submitted;
    if (form) keep.delete(form);
    try {
      const next = await action(prev as S, data);
      const error = (next as { error?: string }).error;
      if (form && error) keep.add(form);
      return error && /fetch failed/i.test(error) ? { ...next, error: MESSAGE } : next;
    } catch (e) {
      // Redirects and not-found travel as errors and belong to Next.
      if (String((e as { digest?: unknown })?.digest ?? "").startsWith("NEXT_")) throw e;
      if (form) keep.add(form);
      return { ...(prev as S), error: MESSAGE };
    }
  };
  return useActionState<S, FormData>(ready ? safe : (action as typeof safe), initial);
}
