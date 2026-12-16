"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import {
  ArrowRight, ArrowUp, BookOpen, ClipboardList, Compass, GraduationCap, History, Info, Landmark, LifeBuoy, MessageSquarePlus, NotebookPen, Phone, Route, Sparkles, User,
  type LucideIcon,
} from "lucide-react";
import { AiBadge, Button, Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, buttonVariants, cn } from "@epicenter/ui";
import type { AssistantKind, ChatSource, ChatSuggestion, SourceType } from "../../../../packages/ai/src/chat-types";
import { readEvents } from "@/lib/ask/stream";
import { SUPPORT_CONTACT } from "@/lib/ask/support-contact";

export interface ConversationItem { id: string; title: string; at: string }
export interface ChatTurn {
  id: string | null;
  role: "student" | "assistant";
  kind: AssistantKind | "question" | "safety";
  content: string;
  sources: ChatSource[];
  suggestions: ChatSuggestion[];
  aiUsed: boolean;
  createdAt: string;
  streaming?: boolean;
}

const STARTERS = [
  { label: "What's due in the next few weeks?", icon: ClipboardList },
  { label: "What should I work on next?", icon: Route },
  { label: "What are my grades on record?", icon: GraduationCap },
  { label: "How do I mark a task done?", icon: BookOpen },
];
const SOURCE_ICON: Record<SourceType, LucideIcon> = {
  profile: User, university: Landmark, roadmap: Route, help: BookOpen, shortlist: GraduationCap, application: ClipboardList, compass: Compass, opportunity: Sparkles, support: LifeBuoy, notes: NotebookPen,
};
const when = (iso: string) => {
  const d = new Date(iso); const today = new Date();
  return d.toDateString() === today.toDateString()
    ? d.toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" })
    : d.toLocaleDateString("en-GB", { day: "numeric", month: "short" });
};

