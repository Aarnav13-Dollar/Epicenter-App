import { notFound } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { latestRelease } from "@/lib/compass";
import { FamilyPanel, type InviteRow, type LinkRow } from "@/components/family/family-controls";

export default async function CounsellorFamilyPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const db = await createClient();
  const { data: p } = await db.from("student_profiles").select("user_id").eq("user_id", id).maybeSingle();
  if (!p) notFound();
  const [{ data: invites }, { data: links }, { data: consents }, { data: rel }, release] = await Promise.all([
    db.from("parent_invites").select("id, email, expires_at, used_at, revoked_at").eq("student_id", id).order("created_at"),
    db.from("parent_links").select("parent_id, invite_id").eq("student_id", id),
    db.from("parent_consents").select("parent_id, version, agreed_at, consent_texts!inner(active)").eq("student_id", id).is("withdrawn_at", null).eq("consent_texts.active", true),
    db.from("compass_releases").select("family_released").eq("student_id", id).order("version", { ascending: false }).limit(1).maybeSingle(),
    latestRelease(db, id),
  ]);
  const rows: LinkRow[] = (links ?? []).map((l) => {
    const c = consents?.find((x) => x.parent_id === l.parent_id);
    return { parent_id: l.parent_id as string, email: (invites?.find((i) => i.id === l.invite_id)?.email as string | undefined) ?? null, consent: c ? { version: c.version as string, agreed_at: c.agreed_at as string } : null };
  });
  return <FamilyPanel studentId={id} invites={(invites ?? []) as InviteRow[]} links={rows} compass={Boolean(rel?.family_released)} hasCompass={Boolean(release)} />;
}
