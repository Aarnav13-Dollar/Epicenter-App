"use client";

import { useEffect, useRef } from "react";

/**
 * Ref for a controlled field that is on the page from the start. Someone can
 * type before the page is interactive; the text is in the box but React never
 * heard about it, so Save stays disabled. Read the box once on mount.
 */
export function useEarlyText<E extends HTMLInputElement | HTMLTextAreaElement>(set: (text: string) => void) {
  const ref = useRef<E>(null);
  const latest = useRef(set);
  useEffect(() => { const v = ref.current?.value; if (v) latest.current(v); }, []);
  return ref;
}
