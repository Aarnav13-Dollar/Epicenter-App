import Link from "next/link";
import { redirect } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { getSessionUser } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { nextYear } from "@/lib/academic-year";
import { YearRollover } from "@/components/counsellor/year-rollover";

// Stage 16, item 7: "Start new academic year". Admin and Head of Counselling only.
export default async function AcademicYearPage() {
  const user = await getSessionUser();
  if (user?.role !== "head_of_counselling" && user?.role !== "admin") redirect("/counsellor/dashboard");
  const db = await createClient();
  const { data: years } = await db.from("academic_years").select("id, label, start_date, end_date, is_current, closed_at").order("start_date", { ascending: false });
  const current = (years ?? []).find((y) => y.is_current);

  return (
    <div className="flex flex-col gap-6">
      <div>
        {user.role === "head_of_counselling" ? (
          <Link href="/counsellor/team" className="inline-flex items-center gap-1 text-sm text-ink-secondary hover:text-ink">
            <ArrowLeft className="size-4" aria-hidden /> Team
          </Link>
        ) : null}
        <h1 className="mt-1 text-3xl font-bold tracking-tight text-ink">Academic year</h1>
        <p className="mt-1 text-sm text-ink-secondary">One record per student for life, with one enrolment per school year.</p>
      </div>
      {current ? (
        <YearRollover current={current.label} suggested={nextYear(current)} />
      ) : (
        <p className="text-sm text-ink-secondary">No current academic year is set.</p>
      )}
      <section aria-labelledby="years-h" className="flex flex-col gap-2">
        <h2 id="years-h" className="text-lg font-bold text-ink">Years</h2>
        <ul className="flex flex-col divide-y divide-border-soft rounded-lg border border-border-soft bg-surface-raised">
          {(years ?? []).map((y) => (
            <li key={y.id} className="flex items-center justify-between px-4 py-3 text-sm text-ink">
              <span className="font-medium">{y.label}</span>
              <span className="text-ink-secondary">{y.is_current ? "Current" : y.closed_at ? "Closed" : "Upcoming"}</span>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
