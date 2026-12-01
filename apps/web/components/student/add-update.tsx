"use client";

import { useEarlyText } from "@/lib/use-early-text";
import dynamic from "next/dynamic";
import { useEffect, useState } from "react";
import { useSafeActionState } from "@/lib/use-safe-action-state";
import { Sparkles } from "lucide-react";
import { Button, Card } from "@epicenter/ui";
import {
  addStudentUpdate,
  cleanUpStudentUpdate,
  type UpdateState,
  type CleanUpState,
} from "@/lib/actions/student-notes";

const initialSave: UpdateState = {};
const initialClean: CleanUpState = {};

const VoiceRecorder = dynamic(() => import("@/components/counsellor/voice-recorder").then((m) => m.VoiceRecorder), { loading: () => <div className="min-h-[34px]" /> });

export function AddUpdate({ studentId }: { studentId: string }) {
  // Unsaved until the student presses Share. Sensitive points stay out of the note.
  const [consentAt, setConsentAt] = useState<string | null>(null); const [recorded, setRecorded] = useState(false); const [left, setLeft] = useState<string[]>([]);
  const [text, setText] = useState(""); const early = useEarlyText<HTMLTextAreaElement>(setText);
  const [aiCleaned, setAiCleaned] = useState(false);
  const [rawOriginal, setRawOriginal] = useState("");

  const [saveState, saveAction, saving] = useSafeActionState(
    addStudentUpdate,
    initialSave,
  );
  const [cleanState, cleanAction, cleaning] = useSafeActionState(
    cleanUpStudentUpdate,
    initialClean,
  );

  useEffect(() => {
    if (saveState.savedId) {
      setText("");
      setAiCleaned(false);
      setRawOriginal("");
      setConsentAt(null); setRecorded(false); setLeft([]);
    }
  }, [saveState.savedId]);

  useEffect(() => {
    if (cleanState.at && cleanState.cleaned) {
      setText(cleanState.cleaned);
      setAiCleaned(true);
    }
  }, [cleanState.at, cleanState.cleaned]);

  return (
    <Card>
      <div className="flex flex-col gap-3">
        <label htmlFor="update-text" className="text-sm font-semibold text-ink">
          Add an update
        </label>

        <div className="flex flex-col gap-1.5"><VoiceRecorder who="student" studentId={studentId} consentAt={consentAt} onConsent={setConsentAt} onDraft={(d, note) => { setRawOriginal(text); setText((t) => (t.trim() ? `${t.trim()}\n\n${note}` : note)); setAiCleaned(true); setRecorded(true); setLeft(d.sensitive); }} />
          <p className="text-xs text-ink-secondary">In a meeting with your counsellor? Record it and get a draft note. Once you share it, you both see it.</p></div>

        {aiCleaned ? (
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-border-soft bg-surface-muted px-3 py-2">
            <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-ink">
              <Sparkles className="size-3.5" aria-hidden />
              {recorded ? "AI draft from your meeting. Check it and edit it, then share." : "AI-tidied draft. Check it still sounds like you, then share."}
            </span>
            <button
              type="button"
              onClick={() => {
                setText(rawOriginal);
                setAiCleaned(false);
              }}
              className="text-xs font-semibold text-ink-secondary underline hover:text-ink"
            >
              Revert to what I wrote
            </button>
          </div>
        ) : null}

        <textarea
          id="update-text"
          ref={early} value={text}
          onChange={(e) => setText(e.target.value)}
          rows={3}
          placeholder="Share progress or a question with your counsellor…"
          className="w-full resize-y rounded-md border border-border-strong bg-surface-raised px-3 py-2 text-sm text-ink outline-none focus-visible:ring-2 focus-visible:ring-yellow"
        />

        {left.length ? <div className="rounded-md border border-border-soft bg-surface-subtle p-3 text-sm"><p className="font-semibold text-ink">Left out because it is personal</p><ul className="mt-1 list-disc pl-5 text-ink-secondary">{left.map((x) => <li key={x}>{x}</li>)}</ul><p className="mt-1 text-xs text-ink-secondary">This list isn&rsquo;t saved. Add a point yourself only if you want it in the note.</p></div> : null}

        <div className="flex items-center gap-2">
          <form action={cleanAction}>
            <input type="hidden" name="text" value={text} />
            <Button
              type="submit"
              variant="tertiary"
              size="sm"
              disabled={cleaning || !text.trim()}
              onClick={() => setRawOriginal(text)}
            >
              <Sparkles className="size-4" aria-hidden />
              {cleaning ? "Tidying your update…" : "Clean up with AI"}
            </Button>
          </form>

          <form action={saveAction}>
            <input type="hidden" name="text" value={text} />
            <input
              type="hidden"
              name="ai_cleaned"
              value={aiCleaned ? "true" : "false"}
            />
            {recorded && consentAt ? <input type="hidden" name="recording_consent_at" value={consentAt} /> : null}
            <input type="hidden" name="raw_text" value={rawOriginal || text} />
            <Button type="submit" size="sm" disabled={saving || !text.trim()}>
              {saving ? "Sharing…" : "Share update"}
            </Button>
          </form>
        </div>

        {cleanState.error ? (
          <p role="alert" className="text-sm text-error-ink">
            {cleanState.error}
          </p>
        ) : null}
        {saveState.error ? (
          <p role="alert" className="text-sm text-error-ink">
            {saveState.error}
          </p>
        ) : null}
      </div>
    </Card>
  );
}
