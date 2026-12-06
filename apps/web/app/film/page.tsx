import Link from "next/link";
import { SCENES } from "@/components/film/registry";

// Index of film scenes (dev-only, gated by app/film/layout.tsx).
export default function FilmIndex() {
  return (
    <main className="mx-auto flex max-w-xl flex-col gap-4 p-10">
      <h1 className="text-3xl font-bold tracking-tight">Launch film scenes</h1>
      <p className="text-sm text-ink-secondary">Add <code>?guides=1</code> for safe zones, <code>?t=2400</code> for one frame, <code>?alpha=1</code> for transparency.</p>
      <ul className="flex flex-col gap-2">
        {SCENES.map((s) => <li key={s.id}><Link className="font-semibold underline underline-offset-4" href={`/film/${s.id}`}>{s.id}</Link> <span className="text-sm text-ink-secondary">{s.beat}</span></li>)}
      </ul>
    </main>
  );
}
