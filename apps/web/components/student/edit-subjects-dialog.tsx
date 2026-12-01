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
import { updateSubjects } from "@/lib/actions/subjects";
import type { ProfileState } from "@/lib/actions/student-profile";
import { SubjectGroupSelector } from "@/components/shared/subject-group-selector";

const initial: ProfileState = {};

// Stage 11 Prompt 11.6: the edit affordance for My Profile's Academics card,
// previously display-only.
export function EditSubjectsDialog({ subjects }: { subjects: string[] }) {
  const [open, setOpen] = useState(false);
  const [state, formAction, pending] = useSafeActionState(updateSubjects, initial);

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
      <DialogContent className="w-[min(600px,calc(100vw-2rem))]">
        <DialogHeader>
          <DialogTitle>Subjects</DialogTitle>
        </DialogHeader>
        <form action={formAction} className="flex flex-col gap-4">
          <SubjectGroupSelector name="subjects" defaultValue={subjects} />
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
