"use server";

import { once } from "@/lib/once";
import { revalidatePath } from "next/cache";
import * as Sentry from "@sentry/nextjs";
import { DISCOVERY_INPUT, discoverOpportunities, isDuplicate, logAiAction, OPP_SUBJECTS, OPP_TYPES, SELF_DIRECTED, VERTICALS, type DiscoveryInput } from "@epicenter/ai";
import { getSessionUser } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { checkLink, type LinkResult } from "@/lib/link-check";

export type OppState = { error?: string; ok?: boolean; message?: string };
const PATHS = () => { revalidatePath("/admin/opportunities"); revalidatePath("/counsellor/opportunities"); };
const DENIED = "You don't have permission to change that.";
const isDate = (s: string) => /^20\d\d-\d\d-\d\d$/.test(s) && !Number.isNaN(Date.parse(s));

export async function saveOpportunity(id: string | null, fd: FormData): Promise<OppState> {
  return once("saveOpportunity", [id, fd], () => saveOpportunityOnce(id, fd));
}
async function saveOpportunityOnce(id: string | null, fd: FormData): Promise<OppState> {
  const user = await getSessionUser();
  if (!user) return { error: "Please sign in again." };
  const admin = user.role === "epicenter_admin";
  const staff = user.role === "counsellor" || user.role === "head_of_counselling";
  if (!admin && !staff) return { error: DENIED };
  const s = (k: string) => String(fd.get(k) ?? "").trim();
  const subjects = fd.getAll("subjects").map(String).filter((x) => x in OPP_SUBJECTS);
  const grades = fd.getAll("grades").map(Number).filter((g) => g >= 6 && g <= 12);
  const hours = Number(s("effort_hours"));
  if (s("title").length < 3 || !s("organiser")) return { error: "Give it a title and an organiser." };
  if (!subjects.length || !grades.length) return { error: "Choose at least one subject and one grade." };
  if (!(s("type") in OPP_TYPES) || !(s("vertical") in VERTICALS)) return { error: "Choose a type and an area." };
  if (!Number.isInteger(hours) || hours < 1 || hours > 1000) return { error: "Enter the effort in hours." };
  const own = SELF_DIRECTED.includes(s("type")) || staff;
  for (const k of ["registration_url", "source_url"]) if (!(own && !s(k)) && !/^https:\/\/\S+$/.test(s(k))) return { error: "Both links must start with https://." };
  if (s("deadline") && !isDate(s("deadline"))) return { error: "Enter the deadline as a date." };
  const selfPaced = fd.get("self_paced") === "on";
  const row = {
    title: s("title").slice(0, 160), organiser: s("organiser").slice(0, 120), type: s("type"), vertical: s("vertical"), subjects, grades,
    india_eligible: s("india") === "yes" ? true : s("india") === "no" ? false : null, eligibility_notes: s("eligibility_notes") || null,
    cost_type: s("cost_type") === "paid" ? "paid" : "free", cost_note: s("cost_note") || null, pay_to_play: fd.get("pay_to_play") === "on", effort_hours: hours,
    format: ["online", "in_person", "hybrid"].includes(s("format")) ? s("format") : "online", deadline: selfPaced ? null : s("deadline") || null, self_paced: selfPaced, recurring: fd.get("recurring") === "on",
    registration_url: s("registration_url") || s("source_url") || null, source_url: s("source_url") || s("registration_url") || null, ib_links: fd.getAll("ib_links").map(String).filter((x) => ["EE", "IA", "CAS", "TOK"].includes(x)), value_note: s("value_note") || null,
  };
  const db = await createClient();
  let school: string | null = null;
  if (staff) { const { data } = await db.from("users").select("school_id").eq("id", user.id).single(); school = (data?.school_id as string) ?? null; }
  const { data, error } = id ? await db.from("opportunities").update(row).eq("id", id).select("id")
    : await db.from("opportunities").insert({ ...row, status: "pending", scope: admin ? "global" : "school", school_id: admin ? null : school }).select("id");
  if (error) return { error: error.code === "23505" ? "That opportunity is already in the database." : "We couldn't save that." };
  if (!data?.length) return { error: DENIED };
  PATHS();
  return { ok: true };
}

export async function decideOpportunity(id: string, status: "approved" | "rejected"): Promise<OppState> {
  if (status !== "approved" && status !== "rejected") return { error: "Choose approve or reject." };
  const db = await createClient();
  if (status === "approved") {
    // A dead link is never approved. A site that refuses automated checks is left to the reviewer's own eyes.
    const { data: o } = await db.from("opportunities").select("source_url").eq("id", id).maybeSingle();
    if (!o) return { error: DENIED };
    const r = o.source_url ? await checkLink(o.source_url as string) : { ok: true, status: "No link" };
    if (!r.ok && !/refuses/.test(r.status)) return { error: `The official link didn't check out (${r.status}). Edit the link first.` };
  }
  const { data, error } = await db.from("opportunities").update({ status }).eq("id", id).select("id");
  if (error || !data?.length) return { error: DENIED };
  // No revalidation: the card says Approved where it is. Refreshing here pulled
  // it out of the list half a second after the click and everything jumped.
  return { ok: true };
}

