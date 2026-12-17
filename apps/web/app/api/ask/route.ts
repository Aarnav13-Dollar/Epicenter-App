import { type NextRequest } from "next/server";
import * as Sentry from "@sentry/nextjs";
import { aiEnabled, detectSafety, logAiAction, wordAnswer, type ChatAnswer } from "@epicenter/ai";
import { getSessionUser } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { askData } from "@/lib/ask/data";
import { composeAnswer, titleFor } from "@/lib/ask/respond";
import { limitAnswer } from "@/lib/ask/answers";
import { chunksOf, type AskEvent } from "@/lib/ask/stream";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
const json = (body: unknown, status: number) => Response.json(body, { status, headers: { "Cache-Control": "no-store" } });

// Demis (the student chat, Stage 16 item 9; first built as "Ask Epicenter"). A route handler, not a server action: it streams, and Next runs a
// page's actions one at a time (a slow answer would hold up every other click).
// Every read and write goes through the student's own RLS-scoped client.
export async function POST(req: NextRequest) {
  const user = await getSessionUser();
  if (!user) return json({ error: "Sign in first." }, 401);
  if (user.role !== "student") return json({ error: "Demis is for students." }, 403);

  const body = (await req.json().catch(() => ({}))) as { message?: unknown; conversationId?: unknown };
  const raw = typeof body.message === "string" ? body.message.replace(/\s+$/g, "").trim() : "";
  // Safety runs first, on every message (follow-ups included), before any other
  // check: a long distress message is answered, not refused for its length, and
  // is never rate-limited. Only its first 1,000 characters are stored.
  const safety = raw ? detectSafety(raw) : null;
  if (!raw || (raw.length > 1000 && !safety)) return json({ error: "Write a question of up to 1,000 characters." }, 400);
  const message = raw.slice(0, 1000);
  const wantedId = typeof body.conversationId === "string" && UUID.test(body.conversationId) ? body.conversationId : null;

  const db = await createClient();

  // The database enforces the limit (trigger); this early check only avoids
  // opening an empty conversation. Safety messages are never limited.
  if (!safety) {
    const { data: left } = await db.rpc("chat_requests_left");
    if (typeof left === "number" && left <= 0) return stream(null, limitAnswer(), null, 0);
  }

  let conversation: { id: string; title: string; isNew: boolean };
  if (wantedId) {
    const { data } = await db.from("chat_conversations").select("id, title").eq("id", wantedId).eq("student_id", user.id).maybeSingle();
    if (!data) return json({ error: "That conversation wasn't found." }, 404);
    conversation = { id: data.id, title: data.title, isNew: false };
  } else {
    const title = titleFor(message, safety);
    const { data, error } = await db.from("chat_conversations").insert({ student_id: user.id, title }).select("id").single();
    if (error || !data) return json({ error: "Couldn't start a conversation. Please try again." }, 500);
    conversation = { id: data.id, title, isNew: true };
  }

  const { data: asked, error: askErr } = await db.from("chat_messages")
    .insert({ conversation_id: conversation.id, student_id: user.id, role: "student", kind: safety ? "safety" : "question", safety_level: safety, content: message })
    .select("id").single();
  if (askErr || !asked) {
    if (askErr?.message.includes("CHAT_DAILY_LIMIT")) return stream(conversation, limitAnswer(), null, 0);
    return json({ error: "Couldn't send that. Please try again." }, 500);
  }

  let answer: ChatAnswer;
  try {
    answer = (await composeAnswer(raw, askData(db, user.id))).answer;
  } catch (err) {
    Sentry.captureException(err);
    answer = { kind: "not_found", text: "Something went wrong while reading your records, so I can't answer that right now. Please try again in a moment.", sources: [], suggestions: [], records: [] };
  }

  // Gemini only rewords an answer built from records, never a safety reply,
  // refusal or "not found". Any failed check keeps the templated answer.
  let aiUsed = false;
  if (!safety && (answer.kind === "answer" || answer.kind === "help") && answer.records.length && aiEnabled("student_chat")) {
    try {
      const worded = await wordAnswer(message, answer);
      await logAiAction(db, { feature: "student_chat", studentId: user.id, actorId: user.id, inputRef: `chat_message:${asked.id}`, outputText: "text" in worded ? worded.text : `[rejected: ${worded.rejected}]` });
      if ("text" in worded) { answer = { ...answer, text: worded.text }; aiUsed = true; }
    } catch (err) {
      Sentry.captureException(err);
    }
  }

  const { data: saved } = await db.from("chat_messages")
    .insert({ conversation_id: conversation.id, student_id: user.id, role: "assistant", kind: answer.kind, content: answer.text, sources: answer.sources, suggestions: answer.suggestions, ai_used: aiUsed })
    .select("id, created_at").single();
  const { data: left } = await db.rpc("chat_requests_left");
  return stream(conversation, answer, saved ? { id: saved.id, created_at: saved.created_at, aiUsed } : null, typeof left === "number" ? left : null);
}

function stream(conversation: { id: string; title: string; isNew: boolean } | null, answer: ChatAnswer, saved: { id: string; created_at: string; aiUsed: boolean } | null, requestsLeft: number | null): Response {
  const enc = new TextEncoder();
  const body = new ReadableStream<Uint8Array>({
    async start(controller) {
      const send = (e: AskEvent) => controller.enqueue(enc.encode(`${JSON.stringify(e)}\n`));
      send({ t: "meta", conversation });
      // The answer is checked in full before any of it is shown, then streamed out.
      for (const chunk of chunksOf(answer.text)) {
        send({ t: "delta", text: chunk });
        await new Promise((r) => setTimeout(r, 14));
      }
      send({ t: "done", message: { id: saved?.id ?? null, kind: answer.kind, content: answer.text, sources: answer.sources, suggestions: answer.suggestions, aiUsed: saved?.aiUsed ?? false, createdAt: saved?.created_at ?? new Date().toISOString() }, requestsLeft });
      controller.close();
    },
  });
  return new Response(body, { headers: { "Content-Type": "application/x-ndjson; charset=utf-8", "Cache-Control": "no-store", "X-Content-Type-Options": "nosniff" } });
}
