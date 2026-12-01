"use client";

import { useEffect } from "react";
import { AlertCircle } from "lucide-react";
import { Button, Card } from "@epicenter/ui";
import { reportError } from "@/lib/report-error";

/** Calm, retryable, and inside the shell. Never shows the error itself. */
export function SectionError({ error }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => reportError(error), [error]);
  return (
    <div className="grid min-h-[50vh] place-items-center">
      <Card className="max-w-md text-center">
        <div className="mx-auto grid size-12 place-items-center rounded-lg bg-surface-muted text-ink"><AlertCircle className="size-6" aria-hidden /></div>
        <h2 className="mt-4 text-xl font-bold tracking-tight text-ink">This section did not load.</h2>
        <p className="mt-2 text-sm text-ink-secondary">This was not your fault, and nothing was lost.</p>
        <Button size="sm" className="mt-5" onClick={() => window.location.reload()}>Try again</Button>
      </Card>
    </div>
  );
}
