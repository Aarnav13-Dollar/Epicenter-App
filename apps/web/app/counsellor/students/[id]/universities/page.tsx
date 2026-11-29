import { loadUniversitiesPage } from "@/lib/universities-page";
import { UniversitiesBrowser } from "@/components/universities/universities-browser";

export default async function CounsellorUniversitiesTab({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { universities, run, listed } = await loadUniversitiesPage(id, "counsellor");
  return <UniversitiesBrowser universities={universities} studentId={id} audience="counsellor" initialRun={run} listed={listed} basePath={`/counsellor/students/${id}/universities`} />;
}
