"use client";

import { useEffect, useState } from "react";
import { useSafeActionState } from "@/lib/use-safe-action-state";
import {
  Button,
  Dialog,
  DialogClose,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
  DialogFooter,
} from "@epicenter/ui";
import { addUniversity, type ActionState } from "@/lib/actions/shortlist";
import { UniversityCombobox } from "@/components/shared/university-combobox";

const initial: ActionState = {};
const fieldClass =
  "w-full rounded-md border border-border-strong bg-surface-raised px-3 py-2 text-ink outline-none focus-visible:ring-2 focus-visible:ring-yellow";

// UC4 Screen 3: the counsellor adds a university directly (either side can add).
export function AddUniversityDialog({ studentId }: { studentId: string }) {
  const [open, setOpen] = useState(false);
  const [state, formAction, pending] = useSafeActionState(addUniversity, initial);
  const [country, setCountry] = useState("");

  useEffect(() => {
    if (state.savedAt) {
      setOpen(false);
      setCountry("");
    }
  }, [state.savedAt]);

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button variant="tertiary" size="sm">
          + Add University
        </Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Add University</DialogTitle>
        </DialogHeader>
        <form action={formAction} className="flex flex-col gap-4">
          <input type="hidden" name="studentId" value={studentId} />
          <label className="flex flex-col gap-1.5 text-sm font-medium text-ink">
            University
            <UniversityCombobox
              name="university"
              required
              onSelectUniversity={(u) => setCountry(u.country)}
            />
          </label>
          <label className="flex flex-col gap-1.5 text-sm font-medium text-ink">
            Course
            <input
              name="course"
              placeholder="e.g. Applied Economics & Management"
              className={fieldClass}
            />
          </label>
          <div className="grid grid-cols-2 gap-3">
            <label className="flex flex-col gap-1.5 text-sm font-medium text-ink">
              Country
              <input
                name="country"
                placeholder="e.g. USA"
                className={fieldClass}
                value={country}
                onChange={(e) => setCountry(e.target.value)}
              />
            </label>
            <label className="flex flex-col gap-1.5 text-sm font-medium text-ink">
              Deadline
              {/* apple-design: pin color-scheme so the native date picker's icon/popup
                  stays light, matching this custom-styled form instead of following a
                  dark OS theme. Component-level polish, not a token change. */}
              <input type="date" name="deadline" className={`${fieldClass} [color-scheme:light]`} />
            </label>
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
              {pending ? "Adding…" : "Add to Shortlist"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
