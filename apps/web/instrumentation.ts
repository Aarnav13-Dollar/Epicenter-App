// Next.js instrumentation hook. Loads the correct Sentry config per runtime and
// forwards nested React Server Component errors to Sentry (App Router).
import * as Sentry from "@sentry/nextjs";

export async function register() {
  if (process.env.NEXT_RUNTIME === "nodejs") {
    await import("./sentry.server.config");
    if (process.env.EPICENTER_QUERY_LOG) (await import("./lib/query-log")).installQueryLog(process.env.EPICENTER_QUERY_LOG);
  }
  if (process.env.NEXT_RUNTIME === "edge") {
    await import("./sentry.edge.config");
  }
}

export const onRequestError = Sentry.captureRequestError;
