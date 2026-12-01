"use client";

import { useEarlyText } from "@/lib/use-early-text";
import { useEffect, useState } from "react";
import { useSafeActionState } from "@/lib/use-safe-action-state";
import { useRouter } from "next/navigation";
import { Eye, Lock, Sparkles, Users } from "lucide-react";
import { AiBadge, Button, Card, cn } from "@epicenter/ui";
import {
  createNote,
  cleanUpMeetingNote,
  type NoteState,
  type CleanUpState,
} from "@/lib/actions/notes";
import type { MeetingDraft } from "@epicenter/ai";
import dynamic from "next/dynamic";
import { defaultVisibility } from "@/lib/voice";

const VoiceRecorder = dynamic(() => import("@/components/counsellor/voice-recorder").then((m) => m.VoiceRecorder));

const initialSave: NoteState = {};
const initialClean: CleanUpState = {};

export function NoteComposer({ studentId }: { studentId: string }) {
  const [text, setText] = useState(""); const early = useEarlyText<HTMLTextAreaElement>(setText);
  const [visibility, setVisibility] = useState<"shared" | "private" | "family">("shared");
  // Draft-then-approve state: `aiCleaned` marks the current text as an AI draft;
  // `rawOriginal` preserves what the counsellor typed (audit trail per §1.1).
  const [aiCleaned, setAiCleaned] = useState(false);
  const [rawOriginal, setRawOriginal] = useState("");
  // UC9 Screen 6: also log a calendar event (and push to Google if connected).
  const [alsoAddToGoogle, setAlsoAddToGoogle] = useState(false);

  // Voice notes: all of this is unsaved until the counsellor presses Save note.
  const [draft, setDraft] = useState<MeetingDraft | null>(null);
  const [ticked, setTicked] = useState<number[]>([]);
  const [consentAt, setConsentAt] = useState<string | null>(null);
  const [usedRecording, setUsedRecording] = useState(false);

  // Plain state rather than useActionState, which can stay pending forever
  // after a revalidating action in production builds.
  const [saveState, setSaveState] = useState<NoteState>(initialSave);
  const [saving, setSaving] = useState(false);
  const router = useRouter();
  const save = async (formData: FormData) => {
    setSaving(true);
    try {
      const result = await createNote(initialSave, formData);
      setSaveState(result.error && /fetch failed/i.test(result.error) ? { error: "We couldn't save that. Your note is still here." } : result);
      // Pull the new note into the list even when revalidation is not applied.
      if (result.savedId) router.refresh();
    } catch {
      setSaveState({ error: "We couldn't save that. Your note is still here." });
    }
    setSaving(false);
  };
  const [cleanState, cleanAction, cleaning] = useSafeActionState(
    cleanUpMeetingNote,
    initialClean,
  );

  // Clear the composer after every successful save.
  useEffect(() => {
    if (saveState.savedId) {
      setText("");
      setAiCleaned(false);
      setRawOriginal("");
      setAlsoAddToGoogle(false);
      setDraft(null);
      setTicked([]);
      setConsentAt(null);
      setUsedRecording(false);
    }
  }, [saveState.savedId]);

  // When a cleaned draft returns, swap it in for review (not saved yet).
  useEffect(() => {
    if (cleanState.at && cleanState.cleaned) {
      setText(cleanState.cleaned);
      setAiCleaned(true);
    }
  }, [cleanState.at, cleanState.cleaned]);

  return (
    <Card>
      <div className="flex flex-col gap-3">
        <label htmlFor="note-text" className="text-sm font-semibold text-ink">
          New meeting note
        </label>

        <VoiceRecorder
          studentId={studentId}
          consentAt={consentAt}
          onConsent={setConsentAt}
          onDraft={(d, note) => {
            setRawOriginal(text);
            setText((t) => (t.trim() ? `${t.trim()}\n\n${note}` : note));
            setDraft(d);
            setTicked([]);
            setAiCleaned(true);
            setUsedRecording(true);
            setVisibility((v) => defaultVisibility(d.sensitive, v));
          }}
          onDictation={(spoken) => {
            if (!spoken) return;
            setRawOriginal(text);
            setText((t) => (t.trim() ? `${t.trim()} ${spoken}` : spoken));
            setAiCleaned(true);
          }}
        />

        {aiCleaned ? (
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-border-soft bg-surface-muted px-3 py-2">
            <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-ink">
              <Sparkles className="size-3.5" aria-hidden />
              AI-assisted draft. Review and edit, then save. The badge stays once
              saved.
            </span>
            <button
              type="button"
              onClick={() => {
                setText(rawOriginal);
                setAiCleaned(false);
                setDraft(null);
                setTicked([]);
                setUsedRecording(false);
              }}
              className="text-xs font-semibold text-ink-secondary underline hover:text-ink"
            >
              Revert to what I typed
            </button>
          </div>
        ) : null}

        <textarea
          id="note-text"
          ref={early} value={text}
          onChange={(e) => setText(e.target.value)}
          rows={4}
          placeholder="Type the session up in your own words…"
          className="w-full resize-y rounded-md border border-border-strong bg-surface-raised px-3 py-2 text-sm text-ink outline-none focus-visible:ring-2 focus-visible:ring-yellow"
        />

        {draft ? (
          <div className="flex flex-col gap-3 rounded-md border border-border-soft bg-surface-subtle p-3 text-sm">
            <AiBadge label="AI-generated" className="w-fit" />
            {draft.sensitive.length ? (
              <div>
                <p className="font-semibold text-ink">Sensitive, left out of the note. We suggest Counsellor only.</p>
                <ul className="list-disc pl-5 text-ink-secondary">{draft.sensitive.map((s) => <li key={s}>{s}</li>)}</ul>
                <button type="button" className="mt-1 text-xs font-semibold underline"
                  onClick={() => { setText((t) => `${t.trim()}\n\nFor counsellor only\n${draft.sensitive.map((s) => `- ${s}`).join("\n")}`); setVisibility("private"); setDraft({ ...draft, sensitive: [] }); }}>
                  Add to this note and keep it counsellor only
                </button>
              </div>
            ) : null}
            {draft.actionItems.length ? (
              <fieldset className="flex flex-col gap-1">
                <legend className="font-semibold text-ink">Proposed tasks. Tick the ones to create when you save.</legend>
                {draft.actionItems.map((a, i) => (
                  <label key={i} className="inline-flex items-center gap-2 text-ink">
                    <input type="checkbox" className="size-4 accent-yellow" checked={ticked.includes(i)}
                      onChange={(e) => setTicked((t) => (e.target.checked ? [...t, i] : t.filter((x) => x !== i)))} />
                    {a.title}
                  </label>
                ))}
              </fieldset>
            ) : null}
            {draft.transcript ? (
              <details><summary className="cursor-pointer text-ink-secondary">Transcript (not saved)</summary>
                <p className="mt-1 whitespace-pre-wrap text-ink-secondary">{draft.transcript}</p></details>
            ) : null}
          </div>
        ) : null}

        <label className="inline-flex w-fit items-center gap-2 text-sm text-ink-secondary">
          <input
            type="checkbox"
            checked={alsoAddToGoogle}
            onChange={(e) => setAlsoAddToGoogle(e.target.checked)}
            className="size-4 rounded border-border-strong accent-yellow"
          />
          Also add to Google Calendar
        </label>

        <div className="flex flex-wrap items-center justify-between gap-3">
          <div
            role="radiogroup"
            aria-label="Visibility"
            className="inline-flex rounded-md border border-border-soft bg-surface-muted p-1"
          >
            {(
              [
                { value: "shared", label: "Shared", Icon: Eye },
                { value: "family", label: "Family", Icon: Users },
                { value: "private", label: "Counsellor only", Icon: Lock },
              ] as const
            ).map(({ value, label, Icon }) => (
              <button
                key={value}
                type="button"
                role="radio"
                aria-checked={visibility === value}
                onClick={() => setVisibility(value)}
                className={cn(
                  "inline-flex items-center gap-1.5 rounded px-3 py-1.5 text-sm transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-yellow",
                  visibility === value
                    ? "bg-surface-raised font-semibold text-ink shadow-sm"
                    : "text-ink-secondary hover:text-ink",
                )}
              >
                <Icon className="size-3.5" aria-hidden />
                {label}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-2">
            {/* Clean-up: produces a draft, never saves. */}
            <form action={cleanAction}>
              <input type="hidden" name="studentId" value={studentId} />
              <input type="hidden" name="text" value={text} />
              <Button
                type="submit"
                variant="tertiary"
                size="sm"
                disabled={cleaning || !text.trim()}
                onClick={() => setRawOriginal(text)}
              >
                <Sparkles className="size-4" aria-hidden />
                {cleaning ? "Structuring your note…" : "Clean up with AI"}
              </Button>
            </form>

            {/* Save: the only thing that persists the note. */}
            <form onSubmit={(e) => { e.preventDefault(); void save(new FormData(e.currentTarget)); }}>
              <input type="hidden" name="recording_consent_at" value={usedRecording && consentAt ? consentAt : ""} />
              <input type="hidden" name="proposed_tasks" value={JSON.stringify(ticked.map((i) => draft?.actionItems[i]).filter(Boolean))} />
              <input type="hidden" name="studentId" value={studentId} />
              <input type="hidden" name="visibility" value={visibility} />
              <input type="hidden" name="text" value={text} />
              <input
                type="hidden"
                name="ai_cleaned"
                value={aiCleaned ? "true" : "false"}
              />
              <input type="hidden" name="raw_text" value={rawOriginal || text} />
              <input
                type="hidden"
                name="also_add_to_google_calendar"
                value={alsoAddToGoogle ? "true" : "false"}
              />
              <Button type="submit" size="sm" disabled={saving || !text.trim()}>
                {saving ? "Saving…" : "Save note"}
              </Button>
            </form>
          </div>
        </div>

        {cleanState.error ? (
          <p role="alert" className="text-sm text-error-ink">
            {cleanState.error}
          </p>
        ) : null}
        {saveState.warning ? <p role="alert" className="text-sm text-error-ink">{saveState.warning}</p> : null}
        {saveState.error ? (
          <p role="alert" className="text-sm text-error-ink">
            {saveState.error}
          </p>
        ) : null}
      </div>
    </Card>
  );
}
