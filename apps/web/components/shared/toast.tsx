"use client";

import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import Link from "next/link";
import { Check, X } from "lucide-react";

export interface Toast { text: ReactNode; href?: string; cta?: string; error?: boolean }
const Ctx = createContext<(t: Toast | null) => void>(() => {});
export const useToast = () => useContext(Ctx);

/** One confirmation at a time, over the page, so nothing moves. Not a dialog: it never takes focus. */
export function ToastProvider({ children }: { children: ReactNode }) {
  const [toast, setToast] = useState<(Toast & { n: number }) | null>(null); const n = useRef(0);
  const show = useCallback((t: Toast | null) => setToast(t ? { ...t, n: ++n.current } : null), []);
  useEffect(() => { if (!toast) return; const id = setTimeout(() => setToast((x) => (x?.n === toast.n ? null : x)), 7000); return () => clearTimeout(id); }, [toast]);
  return (
    <Ctx.Provider value={show}>
      {children}
      <div aria-live="polite" role="status" aria-label="Confirmation" className="pointer-events-none fixed inset-x-0 bottom-6 z-40 flex justify-center px-4">
        {toast ? <div key={toast.n} className="pointer-events-auto flex max-w-xl items-center gap-3 rounded-lg border border-black/[0.08] bg-glass-heavy px-4 py-3 text-sm text-ink shadow-glass-float backdrop-blur-glass animate-in fade-in duration-200 motion-reduce:animate-none">
          <span className={`grid size-7 shrink-0 place-items-center rounded-pill ${toast.error ? "bg-error-bg text-error-ink" : "bg-yellow text-ink"}`}>{toast.error ? <X className="size-4" aria-hidden /> : <Check className="size-4" aria-hidden />}</span>
          <p>{toast.text}</p>{toast.href ? <Link href={toast.href} className="shrink-0 font-semibold underline underline-offset-4">{toast.cta ?? "View"}</Link> : null}
          <button type="button" aria-label="Dismiss" onClick={() => setToast(null)} className="grid size-8 shrink-0 place-items-center rounded-md text-ink-secondary hover:text-ink focus-visible:outline focus-visible:outline-2 focus-visible:outline-yellow"><X className="size-4" aria-hidden /></button>
        </div> : null}
      </div>
    </Ctx.Provider>
  );
}
