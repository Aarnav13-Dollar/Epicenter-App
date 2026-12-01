"use server";

import { once } from "@/lib/once";
import { revalidatePath } from "next/cache";
import * as Sentry from "@sentry/nextjs";
import { forFamily, generateCompass, logAiAction } from "@epicenter/ai";
import { firstName } from "@/lib/names";
import { createClient } from "@/lib/supabase/server";
import { createNotification } from "@/lib/notifications";
import { compassFacts, latestCompass, toStudentVersion } from "@/lib/compass";

export type CompassState = { error?: string; ok?: boolean };

/** Staff only: RLS on student_compass refuses everyone else. */
export async function buildCompass(studentId: string): Promise<CompassState> {
  return once("buildCompass", [studentId], () => buildCompassOnce(studentId));
}
async function buildCompassOnce(studentId: string): Promise<CompassState> {
  const db = await createClient();
  const { data: { user } } = await db.auth.getUser();
  if (!user) return { error: "Please sign in again." };
  try {
    // Two separate runs from two separate evidence sets. The student one never
    // receives a private note, so nothing private can surface in it.
    const [staff, student] = await Promise.all([compassFacts(db, studentId, "counsellor"), compassFacts(db, studentId, "student")]);
    if (!staff.riasec && !staff.reasoning && !staff.traits && !staff.evidence.some((e) => e.id.startsWith("S-"))) return { error: "The student needs to finish at least one assessment first." };
    const [c, s] = await Promise.all([generateCompass(staff, "counsellor"), generateCompass(student, "student")]);
    const version = ((await latestCompass(db, studentId))?.version ?? 0) + 1;
    const { error } = await db.from("student_compass").insert({
      student_id: studentId, version, evidence: staff, counsellor_content: c.content, student_draft: toStudentVersion(s.content), ai_used: s.aiUsed || c.aiUsed, created_by: user.id,
    });
    if (error) return { error: "We couldn't save the Compass. Please try again." };
    if (c.aiUsed || s.aiUsed) await logAiAction(db, { feature: "student_compass", studentId, actorId: user.id, inputRef: `v${version}`, outputText: JSON.stringify(s.content) }).catch((e) => Sentry.captureException(e, { tags: { ai_feature: "student_compass_log" } }));
  } catch (err) {
    Sentry.captureException(err, { tags: { ai_feature: "student_compass" } });
    return { error: "We couldn't build the Compass just now. Please try again." };
  }
  revalidatePath(`/counsellor/students/${studentId}/compass`);
  return { ok: true };
}

/** Releases the reviewed version. The counsellor may drop bridges and edit the opening lines. */
export async function releaseCompass(studentId: string, version: number, edits: { summary: string[]; bridgeIds: string[]; showGap: boolean; portrait?: Record<string, string> }): Promise<CompassState> {
  const db = await createClient();
  const { data: { user } } = await db.auth.getUser();
  if (!user) return { error: "Please sign in again." };
  const row = await latestCompass(db, studentId);
  if (!row || row.version !== version) return { error: "A newer Compass exists. Refresh and review that one." };
  const d = row.student_draft;
  // A sentence the counsellor removed or reworded is left out of the family
  // version: their wording speaks to the student, not about them.
  const kept = (d.portrait ?? []).flatMap((s) => { const text = edits.portrait ? edits.portrait[s.id]?.trim() : s.text; return text ? [{ ...s, text, original: text === s.text }] : []; });
  const { data: who } = await db.from("users").select("full_name").eq("id", studentId).maybeSingle();
  const plainById = new Map((row.evidence.portrait ?? []).map((s) => [s.id, s]));
  const familyPortrait = forFamily(kept.flatMap((s) => (s.original && plainById.has(s.id) ? [plainById.get(s.id)!] : [])), firstName(who?.full_name as string | null, "Your child"));
  const portraitEvidence = row.evidence.evidence.filter((e) => /^[IRTOLSP]-/.test(e.id) && kept.some((s) => s.evidence.includes(e.id)));
  const content = {
    ...d, starters: [], portrait: kept.map(({ original: _, ...s }) => s), familyPortrait, portraitEvidence, gap: edits.showGap ? d.gap : null,
    bridges: d.bridges.filter((b) => edits.bridgeIds.includes(b.fieldId)),
    // The badge stays on a line the counsellor edited: it is still AI-assisted.
    summary: edits.summary.map((t) => t.trim()).map((text, i) => ({ ...(d.summary[i] ?? { evidence: [], ai: false }), text })).filter((x) => x.text),
  };
  const { error } = await db.from("compass_releases").insert({ student_id: studentId, version, content, ai_used: row.ai_used, released_by: user.id });
  if (error) return { error: error.code === "23505" || error.code === "42501" ? "This version is already released." : "We couldn't release that. Please try again." };
  await createNotification(db, { userId: studentId, type: "compass_released", title: "Your Compass is ready", body: "Your counsellor has shared your results.", ctaLabel: "Open Compass", ctaHref: "/student/assessments" });
  revalidatePath(`/counsellor/students/${studentId}/compass`);
  return { ok: true };
}
