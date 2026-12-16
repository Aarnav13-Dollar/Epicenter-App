import { LifeBuoy } from "lucide-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle, cn } from "@epicenter/ui";
import { createClient } from "@/lib/supabase/server";

type Conv = { id: string; title: string; flag_level: "urgent" | "concern" | null; flagged_at: string | null; chat_messages: { id: string; role: string; kind: string; content: string; created_at: string }[] };

const fmt = (iso: string) => new Date(iso).toLocaleString("en-GB", { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit", timeZone: "Asia/Kolkata" });

// Stage 16, item 9. The counsellor-side view of Ask Epicenter: ONLY conversations
// flagged as safety cases. RLS returns nothing else to staff, so an ordinary chat
// can't appear here even without the filter below. Renders nothing when empty.
export async function SafetyChatsSlot({ studentId }: { studentId: string }) {
  const db = await createClient();
  const { data } = await db.from("chat_conversations")
    .select("id, title, flag_level, flagged_at, chat_messages(id, role, kind, content, created_at)")
    .eq("student_id", studentId).eq("flagged", true).order("flagged_at", { ascending: false }).limit(10);
  const convs = (data ?? []) as Conv[];
  if (!convs.length) return null;
  return (
    <Card data-testid="safety-chats" className="border-border-strong">
      <CardHeader>
        <CardTitle className="flex items-center gap-2"><LifeBuoy className="size-4" aria-hidden />Ask Epicenter: safety conversations</CardTitle>
        <CardDescription>
          A message here sounded like the student may need support, so they were pointed to you and a trusted adult and given the school&rsquo;s support contact. No AI replied. The student is told you can see these. Other chats stay private to them.
        </CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col gap-2">
        {convs.map((c) => {
          const msgs = [...c.chat_messages].sort((a, b) => a.created_at.localeCompare(b.created_at));
          return (
            <details key={c.id} className="group rounded-md border border-border-soft bg-surface-raised">
              <summary className="flex cursor-pointer list-none flex-wrap items-center gap-2 px-3 py-2.5 text-sm focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-yellow">
                <span className={cn("rounded-pill border px-2 py-0.5 text-[11px] font-bold uppercase tracking-wide", c.flag_level === "urgent" ? "border-overdue-border bg-overdue-bg text-overdue-ink" : "border-pending-border bg-pending-bg text-pending-ink")}>
                  {c.flag_level === "urgent" ? "Urgent" : "Concern"}
                </span>
                <span className="text-ink">{c.flagged_at ? `Flagged ${fmt(c.flagged_at)}` : "Flagged"}</span>
                <span className="ml-auto text-xs text-ink-secondary group-open:hidden">Show conversation</span>
                <span className="ml-auto hidden text-xs text-ink-secondary group-open:inline">Hide</span>
              </summary>
              <ol className="flex flex-col gap-2 border-t border-border-soft px-3 py-3">
                {msgs.map((m) => (
                  <li key={m.id} className="text-sm">
                    <span className={cn("mr-2 text-xs font-bold", m.kind === "safety" ? "text-overdue-ink" : "text-ink-secondary")}>{m.role === "student" ? (m.kind === "safety" ? "Student (flagged)" : "Student") : "Ask Epicenter"}</span>
                    <span className="whitespace-pre-wrap text-ink">{m.content}</span>
                  </li>
                ))}
              </ol>
            </details>
          );
        })}
      </CardContent>
    </Card>
  );
}
