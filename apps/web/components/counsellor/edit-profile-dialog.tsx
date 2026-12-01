"use client";

import { useEffect, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import { useSafeActionState } from "@/lib/use-safe-action-state";
import {
  Button,
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@epicenter/ui";
import {
  updateStudentProfile,
  type ProfileState,
} from "@/lib/actions/student-profile";

const initial: ProfileState = {};

const fieldClass =
  "w-full rounded-md border border-border-strong bg-surface-raised px-3 py-2 text-ink outline-none focus-visible:ring-2 focus-visible:ring-yellow";

export function EditProfileDialog({
  studentId,
  intendedMajor,
  careerInterest,
  preferredCountries,
  startOpen = false,
}: {
  studentId: string;
  intendedMajor: string;
  careerInterest: string;
  preferredCountries: string;
  /** Opened from a link such as a profile gap. Closing clears it, so the link works again. */
  startOpen?: boolean;
}) {
  const [open, setOpenState] = useState(startOpen);
  const router = useRouter(); const path = usePathname();
  const setOpen = (o: boolean) => { setOpenState(o); if (!o && startOpen) router.replace(path, { scroll: false }); };
  const [state, formAction, pending] = useSafeActionState(
    updateStudentProfile,
    initial,
  );

  // Close the (centered) dialog after every successful save (savedAt changes each
  // time); parent re-renders with the persisted values.
  useEffect(() => {
    if (state.savedAt) setOpen(false);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- only a new save closes it
  }, [state.savedAt]);

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button size="sm">Edit profile</Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Edit profile</DialogTitle>
          <DialogDescription>
            Update the student&rsquo;s core preferences.
          </DialogDescription>
        </DialogHeader>

        <form action={formAction} className="flex flex-col gap-4">
          <input type="hidden" name="studentId" value={studentId} />

          <label className="flex flex-col gap-1.5 text-sm font-medium text-ink">
            Intended major
            <input
              name="intended_major"
              defaultValue={intendedMajor}
              className={fieldClass}
            />
          </label>

          <label className="flex flex-col gap-1.5 text-sm font-medium text-ink">
            Career interest
            <input
              name="career_interest"
              defaultValue={careerInterest}
              className={fieldClass}
            />
          </label>

          <label className="flex flex-col gap-1.5 text-sm font-medium text-ink">
            Preferred countries
            <input
              name="preferred_countries"
              defaultValue={preferredCountries}
              placeholder="Comma separated, e.g. United Kingdom, Canada"
              className={fieldClass}
            />
          </label>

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
              {pending ? "Saving…" : "Save profile"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
