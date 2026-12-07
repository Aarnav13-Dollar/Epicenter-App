"use client";
// 08-alumni: Request mentoring. Look: film-out/reference/student-alumni-desktop.png,
// student-alumni-aarnav-desktop.png, student-alumni-request-dialog-phone.png, student-alumni-requested-*.png.
// Real components: AlumniCard and Avatar (components/alumni/alumni-card.tsx), Button. The profile hero
// is app/student/alumni/[id]'s markup; the request dialog is RequestMentoring's (the real one needs a
// live server action). The film keeps the real order: the request goes to the counsellor first.
import { ChevronLeft, HandHelping, Landmark, MapPin, School, Share } from "lucide-react";
import { Button, buttonVariants, cn } from "@epicenter/ui";
import { AlumniCard, Avatar, LinkedInGlyph } from "@/components/alumni/alumni-card";
import { FilmScene, PhoneSurface, framed, type Box } from "@/components/film/timeline";
import { Rings, press, useAnchor } from "@/components/film/fx";
import { EASE, lerp, prog, rise, tween, typed } from "@/components/film/motion";
import { AARNAV, GRID, PROFILE, REQUEST } from "./data";

export const DURATION = 5200;
const T = { grid: 0, push: 1200, expand: 1900, profile: 2050, tap: 2950, dialog: 3080, send: 3800, requested: 3950 };
const GRID_W = 760;

export function AlumniScene() { return <FilmScene duration={DURATION}>{(t) => <Frame t={t} />}</FilmScene>; }

function FrameInner({ t }: { t: number }) {
  const push = prog(t, T.push, 800, EASE.inOut);
  const expand = prog(t, T.expand, 450, EASE.inOut);
  return (
    <>
      {/* Directory grid, drifting, then the camera pushes in on Aarnav's card */}
      {expand < 1 ? (
        <PhoneSurface x={lerp(40, 60, push)} y={lerp(260 - t * 0.02, 240, push)} scale={lerp(1.13, 2.3, push)} width={GRID_W} style={{ opacity: 1 - expand, filter: expand > 0 ? `blur(${(expand * 6).toFixed(2)}px)` : undefined }}>
          <ul className="grid grid-cols-2 gap-5">
            {GRID.map((a, i) => (
              <li key={a.id} style={{ ...rise(t, T.grid + i * 80, { y: 40 + (i % 2) * 30, blur: 6 }), opacity: i === 0 ? 1 : Math.min(prog(t, T.grid + i * 80, 600) * 1.6, 1) * (1 - push * 0.85) }}>
                <div style={{ transform: `translate3d(0, ${(i % 2 ? -1 : 1) * Math.sin(t / 900 + i) * 6}px, 0)` }}><AlumniCard a={a} /></div>
              </li>
            ))}
          </ul>
        </PhoneSurface>
      ) : null}
      {t >= T.expand ? <Profile t={t} /> : null}
    </>
  );
}

