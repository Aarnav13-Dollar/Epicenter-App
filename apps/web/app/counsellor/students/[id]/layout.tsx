import { Suspense, type ReactNode } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ChevronLeft } from "lucide-react";
import { Skeleton } from "@epicenter/ui";
import { createClient } from "@/lib/supabase/server";
import { StudentTabs } from "@/components/counsellor/student-tabs";

// Student workspace shell (UC1 Screens 3–5, 8): header + tab nav. RLS gates
// access: a counsellor not assigned to this student gets a 404 (queries return
// nothing), and every tab's own queries return nothing either. The header
// streams, so the tabs and the page skeleton appear at once.
async function Heading({ id }: { id: string }) {
  const supabase = await createClient();
  const [{ data: userRow }, { data: profile }] = await Promise.all([
    supabase.from("users").select("full_name, email").eq("id", id).maybeSingle(),
    supabase.from("student_profiles").select("grade, intended_major").eq("user_id", id).maybeSingle(),
  ]);
  if (!userRow && !profile) notFound();
  const name = userRow?.full_name ?? userRow?.email ?? "Student";
  const sub = [profile?.grade ? `Grade ${profile.grade}` : null, profile?.intended_major ?? null].filter(Boolean).join(" · ");
  return (
    <>
      <h1 className="mt-2 text-3xl font-bold tracking-tight text-ink">{name}</h1>
      <p className="mt-1 min-h-5 text-sm text-ink-secondary">{sub}</p>
    </>
  );
}

export default async function StudentWorkspaceLayout({ children, params }: { children: ReactNode; params: Promise<{ id: string }> }) {
  const { id } = await params;
  return (
    <div className="flex flex-col gap-6">
      <div>
        <Link href="/counsellor/students" className="inline-flex items-center gap-1 text-sm text-ink-secondary transition-colors hover:text-ink">
          <ChevronLeft className="size-4" aria-hidden />
          Students
        </Link>
        {/* Same height as the real heading: 36px title, 20px line. */}
        <Suspense fallback={<><Skeleton className="mt-2 h-9 w-64" /><Skeleton className="mt-1 h-5 w-40" /></>}>
          <Heading id={id} />
        </Suspense>
      </div>

      <StudentTabs studentId={id} />

      <div>{children}</div>
    </div>
  );
}
