"use client";

import { useEffect, useState } from "react";
import { useSafeActionState } from "@/lib/use-safe-action-state";
import {
  Button,
  cn,
  Dialog,
  DialogClose,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@epicenter/ui";
import { updateTestScores } from "@/lib/actions/test-scores";
import type { ProfileState } from "@/lib/actions/student-profile";

const initial: ProfileState = {};
const fieldClass =
  "w-full rounded-md border border-border-strong bg-surface-raised px-3 py-2 text-sm text-ink outline-none focus-visible:ring-2 focus-visible:ring-yellow";

// GPA is stored as "value/scale" (e.g. "3.8/4.0") in the same test_scores
// jsonb key the pill display already reads — no scale support was implied
// anywhere else in the app, so both common scales are offered explicitly.
function parseGpa(raw: string | number | undefined): {
  value: string;
  scale: "4.0" | "100";
} {
  const s = String(raw ?? "");
  const [value, scale] = s.split("/");
  return { value: value ?? "", scale: scale === "100" ? "100" : "4.0" };
}

export function EditTestScoresDialog({
  testScores,
}: {
  testScores: Record<string, string | number>;
}) {
  const [open, setOpen] = useState(false);
  const [state, formAction, pending] = useSafeActionState(
    updateTestScores,
    initial,
  );
  const gpa = parseGpa(testScores.GPA);
  const [gpaScale, setGpaScale] = useState<"4.0" | "100">(gpa.scale);

  useEffect(() => {
    if (state.savedAt) setOpen(false);
  }, [state.savedAt]);

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button size="sm" variant="tertiary">
          Edit scores
        </Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Test scores</DialogTitle>
        </DialogHeader>
        <form action={formAction} className="flex flex-col gap-4">
          <input type="hidden" name="gpa_scale" value={gpaScale} />
          <label className="flex flex-col gap-1.5 text-sm font-medium text-ink">
            SAT
            <input
              name="sat"
              type="number"
              min={400}
              max={1600}
              step={10}
              placeholder="e.g. 1480"
              defaultValue={testScores.SAT ?? ""}
              className={fieldClass}
            />
          </label>
          <label className="flex flex-col gap-1.5 text-sm font-medium text-ink">
            ACT
            <input
              name="act"
              type="number"
              min={1}
              max={36}
              placeholder="e.g. 33"
              defaultValue={testScores.ACT ?? ""}
              className={fieldClass}
            />
          </label>
          <div className="flex flex-col gap-1.5">
            <span className="text-sm font-medium text-ink">GPA</span>
            <div className="flex items-center gap-2">
              <input
                name="gpa"
                type="number"
                min={0}
                max={gpaScale === "4.0" ? 4 : 100}
                step={0.01}
                placeholder={gpaScale === "4.0" ? "e.g. 3.8" : "e.g. 92"}
                defaultValue={gpa.value}
                className={fieldClass}
              />
              <div
                role="radiogroup"
                aria-label="GPA scale"
                className="inline-flex shrink-0 rounded-md border border-border-soft bg-surface-muted p-0.5"
              >
                {(["4.0", "100"] as const).map((scale) => (
                  <button
                    key={scale}
                    type="button"
                    role="radio"
                    aria-checked={gpaScale === scale}
                    onClick={() => setGpaScale(scale)}
                    className={cn(
                      "rounded px-2.5 py-1.5 text-xs font-bold transition-colors",
                      gpaScale === scale
                        ? "bg-surface-raised text-ink shadow-sm"
                        : "text-ink-secondary hover:text-ink",
                    )}
                  >
                    {scale === "4.0" ? "/4.0" : "/100"}
                  </button>
                ))}
              </div>
            </div>
          </div>
          {state.error ? (
            <p role="alert" className="text-sm text-error-ink">
              {state.error}
            </p>
          ) : null}
          <DialogFooter>
            <DialogClose asChild>
              <Button type="button" variant="tertiary">
                Cancel
              </Button>
            </DialogClose>
            <Button type="submit" disabled={pending}>
              {pending ? "Saving…" : "Save"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
