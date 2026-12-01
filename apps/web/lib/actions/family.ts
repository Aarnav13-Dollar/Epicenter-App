"use server";

import { once } from "@/lib/once";
import { createHash, randomBytes } from "node:crypto";
import { revalidatePath } from "next/cache";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { getSessionUser } from "@/lib/auth";

export type FamilyState = { error?: string; ok?: boolean; message?: string; link?: string };
const uuid = (s: string) => /^[0-9a-f-]{36}$/.test(s);

/** The token is returned once and only its hash is stored. Nothing is emailed. */
export async function inviteParent(studentId: string, rawEmail: string): Promise<FamilyState> {
  return once("inviteParent", [studentId, rawEmail], () => inviteParentOnce(studentId, rawEmail));
}
async function inviteParentOnce(studentId: string, rawEmail: string): Promise<FamilyState> {
  const email = rawEmail.trim().toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return { error: "Enter a valid email address." };
  const db = await createClient();
  const { data: { user } } = await db.auth.getUser();
  if (!user) return { error: "Please sign in again." };
  const token = randomBytes(32).toString("base64url");
  const { error } = await db.from("parent_invites").insert({ student_id: studentId, email, token_hash: createHash("sha256").update(token).digest("hex"), created_by: user.id });
  if (error) return { error: error.message.includes("two parents") ? "This student already has two parents linked or invited." : "We couldn't create that invite." };
  const h = await headers(); const host = h.get("host") ?? "localhost:3000";
  revalidatePath(`/counsellor/students/${studentId}/family`);
  return { ok: true, link: `${/^(localhost|127\.)/.test(host) ? "http" : "https"}://${host}/invite/${token}` };
}
export async function revokeInvite(id: string): Promise<FamilyState> {
  const db = await createClient();
  const { data, error } = await db.from("parent_invites").update({ revoked_at: new Date().toISOString() }).eq("id", id).is("used_at", null).select("student_id").maybeSingle();
  if (error || !data) return { error: "That invite has already been used." };
  revalidatePath(`/counsellor/students/${data.student_id}/family`);
  return { ok: true };
}
export async function unlinkParent(parentId: string, studentId: string): Promise<FamilyState> {
  const db = await createClient();
  const { data, error } = await db.from("parent_links").delete().eq("parent_id", parentId).eq("student_id", studentId).select("parent_id");
  if (error || !data?.length) return { error: "We couldn't remove that link." };
  revalidatePath(`/counsellor/students/${studentId}/family`);
  return { ok: true };
}
export async function setCompassForFamily(studentId: string, on: boolean): Promise<FamilyState> {
  const db = await createClient();
  const { data, error } = await db.from("compass_releases").update({ family_released: on }).eq("student_id", studentId).select("id, version");
  if (error || !data?.length) return { error: "Release the Compass to the student first." };
  revalidatePath(`/counsellor/students/${studentId}/family`);
  return { ok: true };
}
export async function signUpParent(token: string, _prev: FamilyState, fd: FormData): Promise<FamilyState> {
  const email = String(fd.get("email") ?? "").trim().toLowerCase(); const password = String(fd.get("password") ?? ""); const name = String(fd.get("name") ?? "").trim().slice(0, 120);
  if (!name || !email || password.length < 8) return { error: "Enter your name, email and a password of at least 8 characters." };
  const db = await createClient();
  const { data, error } = await db.auth.signUp({ email, password, options: { data: { full_name: name, invite_token: token } } });
  if (error) return { error: /already/i.test(error.message) ? "You already have an account. Log in, then open this link again." : "That didn't match the invite. Use the email address your counsellor invited." };
  if (!data.session) return { message: "Your account is ready. Confirm your email address, then log in." };
  redirect("/parent");
}
export async function acceptInvite(token: string): Promise<FamilyState> {
  const db = await createClient();
  const { error } = await db.rpc("accept_parent_invite", { token });
  if (error) return { error: "This invite isn't valid for your account. Check you're logged in with the email it was sent to." };
  redirect("/parent");
}
export async function giveConsent(studentId: string, version: string): Promise<FamilyState> {
  if (!uuid(studentId)) return { error: "We couldn't find that." };
  const db = await createClient();
  const { error } = await db.rpc("give_parent_consent", { student: studentId, consent_version: version });
  if (error) return { error: error.message.includes("changed") ? "The wording has changed. Please read it again." : "We couldn't record that." };
  redirect(`/parent?child=${studentId}`);
}
export async function withdrawConsent(studentId: string): Promise<FamilyState> {
  const db = await createClient();
  const { error } = await db.rpc("withdraw_parent_consent", { student: studentId });
  if (error) return { error: "We couldn't record that." };
  redirect("/parent");
}
export async function shareDocument(id: string, on: boolean): Promise<FamilyState> {
  const user = await getSessionUser();
  if (user?.role !== "student") return { error: "Only you can share your documents." };
  const db = await createClient();
  const { data, error } = await db.from("documents").update({ family_shared: on }).eq("id", id).eq("owner_id", user.id).select("id");
  if (error || !data?.length) return { error: "We couldn't change that." };
  revalidatePath("/student/family");
  return { ok: true };
}
