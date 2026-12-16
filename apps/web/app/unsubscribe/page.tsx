import type { Metadata } from "next";
import { AuthPanel } from "@/components/auth/auth-panel";
import { UnsubscribeForm } from "@/components/auth/unsubscribe-form";

export const metadata: Metadata = { title: "Email settings · Epicenter", robots: { index: false, follow: false } };

// Stage 16 Agent F: the signed link at the foot of every non-essential email.
// Public (no login). Opening it changes nothing: mail scanners open links, so the
// person confirms with a button, and email_unsubscribe() checks the signature.
export default async function UnsubscribePage({ searchParams }: { searchParams: Promise<{ t?: string }> }) {
  const { t } = await searchParams;
  return (
    <AuthPanel eyebrow="Email settings" headline="Choose what reaches your inbox.">
      <h1 className="text-2xl font-bold tracking-tight text-ink">Stop these emails?</h1>
      <p className="mt-2 text-sm text-ink-secondary">You will stop getting this kind of email from Epicenter. Everything still appears when you sign in, and you can turn emails back on from Notifications.</p>
      <UnsubscribeForm token={t ?? ""} />
    </AuthPanel>
  );
}
