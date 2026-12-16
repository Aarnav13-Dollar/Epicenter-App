// @epicenter/notify: delivers rows from public.email_outbox. Server-only.
//
// Every email is first written to the outbox by the database (reminders, the
// weekly digest, an approved monthly report), so the outbox is the record of
// what was meant to go out. This package only delivers it:
//   - dev mode (default, no EMAIL_PROVIDER): logs each email to the console and
//     marks the row 'logged'. Nothing leaves the machine.
//   - EMAIL_PROVIDER=resend with RESEND_API_KEY (and EMAIL_FROM): sends through
//     Resend's HTTP API and marks the row 'sent'.
// No key is stored anywhere in the repo.

export type OutboxRow = {
  id: string;
  user_id: string | null;
  to_email: string;
  category: "reminder" | "digest" | "report" | "essential";
  subject: string;
  body_text: string;
  cta_path: string | null;
  unsubscribe_token: string | null;
};

export type EmailMessage = { to: string; subject: string; text: string; headers?: Record<string, string> };

export interface EmailProvider {
  /** 'dev' for the logging provider; anything else counts as a real send. */
  readonly name: string;
  send(message: EmailMessage): Promise<{ id?: string }>;
}

type FetchLike = (url: string, init: { method: string; headers: Record<string, string>; body: string }) => Promise<{ ok: boolean; status: number; json(): Promise<unknown> }>;
type Env = Record<string, string | undefined>;

export function devProvider(log: (line: string) => void = (l) => console.info(l)): EmailProvider {
  return {
    name: "dev",
    async send(m) {
      // To and subject only: the full body is already in the outbox table.
      log(`[notify:dev] not sent (dev mode) to=${m.to} subject=${JSON.stringify(m.subject)}`);
      return {};
    },
  };
}

export function resendProvider(apiKey: string, from: string, fetchImpl: FetchLike = (globalThis as unknown as { fetch: FetchLike }).fetch): EmailProvider {
  return {
    name: "resend",
    async send(m) {
      const res = await fetchImpl("https://api.resend.com/emails", {
        method: "POST",
        headers: { Authorization: `Bearer ${apiKey}`, "Content-Type": "application/json" },
        body: JSON.stringify({ from, to: [m.to], subject: m.subject, text: m.text, headers: m.headers }),
      });
      if (!res.ok) throw new Error(`resend responded ${res.status}`);
      const body = (await res.json().catch(() => ({}))) as { id?: string };
      return { id: body.id };
    },
  };
}

/** The provider the environment asks for; dev mode unless a real one is fully configured. */
export function providerFromEnv(env: Env = process.env, log?: (line: string) => void): EmailProvider {
  if (env.EMAIL_PROVIDER === "resend" && env.RESEND_API_KEY) {
    return resendProvider(env.RESEND_API_KEY, env.EMAIL_FROM || "Epicenter <no-reply@epicenter.education>");
  }
  return devProvider(log);
}

const trimSlash = (s: string) => s.replace(/\/+$/, "");

/** Adds the link to the page and, for non-essential mail, the signed unsubscribe link. */
export function composeEmail(row: OutboxRow, appUrl: string): EmailMessage {
  const base = trimSlash(appUrl);
  const parts = [row.body_text];
  if (row.cta_path && row.cta_path.startsWith("/")) parts.push(`Open Epicenter: ${base}${row.cta_path}`);
  const headers: Record<string, string> = {};
  if (row.category !== "essential" && row.unsubscribe_token) {
    const link = `${base}/unsubscribe?t=${encodeURIComponent(row.unsubscribe_token)}`;
    parts.push(`---\nYou get this because of your Epicenter notification settings. Stop these emails: ${link}`);
    headers["List-Unsubscribe"] = `<${link}>`;
  }
  return { to: row.to_email, subject: row.subject, text: parts.join("\n\n"), headers };
}

export type DeliverDeps = {
  claim: (limit: number) => Promise<OutboxRow[]>;
  mark: (id: string, result: { ok: boolean; provider: string; providerId?: string; error?: string }) => Promise<void>;
  provider: EmailProvider;
  appUrl: string;
  limit?: number;
};

/** Claims one batch, sends (or logs) each email and marks every row. Never throws for one bad email. */
export async function deliverOutbox({ claim, mark, provider, appUrl, limit = 50 }: DeliverDeps): Promise<{ claimed: number; delivered: number; failed: number }> {
  const rows = await claim(limit);
  let delivered = 0, failed = 0;
  for (const row of rows) {
    try {
      const { id } = await provider.send(composeEmail(row, appUrl));
      await mark(row.id, { ok: true, provider: provider.name, providerId: id });
      delivered++;
    } catch (err) {
      failed++;
      await mark(row.id, { ok: false, provider: provider.name, error: err instanceof Error ? err.message : String(err) });
    }
  }
  return { claimed: rows.length, delivered, failed };
}