export function AskChat({ conversationId, conversations: initialConversations, initialTurns, requestsLeft: initialLeft, aiOn }: {
  conversationId: string | null; conversations: ConversationItem[]; initialTurns: ChatTurn[]; requestsLeft: number; aiOn: boolean;
}) {
  const [convId, setConvId] = useState(conversationId);
  const [conversations, setConversations] = useState(initialConversations);
  const [turns, setTurns] = useState(initialTurns);
  const [draft, setDraft] = useState("");
  const [busy, setBusy] = useState(false);
  const [left, setLeft] = useState(initialLeft);
  const [error, setError] = useState<string | null>(null);
  const [announce, setAnnounce] = useState("");
  const [historyOpen, setHistoryOpen] = useState(false);
  const input = useRef<HTMLTextAreaElement>(null);
  const end = useRef<HTMLDivElement>(null);

  // Follow the answer while it streams, without yanking a reader who scrolled up.
  useEffect(() => {
    const el = end.current; if (!el) return;
    const near = window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 240;
    if (near || busy) el.scrollIntoView({ block: "end", behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
  }, [turns, busy]);

  useEffect(() => { if (conversationId) end.current?.scrollIntoView({ block: "end" }); }, [conversationId]);

  function resize() {
    const el = input.current; if (!el) return;
    el.style.height = "auto"; el.style.height = `${Math.min(el.scrollHeight, 168)}px`;
  }

  function newChat() {
    if (busy) return;
    setConvId(null); setTurns([]); setError(null); setDraft(""); setHistoryOpen(false);
    window.history.replaceState(null, "", "/student/ask");
    requestAnimationFrame(() => input.current?.focus());
  }

  async function send(text: string) {
    const message = text.trim();
    if (!message || busy) return;
    setBusy(true); setError(null); setDraft("");
    requestAnimationFrame(resize);
    const now = new Date().toISOString();
    setTurns((t) => [...t,
      { id: null, role: "student", kind: "question", content: message, sources: [], suggestions: [], aiUsed: false, createdAt: now },
      { id: null, role: "assistant", kind: "answer", content: "", sources: [], suggestions: [], aiUsed: false, createdAt: now, streaming: true }]);
    setAnnounce("Epicenter is answering.");
    try {
      const res = await fetch("/api/ask", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ message, conversationId: convId }) });
      if (!res.ok || !res.body) {
        const body = (await res.json().catch(() => ({}))) as { error?: string };
        throw new Error(body.error ?? "Something went wrong. Please try again.");
      }
      await readEvents(res.body, (e) => {
        if (e.t === "meta" && e.conversation) {
          const c = e.conversation;
          setConvId(c.id);
          if (c.isNew) {
            setConversations((list) => [{ id: c.id, title: c.title, at: now }, ...list.filter((x) => x.id !== c.id)]);
            window.history.replaceState(null, "", `/student/ask?c=${c.id}`);
          } else setConversations((list) => [{ ...(list.find((x) => x.id === c.id) ?? { id: c.id, title: c.title }), at: now }, ...list.filter((x) => x.id !== c.id)]);
        } else if (e.t === "delta") {
          setTurns((t) => t.map((x, i) => (i === t.length - 1 ? { ...x, content: x.content + e.text } : x)));
        } else if (e.t === "done") {
          const m = e.message;
          setTurns((t) => t.map((x, i) => (i === t.length - 1 ? { ...x, id: m.id, kind: m.kind, content: m.content, sources: m.sources, suggestions: m.suggestions, aiUsed: m.aiUsed, createdAt: m.createdAt, streaming: false } : x)));
          if (e.requestsLeft !== null) setLeft(e.requestsLeft);
          setAnnounce(`Epicenter replied: ${m.content}`);
        }
      });
    } catch (err) {
      setTurns((t) => t.slice(0, -2));
      setDraft(message);
      setError(err instanceof Error ? err.message : "Something went wrong. Please try again.");
      setAnnounce("");
    } finally {
      setBusy(false);
      requestAnimationFrame(() => input.current?.focus());
    }
  }

  const empty = turns.length === 0;
  const history = (
    <nav aria-label="Past conversations" className="flex flex-col gap-0.5">
      {conversations.length === 0 ? <p className="px-3 py-2 text-sm text-ink-tertiary">Your past chats will appear here.</p> : conversations.map((c) => (
        <Link key={c.id} href={`/student/ask?c=${c.id}`} onClick={() => setHistoryOpen(false)} aria-current={c.id === convId ? "page" : undefined}
          className={cn("group flex items-baseline justify-between gap-3 rounded-md px-3 py-2 text-sm transition-colors duration-150 ease-out focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-yellow",
            c.id === convId ? "bg-surface-raised font-bold text-ink shadow-sm ring-1 ring-black/[0.06]" : "text-ink-secondary hover:bg-surface-raised/70 hover:text-ink")}>
          <span className="min-w-0 truncate">{c.title}</span>
          <span className="shrink-0 text-[11px] font-normal tabular-nums text-ink-tertiary">{when(c.at)}</span>
        </Link>
      ))}
    </nav>
  );

  return (
    <div className="grid grid-cols-1 gap-8 xl:grid-cols-[minmax(0,1fr)_272px]">
      <section aria-labelledby="ask-title" className="flex min-h-[calc(100dvh-7.5rem)] min-w-0 flex-col">
        <header className="flex flex-wrap items-end justify-between gap-3 pb-4">
          <div className="min-w-0">
            <p className="text-xs font-bold uppercase tracking-wide text-ink-secondary">Ask Epicenter</p>
            <h1 id="ask-title" className="mt-1 text-3xl font-bold tracking-tight text-ink">Ask Epicenter</h1>
          </div>
          <div className="flex items-center gap-2">
            <Button variant="tertiary" size="sm" className="xl:hidden" onClick={() => setHistoryOpen(true)}><History aria-hidden />History</Button>
            <Button variant="tertiary" size="sm" onClick={newChat} disabled={busy}><MessageSquarePlus aria-hidden />New chat</Button>
          </div>
        </header>

        {!aiOn ? (
          <p role="note" className="mx-auto mb-2 flex w-full max-w-[760px] items-start gap-2 rounded-md border border-border-soft bg-surface-subtle px-3 py-2 text-[13px] leading-snug text-ink-secondary">
            <Info className="mt-0.5 size-4 shrink-0" aria-hidden />
            <span>AI answers are temporarily limited. I&rsquo;m answering from your own records and Epicenter&rsquo;s help guides.</span>
          </p>
        ) : null}

        <div className="mx-auto flex w-full max-w-[760px] flex-1 flex-col">
          {empty ? (
            <div className="flex flex-1 flex-col items-center justify-center pb-6 pt-4 text-center sm:py-8">
              <span aria-hidden className="grid size-12 place-items-center rounded-pill bg-yellow text-ink shadow-glass"><Sparkles className="size-5" /></span>
              <h2 className="mt-5 text-2xl font-bold tracking-tight text-ink">What would you like to know?</h2>
              <p className="mt-2 max-w-md text-sm leading-relaxed text-ink-secondary">
                Ask about your deadlines, roadmap, grades or shortlist, a university in Epicenter&rsquo;s database, or how to do something here. Answers come from your own records.
              </p>
              <ul className="mt-6 grid w-full grid-cols-1 gap-2.5 sm:grid-cols-2" aria-label="Suggested questions">
                {STARTERS.map(({ label, icon: Icon }) => (
                  <li key={label}>
                    <button type="button" onClick={() => void send(label)} disabled={busy}
                      className="group flex h-full w-full items-center gap-3 rounded-lg border border-border-soft bg-surface-raised px-4 py-3.5 text-left text-sm font-medium text-ink shadow-sm transition-[transform,box-shadow,border-color] duration-150 ease-out hover:-translate-y-px hover:border-border-strong hover:shadow-glass active:scale-[0.99] focus-visible:outline focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-yellow motion-reduce:transition-none motion-reduce:hover:translate-y-0">
                      <span className="grid size-8 shrink-0 place-items-center rounded-md bg-surface-muted text-ink-secondary group-hover:text-ink"><Icon className="size-4" aria-hidden /></span>
                      <span className="min-w-0 flex-1">{label}</span>
                      <ArrowRight className="size-4 shrink-0 text-ink-tertiary transition-transform duration-150 group-hover:translate-x-0.5" aria-hidden />
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          ) : (
            <ol aria-label="Conversation" className="flex flex-col gap-7 pb-6 pt-2">
              {turns.map((t, i) => <Turn key={t.id ?? `pending-${i}`} turn={t} />)}
            </ol>
          )}
          <div ref={end} aria-hidden className="h-px scroll-mb-44" />
        </div>

        <div className="sticky bottom-0 z-10 -mx-2 mt-auto bg-gradient-to-t from-paper from-70% to-transparent px-2 pb-[max(0.75rem,env(safe-area-inset-bottom))] pt-5">
          <form className="mx-auto w-full max-w-[760px]" onSubmit={(e) => { e.preventDefault(); void send(draft); }}>
            {error ? <p role="alert" className="mb-2 rounded-md border border-error-border bg-error-bg px-3 py-2 text-[13px] text-error-ink">{error}</p> : null}
            <div className="flex items-end gap-2 rounded-xl border border-border-strong bg-surface-raised p-2 pl-4 shadow-glass transition-shadow duration-150 focus-within:border-ink/40 focus-within:shadow-glass-float">
              <label htmlFor="ask-input" className="sr-only">Ask Epicenter a question</label>
              <textarea
                id="ask-input" ref={input} rows={1} value={draft} maxLength={1000}
                onChange={(e) => { setDraft(e.target.value); resize(); }}
                onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) { e.preventDefault(); void send(draft); } }}
                placeholder="Ask about your deadlines, roadmap or a university…"
                aria-describedby="ask-hint"
                className="max-h-[168px] min-h-[40px] flex-1 resize-none bg-transparent py-2 text-[15px] leading-6 text-ink outline-none placeholder:text-ink-tertiary"
              />
              <button type="submit" aria-label="Send" disabled={busy || !draft.trim()}
                className="grid size-10 shrink-0 place-items-center rounded-pill bg-yellow text-ink transition-[transform,filter,opacity] duration-150 ease-out hover:brightness-95 active:scale-95 disabled:bg-surface-muted disabled:text-disabled-ink focus-visible:outline focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-yellow motion-reduce:transition-none">
                <ArrowUp className="size-[18px]" aria-hidden />
              </button>
            </div>
            <p id="ask-hint" className="mt-2 px-1 text-center text-[11.5px] leading-snug text-ink-tertiary">
              <span className="tabular-nums" data-testid="ask-left">{left} {left === 1 ? "question" : "questions"} left today</span>
              {" · "}It can&rsquo;t take actions or write essays. Only you see your chats, unless one sounds like you may not be safe.
            </p>
          </form>
        </div>
        <div role="status" aria-live="polite" className="sr-only">{announce}</div>
      </section>

      <aside aria-label="History" className="hidden xl:block">
        <div className="sticky top-4 flex max-h-[calc(100dvh-2rem)] flex-col rounded-xl border border-black/[0.06] bg-surface-subtle p-3">
          <p className="px-3 pb-2 pt-1 text-xs font-bold uppercase tracking-wide text-ink-secondary">History</p>
          <div className="min-h-0 overflow-y-auto">{history}</div>
        </div>
      </aside>

      <Dialog open={historyOpen} onOpenChange={setHistoryOpen}>
        <DialogContent className="max-h-[80dvh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>History</DialogTitle>
            <DialogDescription>Your past conversations with Ask Epicenter.</DialogDescription>
          </DialogHeader>
          {history}
        </DialogContent>
      </Dialog>
    </div>
  );
}

