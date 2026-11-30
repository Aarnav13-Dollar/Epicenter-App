import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { getSessionUser } from "@/lib/auth";
import { AuthPanel } from "@/components/auth/auth-panel";
import { AcceptInvite, InviteSignup } from "@/components/family/family-controls";

// The page names no child: anyone holding a forwarded link learns nothing from it.
export default async function InvitePage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const db = await createClient();
  const [{ data: valid }, user] = await Promise.all([db.rpc("parent_invite_valid", { token }), getSessionUser()]);
  return (
    <AuthPanel eyebrow="Welcome" headline="A calm view of your child's university journey.">
      <h1 className="text-2xl font-bold tracking-tight text-ink">{valid ? "Set up your parent account" : "This invite isn't valid"}</h1>
      {!valid ? <p className="mt-2 text-sm text-ink-secondary">It may have expired or been used. Ask your child&rsquo;s counsellor for a new one. If you already have an account, <Link href="/login" className="font-semibold text-ink underline">log in</Link>.</p>
        : user?.role === "parent" ? <AcceptInvite token={token} />
        : user ? <p className="mt-2 text-sm text-ink-secondary">You are logged in with a different kind of account. Log out, then open this link again.</p>
        : <><p className="mt-1 text-sm text-ink-secondary">Already have a parent account? <Link href="/login" className="font-semibold text-ink underline">Log in</Link> first, then open this link again.</p><InviteSignup token={token} /></>}
    </AuthPanel>
  );
}
