import { redirect } from "next/navigation";
import { Card } from "@epicenter/ui";
import { getSessionUser } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { loadFamilyView } from "@/lib/family";
import { FamilyCompass, FamilyDashboard, FamilyNotes, FamilyProfile } from "@/components/family/family-dashboard";
import { ShareDocuments } from "@/components/family/family-controls";

export default async function StudentFamilyPage() {
  const user = await getSessionUser();
  if (!user) redirect("/login");
  const db = await createClient();
  const [r, { data: docs }, { data: links }] = await Promise.all([loadFamilyView(db, user.id), db.from("documents").select("id, storage_path, family_shared").eq("owner_id", user.id).order("uploaded_at", { ascending: false }), db.from("parent_links").select("parent_id").eq("student_id", user.id)]);
  const n = links?.length ?? 0;
  return (
    <div className="flex flex-col gap-6">
      <div><h1 className="text-3xl font-bold tracking-tight text-ink">What my parents see</h1><p className="mt-2 max-w-2xl text-sm text-ink-secondary">{n ? `${n} ${n === 1 ? "parent is" : "parents are"} linked to you.` : "No parent is linked to you yet."} They never see counsellor-only notes, notes shared only with you, your assessment answers, your plan, your universities, or anything you haven&rsquo;t shared below.</p></div>
      <ShareDocuments docs={(docs ?? []).map((d) => ({ id: d.id as string, name: (d.storage_path as string).split("/").pop()!, shared: d.family_shared as boolean }))} />
      {r ? <section aria-label="Exactly what your parents see"><p className="mb-3 text-sm font-semibold text-ink">Preview. These are exactly their four pages.</p><div className="flex flex-col gap-10 rounded-xl border-2 border-dashed border-border-strong p-5"><FamilyDashboard view={r} /><div><h2 className="mb-4 text-2xl font-bold text-ink">Profile</h2><FamilyProfile view={r} /></div><div><h2 className="mb-4 text-2xl font-bold text-ink">Compass</h2><FamilyCompass view={r} /></div><div><h2 className="mb-4 text-2xl font-bold text-ink">Counsellor notes</h2><FamilyNotes view={r} /></div></div></section> : <Card><p className="text-sm text-ink-secondary">The preview couldn&rsquo;t load.</p></Card>}
    </div>
  );
}
