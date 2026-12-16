import { redirect } from "next/navigation";
import { aiEnabled } from "@epicenter/ai";
import { getSessionUser } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { AskChat, type ChatTurn, type ConversationItem } from "@/components/ask/ask-chat";
import { DAILY_LIMIT } from "@/lib/ask/answers";

export const metadata = { title: "Ask Epicenter" };
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

// Stage 16, item 9. Conversations are read through the student's own
// RLS-scoped client, so only their own ever load here.
export default async function AskPage({ searchParams }: { searchParams: Promise<{ c?: string }> }) {
  const user = await getSessionUser();
  if (!user) redirect("/login");
  const db = await createClient();
  const { c } = await searchParams;
  const selected = c && UUID.test(c) ? c : null;

  const [{ data: convs }, { data: msgs }, { data: left }] = await Promise.all([
    db.from("chat_conversations").select("id, title, last_message_at").eq("student_id", user.id).order("last_message_at", { ascending: false }).limit(50),
    selected
      ? db.from("chat_messages").select("id, role, kind, content, sources, suggestions, ai_used, created_at").eq("conversation_id", selected).eq("student_id", user.id).order("created_at")
      : Promise.resolve({ data: [] as never[] }),
    db.rpc("chat_requests_left"),
  ]);
  const conversations: ConversationItem[] = (convs ?? []).map((x) => ({ id: x.id, title: x.title, at: x.last_message_at }));
  const found = selected && conversations.some((x) => x.id === selected) ? selected : null;
  const turns: ChatTurn[] = found
    ? ((msgs ?? []) as { id: string; role: "student" | "assistant"; kind: string; content: string; sources: ChatTurn["sources"]; suggestions: ChatTurn["suggestions"]; ai_used: boolean; created_at: string }[])
        .map((m) => ({ id: m.id, role: m.role, kind: m.kind as ChatTurn["kind"], content: m.content, sources: m.sources ?? [], suggestions: m.suggestions ?? [], aiUsed: m.ai_used, createdAt: m.created_at }))
    : [];

  return (
    <AskChat
      key={found ?? "new"}
      conversationId={found}
      conversations={conversations}
      initialTurns={turns}
      requestsLeft={typeof left === "number" ? left : DAILY_LIMIT}
      aiOn={aiEnabled("student_chat")}
    />
  );
}
