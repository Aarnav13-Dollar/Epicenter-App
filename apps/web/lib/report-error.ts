// Client components report through this, so the Sentry SDK is not part of any
// page's first load. Server code keeps importing @sentry/nextjs directly.
export function reportError(error: unknown, context?: { tags?: Record<string, string> }) {
  void import("@sentry/nextjs").then((S) => S.captureException(error, context)).catch(() => undefined);
}