function Profile({ t }: { t: number }) {
  const [btnRef, btnAt] = useAnchor<HTMLSpanElement>({ t, at: T.tap });
  const p = prog(t, T.expand, 650, EASE.out);
  const requested = t >= T.requested;
  const dialog = t >= T.dialog && t < T.requested + 200;
  const dOpen = Math.min(prog(t, T.dialog, 260), 1 - prog(t, T.send + 60, 220));
  const S = 1.95;
  return (
    <PhoneSurface x={64 - 24 * S} y={lerp(300, 260, p)} scale={lerp(S * 0.94, S, p)} style={{ opacity: Math.min(1, p * 1.6) }}>
      <div className="flex flex-col px-6">
        <header className="-mx-6 rounded-xl bg-[radial-gradient(60%_120%_at_85%_0%,rgba(237,192,1,.20),transparent_70%),linear-gradient(to_bottom,#F5F5F2,#FDFDFD)] px-6 pb-10 pt-5">
          <span className="inline-flex items-center gap-1 text-sm text-ink-secondary"><ChevronLeft className="size-4" aria-hidden />Back to Alumni Network</span>
          <div className="mt-7 flex flex-wrap items-center gap-6">
            <Avatar url={null} className="size-32 bg-glass-heavy shadow-glass" />
            <div className="min-w-0 flex-1 basis-60" style={rise(t, T.profile, { y: 14 })}>
              <h1 className="text-4xl font-bold tracking-tight text-ink">{AARNAV.full_name}</h1>
              <p className="mt-2 text-lg text-ink">{PROFILE.line}</p>
              <ul className="mt-2 flex flex-wrap gap-x-5 gap-y-1.5 text-sm text-ink-secondary">
                <li className="inline-flex items-center gap-1.5"><School className="size-4" aria-hidden />{PROFILE.school}</li>
                <li className="inline-flex items-center gap-1.5"><MapPin className="size-4" aria-hidden />{PROFILE.country}</li>
              </ul>
            </div>
          </div>
          <div className="mt-6 flex flex-wrap gap-2" style={rise(t, T.profile + 200, { y: 10, blur: 0 })}>
            <span ref={btnRef} className="inline-flex" style={{ transform: `scale(${press(t, T.tap)})` }}>
              <Button type="button" tabIndex={-1} disabled={requested}><HandHelping aria-hidden />{requested ? "Requested" : "Request mentoring"}</Button>
            </span>
            <span className={cn(buttonVariants({ variant: "tertiary" }))}><LinkedInGlyph />LinkedIn</span>
            <span className={cn(buttonVariants({ variant: "tertiary" }))}><Landmark aria-hidden />View university</span>
            <span className={cn(buttonVariants({ variant: "tertiary" }))}><Share aria-hidden />Share profile</span>
          </div>
        </header>
        <section className="mt-2" style={rise(t, T.profile + 350)}>
          <h2 className="mb-4 text-2xl font-bold tracking-tight text-ink">Overview</h2>
          <div className="rounded-lg border border-border-soft bg-surface-raised p-6 shadow-glass">
            <p className="text-lg leading-relaxed text-ink">{PROFILE.bio}</p>
            <h3 className="mt-6 text-sm font-semibold text-ink">Ask me about</h3>
            <ul className="mt-2 flex flex-wrap gap-2">{AARNAV.help_topics.map((x) => <li key={x} className="rounded-pill border border-border-soft bg-surface-subtle px-3 py-1.5 text-sm text-ink">{x}</li>)}</ul>
          </div>
        </section>
      </div>
      {btnAt ? <Rings t={t} start={T.tap} x={btnAt.x} y={btnAt.y} maxR={90} /> : null}

      {/* RequestMentoring's dialog, centred, briefly: the request goes to the counsellor first */}
      {/* Behind a modal the app dims the page (black, 40%); the white-only film uses a paper veil instead. */}
      {dialog ? <div className="absolute -inset-x-10 -top-40 h-[1400px]" style={{ background: "rgba(253,253,253,.82)", opacity: dOpen }} /> : null}
      {dialog ? (
        <div className="absolute inset-x-4 top-[200px]" style={{ opacity: dOpen, transform: `translate3d(0, ${lerp(16, 0, prog(t, T.dialog, 300))}px, 0) scale(${lerp(0.97, 1, prog(t, T.dialog, 300))})` }}>
          <div className="rounded-xl border border-black/[0.08] bg-glass-heavy p-6 shadow-glass-float">
            <h2 className="text-lg font-semibold text-ink">Ask Aarnav to mentor you</h2>
            <p className="mt-1 text-sm text-ink-secondary">Your counsellor reviews this and arranges any introduction. Your contact details aren&rsquo;t shared.</p>
            <div className="mt-4 flex flex-col gap-1.5 text-sm font-semibold text-ink">What would you like help with?
              <span className="rounded-md border border-border-strong bg-surface-raised px-3 py-2 text-sm font-normal">{REQUEST.topic}</span></div>
            <div className="mt-3 flex flex-col gap-1.5 text-sm font-semibold text-ink">Why Aarnav?
              <span className="min-h-[60px] rounded-md border border-border-strong bg-surface-raised px-3 py-2 text-sm font-normal">{typed(REQUEST.why, t, T.dialog + 150, 9)}</span></div>
            <div className="mt-4 flex justify-end gap-2">
              <Button type="button" variant="tertiary" tabIndex={-1}>Cancel</Button>
              <span className="inline-flex" style={{ transform: `scale(${press(t, T.send)})` }}><Button type="button" tabIndex={-1}>Send to counsellor</Button></span>
            </div>
          </div>
        </div>
      ) : null}
    </PhoneSurface>
  );
}

/** Content box in layout coordinates: centred and scaled to fill the frame (timeline.tsx Reframe). */
export const BOX: Box = { x0: 17, x1: 772, y0: 260, y1: 1820 };
export const Frame = framed(FrameInner, BOX);
