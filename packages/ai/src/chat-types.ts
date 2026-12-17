// Ask Epicenter (Stage 16, item 9): shared types. Client-safe (types only).

export interface HelpArticle {
  slug: string;
  title: string;
  /** platform: how to use Epicenter. guide: general college-application guidance. */
  kind: "platform" | "guide";
  /** The app page the article is about; the source chip links here. */
  link: string;
  keywords: string[];
  body: string;
}

export type SourceType = "profile" | "university" | "roadmap" | "help" | "shortlist" | "application" | "compass" | "opportunity" | "support" | "notes";

/** A source chip under an answer. Always a link to where the fact lives. */
export interface ChatSource { type: SourceType; label: string; href: string }

/** A suggested next step. The assistant never acts; it links into the existing flow. */
export interface ChatSuggestion { label: string; href: string }

export type AssistantKind = "answer" | "help" | "not_found" | "refusal" | "support" | "limit";

export type Intent =
  | "greeting" | "help" | "grades" | "profile" | "roadmap" | "deadlines" | "shortlist"
  | "applications" | "compass" | "notes" | "university" | "funding" | "opportunities" | "general" | "unknown";

export interface ChatAnswer {
  kind: AssistantKind;
  text: string;
  sources: ChatSource[];
  suggestions: ChatSuggestion[];
  /** The facts the answer was built from. Gemini may only reword these; empty means nothing to reword. */
  records: unknown[];
}
