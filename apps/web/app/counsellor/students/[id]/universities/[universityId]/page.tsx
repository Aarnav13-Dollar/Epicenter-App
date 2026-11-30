import { notFound } from "next/navigation";
import { loadUniversitiesPage } from "@/lib/universities-page";
import { UniversityDetail } from "@/components/universities/university-detail";
import { parseTab } from "@/lib/university-tabs";

export default async function CounsellorUniversityPage({ params, searchParams }: { searchParams: Promise<{ tab?: string }>; params: Promise<{ id: string; universityId: string }> }) {
  const { id, universityId } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(universityId)) notFound();
  const { universities: [u], run, listed, student } = await loadUniversitiesPage(id, "counsellor", universityId);
  if (!u) notFound();
  return <UniversityDetail student={student} initialTab={parseTab((await searchParams).tab)} u={u} result={run?.results.find((r) => r.universityId === universityId) ?? null} studentId={id} audience="counsellor" listed={listed.includes(u.name)} backHref={`/counsellor/students/${id}/universities`} />;
}
