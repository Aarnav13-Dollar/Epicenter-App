import { Compass } from "lucide-react";
import { Card, StatusPill } from "@epicenter/ui";
import { createClient } from "@/lib/supabase/server";
import { loadAssessments, loadAttempts } from "@/lib/assessments";
import { latestCompass, latestRelease } from "@/lib/compass";
import { BuildCompassButton, ReleaseCompassDialog } from "@/components/compass/compass-review";
import { Portrait } from "@/components/compass/portrait";
import { CompassView, InterestBars, ReasoningCounts } from "@/components/compass/compass-view";

const day = (iso: string) => new Date(iso).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });

export default async function CounsellorCompassPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const db = await createClient();
  const [tests, attempts, compass, release] = await Promise.all([loadAssessments(db), loadAttempts(db, id), latestCompass(db, id), latestRelease(db, id)]);
  const complete = attempts.filter((a) => a.status === "complete");
  const newer = compass && complete.some((a) => a.completed_at! > compass.created_at);
  const released = compass && release?.version === compass.version;
  return (
    <div className="flex flex-col gap-4">
      <Card className="flex flex-wrap items-center justify-between gap-4 p-5">
        <ul className="flex flex-wrap gap-2">{tests.map((t) => { const c = complete.find((a) => a.assessment_id === t.id); const o = attempts.find((a) => a.assessment_id === t.id && a.status === "in_progress");
          return <li key={t.id}><StatusPill status={c ? "complete" : o ? "pending" : "neutral"} label={`${t.title}: ${c ? day(c.completed_at!) : o ? "in progress" : "not taken"}`} /></li>; })}</ul>
        {compass ? <div className="flex flex-wrap items-center gap-2">
          <StatusPill status={released ? "complete" : "pending"} label={released ? `Released ${day(release!.released_at)}` : "Not shared yet"} />
          <BuildCompassButton studentId={id} again />{released ? null : <ReleaseCompassDialog key={compass.version} studentId={id} version={compass.version} draft={compass.student_draft} />}
        </div> : null}
      </Card>
      {newer ? <p className="text-sm text-ink-secondary">There are newer results since this Compass was built. Rebuild to include them.</p> : null}
      {compass ? <>
        <p className="text-sm text-ink-secondary">Version {compass.version}, built {day(compass.created_at)}. This view may draw on counsellor-only notes. The student sees only the version you release.</p>
        {compass.counsellor_content.portrait?.length ? <Portrait third sentences={compass.counsellor_content.portrait} evidence={compass.evidence.evidence} title="Who they are" sub="What they told us, what their answers suggest, and how that compares with what they're aiming for." /> : compass.evidence.portrait ? null : <p className="text-sm text-ink-secondary">Built before the &ldquo;who they are&rdquo; description existed. Rebuild to add it.</p>}
        <div className="grid items-start gap-4 md:grid-cols-2"><InterestBars facts={compass.evidence} /><ReasoningCounts facts={compass.evidence} /></div>
        <CompassView content={compass.counsellor_content} evidence={compass.evidence.evidence} />
      </> : <Card className="flex flex-col items-center gap-3 py-10 text-center"><span className="grid size-12 place-items-center rounded-lg bg-surface-muted"><Compass aria-hidden /></span>
        {complete.length ? <><h2 className="text-xl font-bold text-ink">Results are in</h2><p className="max-w-md text-sm text-ink-secondary">Build the Compass to see strengths, gaps and bridges, and conversation starters. Nothing reaches the student until you release it.</p><BuildCompassButton studentId={id} /></>
          : <><h2 className="text-xl font-bold text-ink">No assessments yet</h2><p className="max-w-md text-sm text-ink-secondary">Once the student finishes one from their Assessments page, you can build their Compass here.</p></>}</Card>}
    </div>
  );
}
