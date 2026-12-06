"use client";
// Dev aid (film mode only): the animated components at rest, beside the logo pack's own export,
// to prove the film draws the real mark. Not a clip; not in the registry.
import { EpicenterMark, Lockup } from "@/components/film/brand/mark";

export default function BrandCheck() {
  return (
    <main className="flex flex-col gap-10 bg-paper p-10">
      <div className="flex items-center gap-10">
        <figure><EpicenterMark size={360} /><figcaption className="text-xs">EpicenterMark (film)</figcaption></figure>
        <figure><EpicenterMark size={360} grow={0.5} /><figcaption className="text-xs">grow 0.5</figcaption></figure>
        <figure><EpicenterMark size={360} reveal={0.6} /><figcaption className="text-xs">reveal 0.6</figcaption></figure>
      </div>
      <Lockup h={300} highlight={1} />
      <Lockup h={300} />
    </main>
  );
}
