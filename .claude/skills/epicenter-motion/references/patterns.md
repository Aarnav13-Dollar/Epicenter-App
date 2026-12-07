# Epicenter motion: pattern snippets

Copy these; they use the shared helpers, so timings stay consistent across clips. All coordinates
inside a `PhoneSurface` are CSS px of the 390-wide phone UI; the surface scales them to the canvas.

## Contents
1. Scene skeleton and beats
2. Entrance, stagger, press
3. Epicenter rings on a tap
4. Highlighter sweep
5. Waveform → text
6. Fly-to-target along a curve
7. Depth cascade
8. Exploded layers
9. Count-up with a drawing ring or bar
10. Collapse / settle
11. Logo: build the mark, the lockup
12. Camera

## 1. Scene skeleton and beats

```tsx
"use client";
import { FilmScene, PhoneSurface } from "@/components/film/timeline";
import { DUR, EASE, prog, rise, tween } from "@/components/film/motion";

export const DURATION = 4500;                 // includes the ~500ms hold
const T = { enter: 0, tap: 1400, land: 2300, settle: 3300 };   // name every beat; tune here only

export function ExampleScene() { return <FilmScene duration={DURATION}>{(t) => <Frame t={t} />}</FilmScene>; }
function Frame({ t }: { t: number }) {
  return (
    <PhoneSurface x={64 - 24 * 2.2} y={tween(t, 0, 900, 260, 200, EASE.inOut)} scale={2.2}>
      <main className="flex flex-col gap-6 px-6">…real app markup…</main>
    </PhoneSurface>
  );
}
```

Page: `app/film/<id>/page.tsx` → `export default function Page() { return <ExampleScene />; }`.
Registry: `{ id: "<id>", beat: "<script beat>", hero: <ms in the hold> }`.

## 2. Entrance, stagger, press

```tsx
<div style={rise(t, T.enter + i * DUR.stagger)}>…</div>            // 24px up, fade, de-blur, 600ms
<div style={rise(t, 300, { y: 10, scale: 0.9, blur: 0 })}>…</div>   // a button popping in
<span style={{ transform: `scale(${press(t, T.tap)})` }}><Button …/></span>
```

## 3. Epicenter rings on a tap

Plain yellow rings, never the logo. Draw them in their own layer, at the end of the
`PhoneSurface`, so they survive the button fading. `useAnchor` measures the button's layout centre; `{ t, at }` freezes it at the tap.

```tsx
import { Rings, press, useAnchor } from "@/components/film/fx";
const [btnRef, btnAt] = useAnchor<HTMLSpanElement>({ t, at: T.tap });
…
<span ref={btnRef} className="inline-flex" style={{ transform: `scale(${press(t, T.tap)})` }}><Button …>Add to my plan</Button></span>
…
{btnAt ? <Rings t={t} start={T.tap} x={btnAt.x} y={btnAt.y} maxR={90} /> : null}
```

Don't add rings to things that aren't tapped (a badge appearing, a card landing); a scale/fade
entrance is enough there.

The logo `Burst` belongs to brand moments only. Full-frame wipe (`t-ripple`): `<Burst t={t} start={0} x={540} y={760} maxR={1400} count={3} gap={160} dur={1100} variant="mark" />`
followed by a paper (or yellow) disc scaling from the centre to cover the frame.

## 4. Highlighter sweep

```tsx
import { Highlight } from "@/components/film/fx";
<p className="text-lg">You have <Highlight t={t} start={2200}>big-city energy</Highlight> and …</p>
```
520ms `EASE.inOut`, yellow `#EDC001`, ink text on top. Mirrors the app's `bg-yellow` box headings
(Alumni Network title). Two or three phrases per shot.

## 5. Waveform → text

See `scenes/02-voice-notes/scene.tsx` (`Waveform`). The essentials:

```tsx
// Live: bar i, deterministic amplitude, frozen at the melt start.
const h0 = 4 + amp(i, Math.min(t, T.melt)) * 50;
// Melt: each bar flies to a segment of a real text line (widths measured once from the DOM).
const pm = prog(t, T.melt + i * 5, 480, EASE.inOut);
const x = lerp(x0, seg.x, pm), y = lerp(39, seg.y, pm), w = lerp(4, seg.w, pm), h = lerp(h0, 7, pm);
// background #000, opacity lerp(0.88, 0.1, pm): lands as a light skeleton bar, no colour jump.
// Then each text line wipes on over its skeleton, 75ms stagger, 340ms, EASE.draw:
style={{ clipPath: `inset(-2px ${(1 - w) * 100}% -2px -2px)` }}
```

## 6. Fly-to-target along a curve

```tsx
import { curve, motionBlur } from "@/components/film/motion";
const p = prog(t, T.fly, 850, EASE.inOut);
const from: [number, number] = [btnAt.x, btnAt.y], to: [number, number] = [slotAt.x, slotAt.y];
const ctrl: [number, number] = [(from[0] + to[0]) / 2 + 120, Math.min(from[1], to[1]) - 160];
const [x, y] = curve(p, from, ctrl, to);
const blur = motionBlur((tt) => curve(prog(tt, T.fly, 850, EASE.inOut), from, ctrl, to)[1], t, 2);
<div style={{ transform: `translate3d(${x}px, ${y}px, 0) scale(${lerp(1, 0.6, p)})`, filter: blur }}>…the item chip…</div>
```
Land with `press(t, T.fly + 850)` on the target (no rings: nothing was tapped).

