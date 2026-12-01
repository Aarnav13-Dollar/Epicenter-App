import { withSentryConfig } from "@sentry/nextjs";

/** @type {import('next').NextConfig} */
const nextConfig = {
  // A production build must never share a folder with a running `next dev`: each
  // overwrites the other. `pnpm demo` and the tests set this.
  distDir: process.env.NEXT_DIST_DIR || ".next",
  reactStrictMode: true,
  // The dev badge covers the sidebar and matches "Next" in tests.
  devIndicators: false,
  // Import only the components a page uses, not the whole library.
  experimental: { optimizePackageImports: ["@epicenter/ui"] },
  poweredByHeader: false,
  // The Profile Plan PDF is drawn in-process from the local Satoshi files.
  serverExternalPackages: ["pdfkit"],
  outputFileTracingIncludes: { "/api/profile-plan/[studentId]": ["./app/fonts/pdf/*.ttf"] },
  // Transpile shared workspace packages.
  transpilePackages: ["@epicenter/ui"],
};

// Sentry build-time config. org/project identify the Sentry project created
// during setup; the DSN and the source-map upload auth token are read from
// environment variables (SENTRY_AUTH_TOKEN), never hardcoded. Source-map upload
// is skipped automatically when no auth token is present.
export default withSentryConfig(nextConfig, {
  org: "epicenter-architecture",
  project: "javascript-nextjs",
  sentryUrl: "https://de.sentry.io/",
  authToken: process.env.SENTRY_AUTH_TOKEN,
  silent: !process.env.CI,
  // Upload a larger set of source maps for readable stack traces.
  widenClientFileUpload: true,
  // Avoid ad-blockers dropping Sentry requests by routing them through the app.
  tunnelRoute: "/monitoring",
});
