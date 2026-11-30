// Sentry client-side initialization (browser), loaded once the page is idle so
// it is not part of any page's first load. Errors before that are kept and sent.
// DSN comes from a public environment variable, never hardcoded; if unset,
// Sentry is disabled and no-ops.
type SentryModule = typeof import("@sentry/nextjs");
const dsn = process.env.NEXT_PUBLIC_SENTRY_DSN;
let sentry: SentryModule | undefined;

if (dsn) {
  const early: unknown[] = [];
  const onError = (e: ErrorEvent) => early.push(e.error ?? e.message);
  const onRejection = (e: PromiseRejectionEvent) => early.push(e.reason);
  window.addEventListener("error", onError);
  window.addEventListener("unhandledrejection", onRejection);
  const load = () =>
    void import("@sentry/nextjs").then((S) => {
      S.init({ dsn, tracesSampleRate: 1, debug: false });
      sentry = S;
      window.removeEventListener("error", onError);
      window.removeEventListener("unhandledrejection", onRejection);
      early.forEach((e) => S.captureException(e));
    }).catch(() => undefined);
  const whenIdle = () => ("requestIdleCallback" in window ? window.requestIdleCallback(load, { timeout: 4000 }) : setTimeout(load, 1500));
  if (document.readyState === "complete") whenIdle();
  else window.addEventListener("load", whenIdle, { once: true });
}

// Capture App Router client-side navigation for tracing, once loaded.
export const onRouterTransitionStart: SentryModule["captureRouterTransitionStart"] = (...args) => sentry?.captureRouterTransitionStart(...args);
