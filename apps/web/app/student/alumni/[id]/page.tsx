import Link from "next/link";
import { notFound } from "next/navigation";
import { BookOpen, ChevronLeft, GraduationCap, HandHelping, Landmark, MapPin, School, type LucideIcon } from "lucide-react";
import { Card, buttonVariants, cn } from "@epicenter/ui";
import { createClient } from "@/lib/supabase/server";
import { classLabel, loadAlumni, shortYear, type BuddyStatus } from "@/lib/alumni";
import { AlumniCard, Avatar, BUDDY_PILL, LinkedInGlyph, MentoringBadge } from "@/components/alumni/alumni-card";
import { RequestMentoring } from "@/components/alumni/request-mentoring";
import { ShareButton } from "@/components/universities/share-button";

// Same structure as the university detail page (UI Inspiration: University Detail Ref 1).
export default async function AlumniProfilePage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const supabase = await createClient();
  const [all, { data: req }] = await Promise.all([
    loadAlumni(supabase),
    supabase.from("buddy_requests").select("alumni_id, status").order("created_at"),
  ]);
  const a = all.find((x) => x.id === id);
  if (!a) notFound();
  const { data: uni } = a.university_id ? await supabase.from("university_profiles").select("university_id").eq("university_id", a.university_id).maybeSingle() : { data: null };
  const statuses = Object.fromEntries((req ?? []).map((r) => [r.alumni_id as string, r.status as BuddyStatus]));
  const status = statuses[a.id] ?? null;
  const peers = all.filter((x) => x.id !== a.id && x.university_name === a.university_name).slice(0, 3);
  const studying = a.class_year >= new Date().getFullYear();
  const glance: [LucideIcon, string, string][] = [
    [Landmark, "University", a.university_name], [BookOpen, "Course", a.course], [GraduationCap, "Class year", shortYear(a.class_year)],
    [School, "Indus graduation", String(a.indus_graduation_year)], [MapPin, "Country", a.country], [HandHelping, "Open to mentoring", a.open_to_mentoring ? "Yes" : "Not right now"],
  ];
  const h2 = "mb-4 text-2xl font-bold tracking-tight text-ink";
  return (
    <div className="flex flex-col">
      <header className="-mx-6 rounded-xl bg-[radial-gradient(60%_120%_at_85%_0%,rgba(237,192,1,.20),transparent_70%),linear-gradient(to_bottom,#F5F5F2,#FDFDFD)] px-6 pb-10 pt-5">
        <Link href="/student/alumni" className="inline-flex items-center gap-1 text-sm text-ink-secondary hover:text-ink focus-visible:outline focus-visible:outline-2 focus-visible:outline-yellow"><ChevronLeft className="size-4" aria-hidden />Back to Alumni Network</Link>
        <div className="mt-7 flex flex-wrap items-center gap-6">
          <Avatar url={a.avatar_url} className="size-32 bg-glass-heavy shadow-glass" />
          <div className="min-w-0 flex-1 basis-80">
            <div className="flex flex-wrap items-center gap-3"><h1 className="text-4xl font-bold tracking-tight text-ink">{a.full_name}</h1>{a.is_demo ? <span className="rounded-pill border border-border-strong bg-surface-muted px-2.5 py-1 text-xs text-ink-secondary">Demo profile</span> : null}</div>
            <p className="mt-2 text-lg text-ink">{a.university_name} · {a.course} · {classLabel(a.class_year)}</p>
            <ul className="mt-2 flex flex-wrap gap-x-5 gap-y-1.5 text-sm text-ink-secondary"><li className="inline-flex items-center gap-1.5"><School className="size-4" aria-hidden />Indus International School, Class of {a.indus_graduation_year}</li><li className="inline-flex items-center gap-1.5"><MapPin className="size-4" aria-hidden />{a.country}</li></ul>
          </div>
        </div>
        <div className="mt-6 flex flex-wrap gap-2">
          {a.open_to_mentoring ? <RequestMentoring id={a.id} name={a.full_name} topics={a.help_topics} initial={status} /> : null}
          {a.linkedin_url ? <a href={a.linkedin_url} target="_blank" rel="noopener noreferrer" className={cn(buttonVariants({ variant: "tertiary" }))}><LinkedInGlyph />LinkedIn<span className="sr-only">(opens in a new tab)</span></a> : null}
          {uni ? <Link href={`/student/universities/${a.university_id}`} className={cn(buttonVariants({ variant: "tertiary" }))}><Landmark aria-hidden />View university</Link> : null}
          <ShareButton label="Share profile" path={`/student/alumni/${a.id}`} />
        </div>
        {status === "declined" ? <p className="mt-3 text-sm text-ink-secondary">{BUDDY_PILL.declined[1]} last time. Speak to your counsellor, or ask again.</p> : null}
      </header>
      <div className="mt-2 grid gap-8 lg:grid-cols-[minmax(0,1fr)_290px]">
        <div className="flex min-w-0 flex-col gap-9">
          <section><h2 className={h2}>Overview</h2><Card className="flex flex-col gap-6">
            {a.bio ? <p className="text-lg leading-relaxed text-ink">{a.bio}</p> : null}
            {a.help_topics.length ? <div><h3 className="text-sm font-semibold text-ink">Ask me about</h3><ul className="mt-2 flex flex-wrap gap-2">{a.help_topics.map((t) => <li key={t} className="rounded-pill border border-border-soft bg-surface-subtle px-3 py-1.5 text-sm text-ink">{t}</li>)}</ul></div> : null}
            {a.current_position ? <div><h3 className="text-sm font-semibold text-ink">Now</h3><p className="mt-1 text-ink">{a.current_position}</p></div> : null}
            {a.open_to_mentoring ? <div><MentoringBadge /></div> : null}
          </Card></section>
          <section><h2 className={h2}>Education</h2><Card><ol className="flex flex-col">
            {[[School, "Indus International School", `Graduated ${a.indus_graduation_year}`], [GraduationCap, a.university_name, `${a.course}. ${studying ? `Graduating ${a.class_year}` : `Graduated ${a.class_year}`}`]].map(([I, t, d], i) => { const Icon = I as LucideIcon; return (
              <li key={t as string} className="relative flex gap-4 pb-8 last:pb-0">{i === 0 ? <span aria-hidden className="absolute left-5 top-10 h-[calc(100%-2.5rem)] w-0.5 bg-yellow" /> : null}<span aria-hidden className={cn("z-10 flex size-10 shrink-0 items-center justify-center rounded-full", i ? "bg-yellow text-ink" : "border border-border-strong bg-surface-raised text-ink")}><Icon className="size-5" /></span><div><p className="font-semibold text-ink">{t as string}</p><p className="text-sm text-ink-secondary">{d as string}</p></div></li>); })}
          </ol></Card></section>
          {peers.length ? <section><h2 className={h2}>More alumni at {a.university_name}</h2><ul className="grid gap-5 md:grid-cols-2 2xl:grid-cols-3" data-testid="more-alumni">{peers.map((p) => <li key={p.id}><AlumniCard a={p} status={statuses[p.id]} compact /></li>)}</ul></section> : null}
        </div>
        <aside><Card className="p-5"><h2 className="text-lg font-bold tracking-tight text-ink">At a glance</h2><ul className="mt-4 flex flex-col gap-3 text-sm">{glance.map(([Icon, l, v]) => <li key={l} className="flex gap-2.5"><Icon className="mt-0.5 size-4 shrink-0 text-ink-secondary" aria-hidden /><span className="text-ink-secondary">{l}: <strong className="text-ink">{v}</strong></span></li>)}</ul></Card></aside>
      </div>
    </div>
  );
}
