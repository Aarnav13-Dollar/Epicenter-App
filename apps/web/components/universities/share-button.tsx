"use client";

import { useState } from "react";
import { Check, Share } from "lucide-react";
import { Button } from "@epicenter/ui";

export function ShareButton({ label = "Share", path }: { label?: string; path: string }) {
  const [state, setState] = useState<"idle" | "copied" | "failed">("idle");
  const copy = async () => {
    try { await navigator.clipboard.writeText(`${window.location.origin}${path}`); setState("copied"); } catch { setState("failed"); }
    setTimeout(() => setState("idle"), 2500);
  };
  return (
    <Button type="button" variant="tertiary" onClick={copy}>
      {state === "copied" ? <Check aria-hidden /> : <Share aria-hidden />}
      <span aria-live="polite">{state === "copied" ? "Link copied" : state === "failed" ? "Couldn't copy" : label}</span>
    </Button>
  );
}
