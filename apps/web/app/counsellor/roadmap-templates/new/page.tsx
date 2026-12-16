import Link from "next/link";
import { redirect } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { getSessionUser } from "@/lib/auth";
import { TemplateEditor } from "@/components/counsellor/template-editor";

export default async function NewTemplatePage() {
  const user = await getSessionUser();
  if (user?.role !== "counsellor" && user?.role !== "head_of_counselling") redirect("/counsellor/dashboard");
  return (
    <div className="flex flex-col gap-6">
      <div>
        <Link href="/counsellor/roadmap-templates" className="inline-flex items-center gap-1 text-sm text-ink-secondary hover:text-ink"><ArrowLeft className="size-4" aria-hidden /> Roadmap templates</Link>
        <h1 className="mt-1 text-3xl font-bold tracking-tight text-ink">New template</h1>
      </div>
      <TemplateEditor editable />
    </div>
  );
}