function Turn({ turn }: { turn: ChatTurn }) {
  if (turn.role === "student") {
    return (
      <li className="flex justify-end">
        <p className="sr-only">You said:</p>
        <div className="max-w-[85%] whitespace-pre-wrap break-words rounded-xl rounded-br-md border border-border-soft bg-surface-muted px-4 py-2.5 text-[15px] leading-6 text-ink">{turn.content}</div>
      </li>
    );
  }
  const waiting = turn.streaming && !turn.content;
  return (
    <li className="flex gap-3" data-testid="ask-answer" aria-busy={turn.streaming || undefined}>
      <span aria-hidden className="mt-0.5 grid size-7 shrink-0 place-items-center rounded-pill bg-yellow text-[13px] font-bold text-ink">E</span>
      <div className="min-w-0 flex-1">
        <p className="sr-only">Epicenter said:</p>
        {waiting ? (
          <span className="inline-flex h-6 items-center gap-1" aria-label="Thinking">
            {[0, 1, 2].map((d) => <span key={d} className="size-1.5 rounded-pill bg-ink-tertiary motion-safe:animate-pulse" style={{ animationDelay: `${d * 160}ms` }} />)}
          </span>
        ) : (
          <div className={cn("whitespace-pre-wrap break-words text-[15px] leading-7", turn.kind === "limit" ? "text-ink-secondary" : "text-ink")}>
            {turn.content}
            {turn.streaming ? <span aria-hidden className="ml-0.5 inline-block h-4 w-[2px] translate-y-0.5 bg-ink motion-safe:animate-pulse" /> : null}
          </div>
        )}
        {!turn.streaming ? (
          <>
            {turn.kind === "support" ? <SupportCard /> : null}
            {turn.aiUsed || turn.sources.length ? (
              <div className="mt-3 flex flex-wrap items-center gap-1.5">
                {turn.aiUsed ? <AiBadge /> : null}
                {turn.sources.length ? <span className="sr-only">Sources:</span> : null}
                {turn.sources.map((s) => {
                  const Icon = SOURCE_ICON[s.type] ?? BookOpen;
                  return (
                    <Link key={`${s.type}-${s.href}-${s.label}`} href={s.href} data-testid="ask-source"
                      className="inline-flex max-w-full items-center gap-1.5 rounded-pill border border-border-soft bg-surface-raised px-2.5 py-1 text-xs font-medium text-ink-secondary transition-colors duration-150 hover:border-border-strong hover:text-ink focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-yellow">
                      <Icon className="size-3.5 shrink-0" aria-hidden /><span className="truncate">{s.label}</span>
                    </Link>
                  );
                })}
              </div>
            ) : null}
            {turn.suggestions.length ? (
              <div className="mt-3 flex flex-wrap gap-2">
                {turn.suggestions.map((s) => (
                  <Link key={s.href + s.label} href={s.href} className={buttonVariants({ variant: "secondary", size: "sm" })}>{s.label}<ArrowRight aria-hidden /></Link>
                ))}
              </div>
            ) : null}
          </>
        ) : null}
      </div>
    </li>
  );
}

