import { NextResponse, type NextRequest } from "next/server";
import * as Sentry from "@sentry/nextjs";
import { draftToNote, logAiAction, transcribeAndSummariseMeeting, transcribeDictation } from "@epicenter/ai";
import { createClient } from "@/lib/supabase/server";
import { MAX_AUDIO_BYTES, isAllowedAudioType } from "@/lib/voice";

export const runtime = "nodejs";
export const maxDuration = 300;

const fail = (error: string, status: number) => NextResponse.json({ error }, { status });

// Audio lives in this request's memory only: no Storage, no disk, no database.
export async function POST(req: NextRequest) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return fail("Please sign in again.", 401);
  const { data: me } = await supabase.from("users").select("role").eq("id", user.id).maybeSingle();
  const isStudent = me?.role === "student";
  if (!me || (me.role !== "counsellor" && me.role !== "head_of_counselling" && !isStudent)) return fail("Only counsellors and students can record meetings.", 403);

  const form = await req.formData().catch(() => null);
  const file = form?.get("audio");
  const studentId = String(form?.get("studentId") ?? "");
  const mode = form?.get("mode") === "dictate" ? "dictate" : "meeting";
  // A student records only their own meeting, never anyone else's, and has no dictation.
  if (isStudent && (studentId !== user.id || mode !== "meeting")) return fail("You can only record your own meetings.", 403);
  if (!(file instanceof File) || file.size === 0) return fail("No audio was received.", 400);
  if (file.size > MAX_AUDIO_BYTES) return fail("That recording is too long. Keep it under 45 minutes.", 413);
  if (!isAllowedAudioType(file.type)) return fail("That audio format isn't supported.", 415);
  if (mode === "meeting" && form?.get("consent") !== "true") return fail("Confirm everyone agreed to be recorded first.", 400);
  // RLS: only a student on this counsellor's caseload is visible.
  const { data: student } = await supabase.from("student_profiles").select("user_id").eq("user_id", studentId).maybeSingle();
  if (!student) return fail("This student isn't on your caseload.", 403);

  try {
    const audio = { base64: Buffer.from(await file.arrayBuffer()).toString("base64"), mimeType: file.type.split(";")[0] };
    let body: Record<string, unknown>;
    let logged: string;
    if (mode === "dictate") {
      const text = await transcribeDictation(audio);
      body = { text };
      logged = `dictation, ${text.length} characters`;
    } else {
      const draft = await transcribeAndSummariseMeeting(audio);
      body = { draft, note: draftToNote(draft) };
      // Counts only: the audit row must not become a copy of the conversation.
      logged = `draft: ${draft.decisions.length} decisions, ${draft.actionItems.length} tasks proposed, ${draft.sensitive.length} sensitive points`;
    }
    try {
      await logAiAction(supabase, { feature: "meeting_transcription", studentId, actorId: user.id, inputRef: mode, outputText: logged });
    } catch (err) {
      Sentry.captureException(err, { tags: { ai_feature: "meeting_transcription_log" } });
    }
    return NextResponse.json(body, { headers: { "Cache-Control": "no-store" } });
  } catch (err) {
    Sentry.captureException(err, { tags: { ai_feature: "meeting_transcription" } });
    return fail("We couldn't process the recording. It's still here, so you can try again.", 502);
  }
}
