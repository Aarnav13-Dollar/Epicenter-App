"use client";
// 11-archive: Graduates Archive. Look: film-out/reference/counsellor-graduates-archive-aarnav-desktop.png,
// counsellor-graduates-aarnav-desktop.png. The list row and entry header are the archive pages'
// markup (app/counsellor/graduates/page.tsx, [id]/page.tsx) with the real StatusPill and Card.
// The archive holds one graduate today, Aarnav, so the film shows that one entry. The Graduate
// Brief doesn't exist yet: its pages are placeholders from data.ts (BRIEF_PAGES), easy to swap.
import { ChevronRight, Pencil } from "lucide-react";
import { Button, Card, StatusPill } from "@epicenter/ui";
import { FilmScene, PhoneSurface, framed, type Box } from "@/components/film/timeline";
import { Rings, press, useAnchor } from "@/components/film/fx";
import { EASE, lerp, prog, rise, tween } from "@/components/film/motion";
import { BRIEF_PAGES, GRAD, type BriefPage } from "./data";

export const DURATION = 4600;
const T = { head: 0, row: 350, tap: 1350, open: 1500, fan: 2250 };
const S = 1.9, W = 440;

export function ArchiveScene() { return <FilmScene duration={DURATION}>{(t) => <Frame t={t} />}</FilmScene>; }

function FrameInner({ t }: { t: number }) {
  const [rowRef, rowAt] = useAnchor<HTMLDivElement>({ t, at: T.tap });
  const open = prog(t, T.open, 650, EASE.inOut);
  // The entry slides up out of the archive like a file pulled from a drawer.
  const file = prog(t, T.row, 800, EASE.out);
  return (
    <PhoneSurface x={(1080 - W * S) / 2 - 40} y={200} scale={S} width={W}>
      <div className="relative px-2" style={{ height: 900 }}>
        {/* The archive list */}
        <div className="absolute inset-x-2 top-0 flex flex-col gap-6" style={{ opacity: 1 - open, transform: `translate3d(0, ${lerp(0, -60, open)}px, 0)`, filter: open > 0 && open < 1 ? `blur(${(open * 5).toFixed(2)}px)` : undefined }}>
          <div style={rise(t, T.head)}><h1 className="text-3xl font-bold tracking-tight text-ink">Graduates Archive</h1>
            <p className="mt-1 text-sm text-ink-secondary">Where past students went, and how they got there, kept for future students with their consent.</p></div>
          <div style={{ perspective: 900 }}>
            <div ref={rowRef} style={{ opacity: Math.min(1, file * 1.5), transform: `translate3d(0, ${lerp(120, 0, file)}px, 0) rotateX(${lerp(18, 0, file)}deg) scale(${press(t, T.tap)})`, transformOrigin: "50% 100%" }}>
              <Card className="p-0"><div className="grid grid-cols-[minmax(0,1fr)_auto_20px] items-center gap-x-4 gap-y-1 px-5 py-4">
                <span className="font-semibold text-ink">{GRAD.name}</span>
                <span className="row-span-2"><StatusPill status="complete" label="Consent recorded" /></span>
                <ChevronRight className="row-span-2 size-4 text-ink-tertiary" aria-hidden />
                <span className="text-sm text-ink-secondary">{GRAD.year} · {GRAD.course}, {GRAD.university}</span>
              </div></Card>
            </div>
          </div>
        </div>

        {/* The entry, opened */}
        {t >= T.open ? (
          <div className="absolute inset-x-2 top-0 flex flex-col gap-6" style={{ opacity: open, transform: `translate3d(0, ${lerp(50, 0, open)}px, 0)` }}>
            <div>
              <p className="text-sm text-ink-secondary">Graduates Archive</p>
              <h1 className="mt-1 text-3xl font-bold tracking-tight text-ink">{GRAD.name}</h1>
              <p className="mt-1 text-sm text-ink-secondary">Class of {GRAD.year} · {GRAD.course} · {GRAD.university}</p>
              <div className="mt-3 flex flex-wrap items-center gap-2"><StatusPill status="complete" label={GRAD.consent} /><Button size="sm" variant="tertiary" tabIndex={-1}><Pencil aria-hidden />Edit</Button></div>
            </div>
            <Fan t={t} />
          </div>
        ) : null}
      </div>
      {rowAt ? <Rings t={t} start={T.tap} x={rowAt.x} y={rowAt.y} maxR={90} /> : null}
    </PhoneSurface>
  );
}

/** The brief's pages fan out from a single stack. */
function Fan({ t }: { t: number }) {
  const p = prog(t, T.fan, 900, EASE.out);
  const n = BRIEF_PAGES.length;
  return (
    <div className="relative mx-auto mt-4 h-[380px] w-[250px]" style={{ opacity: prog(t, T.fan - 250, 300) }}>
      {BRIEF_PAGES.map((pg, i) => {
        const k = i - (n - 1) / 2; // -1, 0, 1
        const front = n - 1 - i; // cover on top
        return (
          <div key={i} className="absolute inset-0" style={{ zIndex: front, transform: `translate3d(${lerp(0, k * 68, p)}px, ${lerp(30, Math.abs(k) * 16, p) - tween(t, T.fan - 250, 500, 40, 0)}px, 0) rotate(${lerp(0, k * 7, p)}deg)`, transformOrigin: "50% 100%" }}>
            <Page pg={pg} cover={i === 0} />
          </div>
        );
      })}
    </div>
  );
}

function Page({ pg, cover }: { pg: BriefPage; cover: boolean }) {
  if (pg.kind === "image") {
    // eslint-disable-next-line @next/next/no-img-element -- local PDF page export, see data.ts
    return <img src={pg.src} alt="" className="size-full rounded-md border border-border-soft bg-surface-raised object-cover shadow-glass-float" />;
  }
  return (
    <div className="flex size-full flex-col rounded-md border border-border-soft bg-surface-raised p-5 shadow-glass-float">
      {cover ? <span aria-hidden className="mb-auto h-1.5 w-12 rounded-pill bg-yellow" /> : null}
      <p className={cover ? "text-2xl font-bold leading-tight tracking-tight text-ink" : "text-sm font-bold text-ink"}>{pg.heading}</p>
      {pg.sub ? <p className="mt-2 text-xs text-ink-secondary">{pg.sub}</p> : null}
      {cover ? <p className="mt-6 text-[10px] font-bold uppercase tracking-wide text-ink-tertiary">Epicenter Education</p> : (
        <div className="mt-3 flex flex-col gap-2" aria-hidden>{[92, 100, 84, 96, 70, 88, 60].map((w, j) => <span key={j} className="h-1.5 rounded-pill bg-surface-muted" style={{ width: `${w}%` }} />)}</div>
      )}
    </div>
  );
}

/** Content box in layout coordinates: centred and scaled to fill the frame (timeline.tsx Reframe). */
export const BOX: Box = { x0: 50, x1: 949, y0: 209, y1: 1334 };
export const Frame = framed(FrameInner, BOX);
