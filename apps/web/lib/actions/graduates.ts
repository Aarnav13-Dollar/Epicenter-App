"use server";

import { revalidatePath } from "next/cache";
import { once } from "@/lib/once";
import { createClient } from "@/lib/supabase/server";

type R = { error?: string; ok?: boolean };
/** RLS keeps this to staff of the school. The database refuses a brief without consent. */
export async function saveGraduate(id: string | null, fd: FormData): Promise<R> {
  return once("saveGraduate", [id, fd], async () => {
    const s = (k: string) => String(fd.get(k) ?? "").trim(); const year = Number(s("graduation_year")); const consent = fd.get("consent_given") === "on"; const url = s("brief_url");
    if (s("full_name").length < 2) return { error: "Enter their name." };
    if (!Number.isInteger(year) || year < 2000 || year > 2100) return { error: "Enter the graduation year." };
    if (consent && !/^20\d\d-\d\d-\d\d$/.test(s("consent_on"))) return { error: "Enter the date they consented." };
    if (url && !/^https:\/\/\S+$/.test(url)) return { error: "The link must start with https://." };
    const db = await createClient(); const { data: { user } } = await db.auth.getUser();
    if (!user) return { error: "Please sign in again." };
    const { data: me } = await db.from("users").select("school_id").eq("id", user.id).maybeSingle();
    if (!me?.school_id) return { error: "Only school staff can keep the archive." };
    const file = fd.get("brief"); const hasFile = file instanceof File && file.size > 0;
    if ((hasFile || url) && !consent) return { error: "Record their consent before adding a brief." };
    const row: Record<string, unknown> = { full_name: s("full_name").slice(0, 120), graduation_year: year, university: s("university") || null, course: s("course") || null, intended_path: s("intended_path").slice(0, 300) || null, anonymise: fd.get("anonymise") === "on", consent_given: consent, consent_on: consent ? s("consent_on") : null, consent_note: s("consent_note").slice(0, 300) || null, consent_recorded_by: consent ? user.id : null, brief_url: consent ? url || null : null };
    if (!consent) row.brief_path = null; // withdrawn: the brief goes out of reach at once
    if (hasFile) {
      if (file.type !== "application/pdf") return { error: "The brief must be a PDF." };
      const path = `${me.school_id}/${crypto.randomUUID()}.pdf`; const { error } = await db.storage.from("graduate-briefs").upload(path, file, { contentType: "application/pdf" });
      if (error) return { error: "We couldn't upload that file." };
      row.brief_path = path;
    }
    const { data, error } = id ? await db.from("graduates").update(row).eq("id", id).select("id") : await db.from("graduates").insert({ ...row, school_id: me.school_id, created_by: user.id }).select("id");
    if (error || !data?.length) return { error: "We couldn't save that." };
    revalidatePath("/counsellor/graduates"); if (id) revalidatePath(`/counsellor/graduates/${id}`);
    return { ok: true };
  });
}
