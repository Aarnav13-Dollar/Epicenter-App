// Dev-only: serves the brand logo files from brand/logo unchanged, so film scenes import the real
// SVG (never a redraw). Same gate as the /film pages: 404 unless NEXT_PUBLIC_FILM_MODE=1.
import { readFile } from "node:fs/promises";
import { join } from "node:path";

const FILES = new Set(["epicenter-mark.svg"]);

export async function GET(_req: Request, { params }: { params: Promise<{ name: string }> }) {
  const { name } = await params;
  if (process.env.NEXT_PUBLIC_FILM_MODE !== "1" || !FILES.has(name)) return new Response("Not found", { status: 404 });
  const svg = await readFile(join(process.cwd(), "../../brand/logo", name));
  return new Response(svg, { headers: { "content-type": "image/svg+xml", "cache-control": "no-store" } });
}
