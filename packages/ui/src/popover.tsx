"use client";

import * as React from "react";
import * as PopoverPrimitive from "@radix-ui/react-popover";
import { cn } from "./lib/cn";

// Anchored popover (combobox dropdowns, filter menus) — same glass surface as
// Dialog (Doctrine §12.2) but anchored to its trigger rather than centered;
// this is not a top-level pop-up panel under CLAUDE.md §4's centering rule,
// which governs dialogs/modals, not inline anchored menus.

export const Popover = PopoverPrimitive.Root;
export const PopoverTrigger = PopoverPrimitive.Trigger;
export const PopoverAnchor = PopoverPrimitive.Anchor;

export const PopoverContent = React.forwardRef<
  React.ElementRef<typeof PopoverPrimitive.Content>,
  React.ComponentPropsWithoutRef<typeof PopoverPrimitive.Content> & {
    /** false renders in place: inside a Dialog, whose focus trap would
        otherwise pull focus straight back out of a portalled popover. */
    portal?: boolean;
  }
>(({ className, align = "start", sideOffset = 6, portal = true, ...props }, ref) => {
  const content = (
    <PopoverPrimitive.Content
      ref={ref}
      align={align}
      sideOffset={sideOffset}
      className={cn(
        "z-50 w-[var(--radix-popover-trigger-width)] overflow-hidden rounded-xl border border-black/[0.08] bg-glass p-0 shadow-glass backdrop-blur-glass focus:outline-none",
        "data-[state=open]:animate-in data-[state=open]:fade-in-0 data-[state=open]:zoom-in-95",
        "data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=closed]:zoom-out-95",
        className,
      )}
      {...props}
    />
  );
  return portal ? <PopoverPrimitive.Portal>{content}</PopoverPrimitive.Portal> : content;
});
PopoverContent.displayName = PopoverPrimitive.Content.displayName;