export async function checkOpportunityLink(id: string): Promise<LinkResult> {
  const user = await getSessionUser();
  if (!user || !["epicenter_admin", "counsellor", "head_of_counselling"].includes(user.role)) return { ok: false, status: DENIED };
  const db = await createClient();
  const { data } = await db.from("opportunities").select("source_url").eq("id", id).maybeSingle();
  return data ? (data.source_url ? checkLink(data.source_url as string) : { ok: true, status: "No official page: self-directed" }) : { ok: false, status: "Not found" };
}

export async function setHidden(id: string, hidden: boolean): Promise<OppState> {
  const db = await createClient();
  const { data: { user } } = await db.auth.getUser();
  const { data: me } = await db.from("users").select("school_id").eq("id", user?.id ?? "").maybeSingle();
  if (!me?.school_id) return { error: DENIED };
  const { error } = hidden ? await db.from("opportunity_hides").upsert({ opportunity_id: id, school_id: me.school_id, hidden_by: user!.id })
    : await db.from("opportunity_hides").delete().eq("opportunity_id", id).eq("school_id", me.school_id);
  if (error) return { error: DENIED };
  PATHS();
  return { ok: true };
}
export async function flagOpportunity(id: string, reason: string, detail: string): Promise<OppState> {
  return once("flagOpportunity", [id, reason, detail], () => flagOpportunityOnce(id, reason, detail));
}
async function flagOpportunityOnce(id: string, reason: string, detail: string): Promise<OppState> {
  if (!["link_broken", "wrong_deadline", "expired", "not_eligible", "other"].includes(reason)) return { error: "Choose a reason." };
  const db = await createClient();
  const { data: { user } } = await db.auth.getUser();
  if (!user) return { error: "Please sign in again." };
  const { error } = await db.from("opportunity_flags").insert({ opportunity_id: id, reason, detail: detail.trim().slice(0, 300) || null, flagged_by: user.id });
  if (error) return { error: "We couldn't send that." };
  PATHS();
  return { ok: true };
}
export async function resolveFlag(flagId: string): Promise<OppState> {
  const db = await createClient();
  const { data, error } = await db.from("opportunity_flags").update({ resolved_at: new Date().toISOString() }).eq("id", flagId).select("id");
  if (error || !data?.length) return { error: DENIED };
  PATHS();
  return { ok: true };
}

/** Epicenter admin only. The query is built from three fixed values, so it cannot carry student data. */
export async function runDiscovery(raw: DiscoveryInput): Promise<OppState> {
  const user = await getSessionUser();
  if (user?.role !== "epicenter_admin") return { error: DENIED };
  const parsed = DISCOVERY_INPUT.safeParse(raw);
  if (!parsed.success) return { error: "Choose a subject, type and grade." };
  const input = parsed.data as DiscoveryInput;
  const db = await createClient();
  try {
    const { candidates, sources, searches } = await discoverOpportunities(input);
    const { data: existing } = await db.from("opportunities").select("title, source_url");
    const known = (existing ?? []) as { title: string; source_url: string }[];
    let inserted = 0;
    for (const c of candidates) {
      if (isDuplicate({ title: c.title, source_url: c.official_url }, known)) continue;
      const { official_url, ...f } = c;
      const { error } = await db.from("opportunities").insert({ ...f, type: input.type, subjects: [input.subject], registration_url: official_url, source_url: official_url, grounding_urls: sources, status: "pending", scope: "global", discovered: true });
      if (!error) { inserted++; known.push({ title: c.title, source_url: official_url }); }
    }
    await db.from("discovery_runs").insert({ ...input, candidates: candidates.length, inserted, duplicates: candidates.length - inserted, searches, created_by: user.id });
    await logAiAction(db, { feature: "opportunity_discovery", actorId: user.id, inputRef: `${input.subject}:${input.type}:${input.grade}`, outputText: `${candidates.length} candidates, ${inserted} new, ${searches} searches` }).catch((e) => Sentry.captureException(e));
    PATHS();
    return { ok: true, message: inserted ? `${inserted} new to review${candidates.length > inserted ? `, ${candidates.length - inserted} already known` : ""}.` : candidates.length ? "Everything it found is already in the database." : "Nothing with an official source this time. Try another combination." };
  } catch (err) {
    Sentry.captureException(err, { tags: { ai_feature: "opportunity_discovery" } });
    if ((err as { status?: number }).status === 429) return { error: "Today's AI quota is used up. Search again tomorrow, or add opportunities by hand." };
    return { error: "Search is unavailable right now. Please try again in a few minutes." };
  }
}
