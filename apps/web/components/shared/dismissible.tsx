"use client";

import { useState, useTransition, type ReactNode } from "react";
import { X } from "lucide-react";

/** Hides its content the moment it is dismissed, and brings it back if that fails. */
export function Dismissible({ children, label, fields, action, className, buttonClassName }: { children: ReactNode; label: string; fields: Record<string, string>; action: (fd: FormData) => Promise<void>; className: string; buttonClassName: string }) {
  const [gone, setGone] = useState(false); const [pending, start] = useTransition();
  if (gone) return null;
  return <div className={className}>{children}<button type="button" aria-label={label} disabled={pending} className={buttonClassName} onClick={() => { setGone(true); start(async () => { const fd = new FormData(); for (const [k, v] of Object.entries(fields)) fd.set(k, v); try { await action(fd); } catch { setGone(false); } }); }}><X className="size-4" aria-hidden /></button></div>;
}
