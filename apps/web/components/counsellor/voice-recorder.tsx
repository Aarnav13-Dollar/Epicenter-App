"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { Mic, Pause, Play, Square, Trash2 } from "lucide-react";
import { Button, Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, cn } from "@epicenter/ui";
import type { MeetingDraft } from "@epicenter/ai";
import { AUDIO_BITS_PER_SECOND, AUDIO_TYPES, MAX_SECONDS, elapsed } from "@/lib/voice";

type Phase = "idle" | "recording" | "paused" | "processing" | "failed";

/** Shared by the counsellor composer and the student Notes page. Students record meetings only. */
export function VoiceRecorder({ studentId, consentAt, onConsent, onDraft, onDictation, who = "counsellor" }: {
  who?: "counsellor" | "student";
  studentId: string; consentAt: string | null; onConsent: (iso: string) => void;
  onDraft: (draft: MeetingDraft, note: string) => void; onDictation?: (text: string) => void;
}) {
  const [phase, setPhase] = useState<Phase>("idle");
  const [mode, setMode] = useState<"meeting" | "dictate">("meeting");
  const [seconds, setSeconds] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [asking, setAsking] = useState(false);
  const recorder = useRef<MediaRecorder | null>(null);
  const chunks = useRef<Blob[]>([]);
  const blob = useRef<Blob | null>(null);
  const discard = useRef(false);
  const held = useRef(false);

  const release = () => recorder.current?.stream.getTracks().forEach((t) => t.stop());
  useEffect(() => () => { discard.current = true; if (recorder.current?.state !== "inactive") recorder.current?.stop(); release(); }, []);

  const stop = useCallback(() => { if (recorder.current && recorder.current.state !== "inactive") recorder.current.stop(); }, []);
  useEffect(() => {
    if (phase !== "recording") return;
    const t = setInterval(() => setSeconds((s) => s + 1), 1000);
    return () => clearInterval(t);
  }, [phase]);
  useEffect(() => { if (seconds >= MAX_SECONDS) stop(); }, [seconds, stop]);

  const send = async (m: "meeting" | "dictate") => {
    if (!blob.current) return;
    setPhase("processing");
    setError(null);
    const fd = new FormData();
    fd.set("audio", new File([blob.current], "recording", { type: blob.current.type }));
    fd.set("studentId", studentId);
    fd.set("mode", m);
    fd.set("consent", String(m === "meeting"));
    try {
      const res = await fetch("/api/voice", { method: "POST", body: fd });
      const body = await res.json();
      if (!res.ok) throw new Error(body.error);
      blob.current = null;
      setPhase("idle");
      if (m === "dictate") onDictation?.(body.text);
      else onDraft(body.draft, body.note);
    } catch (err) {
      setError(err instanceof Error && err.message ? err.message : "We couldn't reach the server. Your recording is still here.");
      setPhase("failed");
    }
  };

  const begin = async (m: "meeting" | "dictate") => {
    setError(null);
    setMode(m);
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const mimeType = AUDIO_TYPES.find((t) => MediaRecorder.isTypeSupported(t));
      const r = new MediaRecorder(stream, { ...(mimeType ? { mimeType } : {}), audioBitsPerSecond: AUDIO_BITS_PER_SECOND });
      recorder.current = r;
      chunks.current = [];
      discard.current = false;
      r.ondataavailable = (e) => { if (e.data.size) chunks.current.push(e.data); };
      r.onstop = () => {
        release();
        if (discard.current) { chunks.current = []; setPhase("idle"); return; }
        blob.current = new Blob(chunks.current, { type: r.mimeType });
        void send(m);
      };
      r.start(1000);
      setSeconds(0);
      setPhase("recording");
      // The key or button was released while the mic prompt was still open.
      if (m === "dictate" && !held.current) { discard.current = true; r.stop(); }
    } catch {
      setError("We couldn't use the microphone. Check your browser's permission and try again.");
      setPhase("idle");
    }
  };
  const throwAway = () => {
    discard.current = true;
    blob.current = null;
    setError(null);
    if (recorder.current && recorder.current.state !== "inactive") recorder.current.stop();
    else setPhase("idle");
  };
  const hold = () => { if (phase === "idle" && !held.current) { held.current = true; void begin("dictate"); } };
  const letGo = () => { held.current = false; if (mode === "dictate") stop(); };
  const live = phase === "recording" || phase === "paused";

  return (
    <div className="flex flex-col gap-2">
      <div className="flex flex-wrap items-center gap-2">
        {live && mode === "meeting" ? (
          <>
            <span role="status" className="inline-flex items-center gap-2 rounded-pill border border-error-border bg-error-bg px-3 py-1.5 text-sm font-bold text-error-ink">
              <span className={cn("size-2.5 rounded-full bg-error-ink", phase === "recording" && "animate-pulse motion-reduce:animate-none")} aria-hidden />
              {phase === "recording" ? "Recording" : "Paused"} <span aria-hidden>{elapsed(seconds)}</span>
            </span>
            {phase === "recording"
              ? <Button type="button" size="sm" variant="tertiary" onClick={() => { recorder.current?.pause(); setPhase("paused"); }}><Pause aria-hidden />Pause</Button>
              : <Button type="button" size="sm" variant="tertiary" onClick={() => { recorder.current?.resume(); setPhase("recording"); }}><Play aria-hidden />Resume</Button>}
            <Button type="button" size="sm" onClick={stop}><Square aria-hidden />Stop and summarise</Button>
            <Button type="button" size="sm" variant="ghost" onClick={throwAway}><Trash2 aria-hidden />Discard</Button>
          </>
        ) : phase === "processing" ? (
          <p role="status" className="text-sm text-ink-secondary">{mode === "dictate" ? "Transcribing…" : "Writing up your meeting…"}</p>
        ) : phase === "failed" ? (
          <>
            <Button type="button" size="sm" onClick={() => void send(mode)}>Try again</Button>
            <Button type="button" size="sm" variant="ghost" onClick={throwAway}>Discard recording</Button>
          </>
        ) : (
          <>
            {!live ? <Button type="button" size="sm" variant="secondary" onClick={() => (consentAt ? void begin("meeting") : setAsking(true))}><Mic aria-hidden />Record meeting</Button> : null}
            {onDictation ? <Button type="button" size="sm" variant="tertiary" aria-pressed={live} className="touch-none"
              onPointerDown={hold} onPointerUp={letGo} onPointerLeave={letGo} onPointerCancel={letGo}
              onKeyDown={(e) => { if ((e.key === " " || e.key === "Enter") && !e.repeat) { e.preventDefault(); hold(); } }}
              onKeyUp={(e) => { if (e.key === " " || e.key === "Enter") letGo(); }}>
              <Mic aria-hidden />{live ? `Listening ${elapsed(seconds)}` : "Hold to dictate"}
            </Button> : null}
          </>
        )}
      </div>
      {error ? <p role="alert" className="text-sm text-error-ink">{error}</p> : null}
      <Dialog open={asking} onOpenChange={setAsking}>
        <DialogContent strength="strong" className="bg-glass-heavy">
          <DialogHeader>
            <DialogTitle>Before you record</DialogTitle>
            <DialogDescription>The audio is sent to Google Gemini to write a draft, then discarded. We never store the audio or transcript. Your confirmation is kept with the note.</DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button type="button" variant="tertiary" onClick={() => setAsking(false)}>Cancel</Button>
            <Button type="button" onClick={() => { onConsent(new Date().toISOString()); setAsking(false); void begin("meeting"); }}>{who === "student" ? "I've told my counsellor and they agree" : "I've told the student and they agree"}</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
