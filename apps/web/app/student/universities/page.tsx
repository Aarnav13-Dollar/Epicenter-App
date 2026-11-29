import { redirect } from "next/navigation";
import { getSessionUser } from "@/lib/auth";
import { loadUniversitiesPage } from "@/lib/universities-page";
import { UniversitiesBrowser } from "@/components/universities/universities-browser";

export default async function StudentUniversitiesPage() {
  const user = await getSessionUser();
  if (!user) redirect("/login");
  const { universities, run, listed } = await loadUniversitiesPage(user.id, "student");
  return <UniversitiesBrowser universities={universities} studentId={user.id} audience="student" initialRun={run} listed={listed} basePath="/student/universities" />;
}