## 7. Depth cascade

```tsx
import { depth } from "@/components/film/motion";
<div style={{ perspective: 1400 }}>{cards.map((c, i) => <div key={c.id} style={depth(t, T.cards + i * 70)}>…real card…</div>)}</div>
```

## 8. Exploded layers

```tsx
import { explodeLayer, explodeStage } from "@/components/film/motion";
const p = prog(t, T.assemble, 1200, EASE.inOut);   // 0 exploded → 1 assembled
<div style={{ perspective: 1600 }}><div style={explodeStage(p)}>
  {layers.map((L, i) => <div key={i} className="absolute inset-x-0" style={{ top: L.top, ...explodeLayer(p, i, layers.length) }}>{L.node}</div>)}
</div></div>
```
Start exploded and hold ~400ms so the layers read, then assemble.

## 9. Count-up with a drawing ring or bar

```tsx
import { countUp } from "@/components/film/motion";
const n = countUp(t, T.ring, 86, 1000);                     // EASE.draw
const p = prog(t, T.ring, 1000, EASE.draw);
<circle r={R} strokeDasharray={2 * Math.PI * R} strokeDashoffset={2 * Math.PI * R * (1 - p * 0.86)} />  // clockwise from 12: rotate(-90)
<span>{n}%</span>
```
Bars: `width: ${p * value}%`, same `p`. Numbers and graphics share one progress so they never drift.

## 10. Collapse / settle

```tsx
const pSettle = prog(t, T.settle, 620, EASE.out);       // fast start: no gap opens
const fadeOut = 1 - prog(t, T.settle - 120, 180);       // extra parts leave first
<Collapse p={1 - pSettle} o={fadeOut}>…helper text, buttons…</Collapse>   // see 02-voice-notes
```

## 11. Logo

```tsx
import { EpicenterMark, Lockup } from "@/components/film/brand/mark";
// Rays grow from the centre hole outward, swept clockwise:
<EpicenterMark size={640} grow={({ angle, layer }) => prog(t, 200 + angle * 500 + layer * 120, 600, EASE.out)} />
// Rays converging into place (the end card's "rings collapse into the logo"): grow 0→1 while size shrinks from 2400.
<Lockup h={180} word={prog(t, 1600, 500)} edu={prog(t, 1800, 500)} highlight={prog(t, 2100, 520, EASE.inOut)} />
```

## 12. Camera

Scale and translate the `PhoneSurface` (`x`, `y`, `scale`): a 2–3% push-in over a held moment,
700–900ms `EASE.inOut` pans to follow growing content. Fade and lift page chrome (topbar) out faster
than the content when the content needs the room. Never cut inside a scene; the edit cuts.


## Card transitions (scenes/card-cuts/scene.tsx)

All 420 ms (`TRANS`), `EASE.inOut`, landing (`inAt` / `outAt`) on a spoken word or music onset.

```ts
const pin = prog(t, ms(cut.inAt) - TRANS, TRANS, EASE.inOut);   // 0→1 into the card
const pout = prog(t, ms(cut.outAt) - TRANS, TRANS, EASE.inOut); // 0→1 back to the film

// The film underneath, leaving (expand / headline / burst):
{ opacity: 1 - pin, transform: `translate3d(0, ${-40 * pin}px, 0) scale(${1 + 0.05 * pin})`, filter: `blur(${6 * pin}px)` }
// …and returning ("rise"): from below and from depth
{ opacity: pout, transform: `translate3d(0, ${60 * (1 - pout)}px, 0) scale(${0.97 + 0.03 * pout})`, filter: `blur(${6 * (1 - pout)}px)` }

// expand: a UI card becomes the card's ground (fill ramps in so its content fades, not pops)
const r = lerpRect(cut.in.from, FULL, pin);
<div style={{ ...box(r), background: `rgba(253,253,253,${Math.min(1, pin * 2.5)})`,
  border: `1.5px solid rgba(0,0,0,${0.08 * (1 - pin)})`, boxShadow: `0 30px 80px rgba(0,0,0,${0.06 * (1 - pin)})` }} />

// headline: the card line starts scaled to the UI headline's rect and grows into place
const s0 = from.w / lay.text.w;
transform: `translate3d(${lerp(from.x - lay.text.x, 0, pin)}px, ${lerp(from.y + (from.h - lay.text.h * s0) / 2 - lay.text.y, 0, pin)}px, 0) scale(${lerp(s0, 1, pin)})`
opacity: prog(t, inStart, TRANS * 0.35) // crossfade with the UI headline

// yellow-to-highlight: full-frame yellow → the first highlight bar (measured from a hidden copy)
const r = lerpRect(FULL, { x: bar.x, y: bar.y, w: bar.h * 0.9, h: bar.h, r: 4 }, pin);

// burst: <BurstDisc> (white disc 0 → 2300 px, starts 15% in) under <BurstRays> (EpicenterMark 260 → 2600 px,
// grow 0.35 → 1, spin 0 → 16°, opacity sin(π·p))

// words: each rises as it's said; the highlighter sweeps word by word on the same timestamps
rise(t, ms(word.at) - 60, { dur: 450, y: 40, blur: 8 })
<Highlight t={t} start={ms(word.at)} dur={clamp(nextMarked.at - word.at, 220, 450)} inset="0.52em -0.34em 0.1em -0.08em" />
```