function SupportCard() {
  const c = SUPPORT_CONTACT;
  return (
    <div className="mt-4 rounded-lg border border-border-strong bg-surface-raised p-4 shadow-sm" data-testid="ask-support">
      <p className="flex items-center gap-2 text-sm font-bold text-ink"><LifeBuoy className="size-4" aria-hidden />Support at school</p>
      {c.confirmed ? (
        <p className="mt-1.5 text-sm text-ink">{c.name}<br /><span className="text-ink-secondary">{c.detail}</span></p>
      ) : (
        <p className="mt-1.5 text-sm leading-relaxed text-ink-secondary">Your school&rsquo;s support contact will appear here. Until then, speak to your counsellor or any teacher you trust.</p>
      )}
      <ul className="mt-3 flex flex-col gap-1.5 border-t border-border-soft pt-3 text-sm">
        {[c.emergency, c.helpline].map((n) => (
          <li key={n.number} className="flex flex-wrap items-center gap-x-2">
            <Phone className="size-3.5 text-ink-tertiary" aria-hidden />
            <span className="text-ink-secondary">{n.label}:</span>
            <a href={`tel:${n.number}`} className="font-bold text-ink underline decoration-yellow decoration-2 underline-offset-2 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-yellow">{n.number}</a>
          </li>
        ))}
      </ul>
    </div>
  );
}
