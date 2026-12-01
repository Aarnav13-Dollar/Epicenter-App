"use client";

import { useEffect, useState } from "react";
import { useSafeActionState } from "@/lib/use-safe-action-state";
import {
  Button,
  Dialog,
  DialogClose,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@epicenter/ui";
import {
  updateExtracurriculars,
  type ProfileState,
} from "@/lib/actions/student-profile";
import {
  ActivityListEditor,
  type Activity,
} from "@/components/shared/activity-list-editor";

const initial: ProfileState = {};

// Stage 11 Prompt 11.5: the edit affordance for My Profile's previously
// read-only "Extracurriculars & achievements" card.
export function EditExtracurricularsDialog({
  extracurriculars,
}: {
  extracurriculars: Activity[];
}) {
  const [open, setOpen] = useState(false);
  const [state, formAction, pending] = useSafeActionState(
    updateExtracurriculars,
    initial,
  );

  useEffect(() => {
    if (state.savedAt) setOpen(false);
  }, [state.savedAt]);

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button size="sm" variant="tertiary">
          Edit
        </Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Extracurriculars &amp; achievements</DialogTitle>
        </DialogHeader>
        <form action={formAction} className="flex flex-col gap-4">
          <ActivityListEditor
            name="extracurriculars"
            defaultValue={extracurriculars}
          />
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
