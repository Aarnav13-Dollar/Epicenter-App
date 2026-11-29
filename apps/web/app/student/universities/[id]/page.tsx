import { notFound, redirect } from "next/navigation";
import { getSessionUser } from "@/lib/auth";
import { loadUniversitiesPage } from "@/lib/universities-page";
import { UniversityDetail } from "@/components/universities/university-detail";

export default async function StudentUniversityPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const user = await getSessionUser();
  if (!user) redirect("/login");
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const { universities: [u], run, listed } = await loadUniversitiesPage(user.id, "student", id);
  if (!u) notFound();
  return <UniversityDetail u={u} result={run?.results.find((r) => r.universityId === id) ?? null} studentId={user.id} audience="student" listed={listed.includes(u.name)} backHref="/student/universities" />;
}
