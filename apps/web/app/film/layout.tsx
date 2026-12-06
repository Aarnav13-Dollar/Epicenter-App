import type { Metadata } from "next";
import { notFound } from "next/navigation";

// Launch film scenes. Dev-only: exists only in a build or dev server started with
// NEXT_PUBLIC_FILM_MODE=1 (inlined at build time), so a normal or production build 404s here.
// Not linked from any navigation, outside the auth middleware, and demo data only:
// scenes import fixed data from components/film/data and make no network or AI calls.
export const metadata: Metadata = { title: "Epicenter film", robots: { index: false, follow: false } };

export default function FilmLayout({ children }: { children: React.ReactNode }) {
  if (process.env.NEXT_PUBLIC_FILM_MODE !== "1") notFound();
  // Scenes are driven only by window.__seek / the preview clock: CSS transitions and keyframe
  // animations inside the canvas would run on wall time and make frames non-deterministic.
  // The dev server's error/issue badge (nextjs-portal) must never land in a rendered frame.
  return (<>
    <style>{"[data-film-canvas] *,[data-film-canvas] *::before,[data-film-canvas] *::after{transition:none!important;animation:none!important}html[data-film=alpha],html[data-film=alpha] body{background:transparent!important}nextjs-portal{display:none!important}"}</style>
    {children}
  </>);
}
