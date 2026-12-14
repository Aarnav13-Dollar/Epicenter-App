import Link from "next/link";
import { notFound } from "next/navigation";
import { ChevronLeft, Download, ExternalLink } from "lucide-react";
import { Card, StatusPill, buttonVariants } from "@epicenter/ui";
import { createClient } from "@/lib/supabase/server";
import { briefFileName, canEmbed, displayName, GRAD_COLUMNS, type Graduate } from "@/lib/graduates";
import { GraduateForm } from "@/components/counsellor/graduate-form";
import { GraduateRecordView } from "@/components/counsellor/graduate-record";
import { fmtDate } from "@/lib/opportunity-view";

export default async function GraduatePage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/.test(id)) notFound();
  const db = await createClient(); const { data } = await db.from("graduates").select(GRAD_COLUMNS).eq("id", id).maybeSingle();
  if (!data) notFound();
  const g = data as Graduate;
  // A stored brief downloads through a short-lived signed link; storage RLS still decides (staff of the school, consent on record).
  const signed = g.brief_path ? (await db.storage.from("graduate-briefs").createSignedUrl(g.brief_path, 3600, { download: briefFileName(g) })).data?.signedUrl ?? null : null;
  const url = signed ? null : g.brief_url; const embed = canEmbed(g.brief_url); const hasRecord = Object.keys(g.record ?? {}).length > 0;
  return (
    <div className="flex flex-col gap-6">
      <div><Link href="/counsellor/graduates" className="inline-flex items-center gap-1 text-sm text-ink-secondary hover:text-ink"><ChevronLeft className="size-4" aria-hidden />Graduates Archive</Link>
        <div className="mt-2 flex flex-wrap items-end justify-between gap-3"><div><h1 className="text-3xl font-bold tracking-tight text-ink">{displayName(g)}</h1><p className="mt-1 text-sm text-ink-secondary">{[`Class of ${g.graduation_year}`, g.course, g.university].filter(Boolean).join(" · ")}</p>{g.intended_path ? <p className="mt-1 text-sm text-ink">{g.intended_path}</p> : null}</div>
          <div className="flex flex-wrap items-center gap-3"><StatusPill status={g.consent_given ? "complete" : "pending"} label={g.consent_given ? `Consent recorded ${fmtDate(g.consent_on!)}` : "No consent yet"} /><GraduateForm key={JSON.stringify(g)} g={g} />{signed ? <a href={signed} download={briefFileName(g)} className={buttonVariants({ size: "sm" })}><Download aria-hidden />Download Graduate Brief (PDF)</a> : null}{url ? <a href={url} target="_blank" rel="noreferrer" className={buttonVariants({ size: "sm" })}><ExternalLink aria-hidden />Open brief</a> : null}</div></div></div>
      {url ? embed ? <iframe title={`Graduate Brief, ${displayName(g)}`} src={url} sandbox="allow-scripts allow-popups" referrerPolicy="no-referrer" className="h-[80vh] w-full rounded-lg border border-border-soft bg-surface-raised" /> : <Card><p className="text-sm text-ink-secondary">This brief is a web page. Open it in its own tab.</p></Card>
          : signed || hasRecord ? null : <Card className="py-12 text-center"><h2 className="text-xl font-bold text-ink">No Graduate Brief yet</h2><p className="mx-auto mt-2 max-w-md text-sm text-ink-secondary">{g.consent_given ? "Add a PDF or a link with Edit." : "Record their consent first, then add a PDF or a link."}</p></Card>}
      {hasRecord ? <GraduateRecordView r={g.record} /> : null}
    </div>
  );
}
