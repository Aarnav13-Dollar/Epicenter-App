import type { ReactNode } from "react";
import Link from "next/link";
import { Card, cn } from "@epicenter/ui";
import { createClient } from "@/lib/supabase/server";
import { loadFamilyView, type Child, type FamilyView } from "@/lib/family";
import { ConsentForm, WithdrawConsent } from "./family-controls";

/** Every parent page goes through here: their own child, current consent, then the one view. */
export async function ParentGate({ wanted, path, title, sub, children }: { wanted?: string; path: string; title?: string; sub?: (first: string) => string; children: (v: FamilyView) => ReactNode }) {
  const db = await createClient();
  const { data } = await db.rpc("my_children");
  const kids = (data ?? []) as Child[];
  // An unknown id falls back to their own child, never to anyone else's.
  const child = kids.find((c) => c.student_id === wanted) ?? kids[0];
  if (!child) return <Card className="mx-auto mt-10 max-w-xl text-center"><h1 className="text-2xl font-bold text-ink">No child linked yet</h1><p className="mt-2 text-sm text-ink-secondary">Open the invite link from your child&rsquo;s counsellor to link your account.</p></Card>;
  const tabs = kids.length > 1 ? <nav aria-label="Children" className="mb-5 flex gap-2">{kids.map((c) => <Link key={c.student_id} href={`${path}?child=${c.student_id}`} aria-current={c.student_id === child.student_id ? "page" : undefined} className={cn("rounded-pill px-4 py-2 text-sm", c.student_id === child.student_id ? "bg-glass-heavy font-bold text-ink shadow-glass" : "text-ink-secondary")}>{c.first_name}</Link>)}</nav> : null;
  if (!child.consented) {
    const { data: text } = await db.from("consent_texts").select("version, body").eq("active", true).single();
    const parts = ((text?.body as string) ?? "").split("\n\n").map((p) => { const [h, ...b] = p.split("\n"); return { h: h!, b: b.join(" ") }; });
    return <>{tabs}<Card className="mx-auto max-w-2xl p-8"><h1 className="text-3xl font-bold tracking-tight text-ink">Before you see {child.first_name}&rsquo;s journey</h1><p className="mt-2 text-sm text-ink-secondary">Please read how Epicenter handles {child.first_name}&rsquo;s information.</p><div className="mt-6 flex flex-col gap-5">{parts.map((p) => <section key={p.h}><h2 className="font-bold text-ink">{p.h}</h2><p className="mt-1 text-sm leading-relaxed text-ink">{p.b}</p></section>)}</div><p className="mt-5 text-xs text-ink-tertiary">Consent text {text?.version as string}</p><ConsentForm studentId={child.student_id} version={text?.version as string} firstName={child.first_name} /></Card></>;
  }
  const v = await loadFamilyView(db, child.student_id);
  if (!v) return <Card><p className="text-sm text-ink-secondary">We couldn&rsquo;t load this just now. Please refresh.</p></Card>;
  return <>{tabs}{title ? <div className="mb-6"><h1 className="text-3xl font-bold tracking-tight text-ink">{title}</h1>{sub ? <p className="mt-1 text-sm text-ink-secondary">{sub(child.first_name)}</p> : null}</div> : null}{children(v)}<footer className="mt-8 border-t border-border-soft pt-4"><WithdrawConsent studentId={child.student_id} firstName={child.first_name} /></footer></>;
}
