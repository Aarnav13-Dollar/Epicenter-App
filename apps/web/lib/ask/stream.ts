// The Ask Epicenter wire format: one JSON object per line (NDJSON). Client-safe.
import type { AssistantKind, ChatSource, ChatSuggestion } from "../../../../packages/ai/src/chat-types";

export interface AskMessage {
  id: string | null;
  kind: AssistantKind;
  content: string;
  sources: ChatSource[];
  suggestions: ChatSuggestion[];
  aiUsed: boolean;
  createdAt: string;
}
export type AskEvent =
  | { t: "meta"; conversation: { id: string; title: string; isNew: boolean } | null }
  | { t: "delta"; text: string }
  | { t: "done"; message: AskMessage; requestsLeft: number | null };

/** Splits text into small runs of words, keeping the spaces, so the pieces join back exactly. */
export function chunksOf(text: string, words = 3): string[] {
  const parts = text.match(/\S+\s*/g) ?? [];
  const out: string[] = [];
  for (let i = 0; i < parts.length; i += words) out.push(parts.slice(i, i + words).join(""));
  const lead = /^\s*/.exec(text)![0];
  if (lead && out.length) out[0] = lead + out[0];
  return out.length ? out : [text];
}

/** Reads an NDJSON stream, calling `on` for every complete line. */
export async function readEvents(body: ReadableStream<Uint8Array>, on: (e: AskEvent) => void): Promise<void> {
  const reader = body.getReader();
  const dec = new TextDecoder();
  let buf = "";
  for (;;) {
    const { done, value } = await reader.read();
    if (value) buf += dec.decode(value, { stream: true });
    let nl: number;
    while ((nl = buf.indexOf("\n")) >= 0) {
      const line = buf.slice(0, nl).trim();
      buf = buf.slice(nl + 1);
      if (line) on(JSON.parse(line) as AskEvent);
    }
    if (done) break;
  }
  if (buf.trim()) on(JSON.parse(buf) as AskEvent);
}
