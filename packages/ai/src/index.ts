// @epicenter/ai — Gemini 2.5 Flash abstraction layer.
// client.ts is the single entry point for all Gemini calls (architecture §4).
// Per-feature functions (cleanUpNote, extractSignals, generateDigest, …) are
// added one at a time in Build Runbook Prompts 5.2+, each in its own file,
// re-exported here. Server-side only; API key from env, never client-exposed.
export {
  generate,
  aiEnabled,
  FLAGGED_FEATURES,
  logAiAction,
  GEMINI_MODEL,
  type AiFeature,
  type GenerateOptions,
  type AiActionLogEntry,
} from "./client";

export { cleanUpNote, type CleanUpMode } from "./clean-up-note";
export {
  extractSignals,
  TASK_CATEGORIES,
  type TaskCategory,
  type ExtractedSignal,
} from "./extract-signals";
export { generateDigest, type DigestItem } from "./generate-digest";
export { generateRiskFlag, type RiskType } from "./generate-risk-flag";
export { generateStalledAlert } from "./generate-stalled-alert";
export { generateEssayFeedback } from "./generate-essay-feedback";
export {
  extractRequirementChecklist,
  REQUIREMENT_TYPES,
  type RequirementType,
  type ExtractedRequirement,
} from "./extract-requirement-checklist";
export {
  generateHandoffSnapshot,
  type HandoffContext,
} from "./generate-handoff-snapshot";
export {
  generateMeetingPrep,
  type MeetingPrepContext,
} from "./generate-meeting-prep";
export {
  scoreUniversityFit,
  rankFits,
  traceFit,
  withoutInput,
  INPUT_CATEGORIES,
  type InputCategory,
  courseMatch,
  FIT_CONFIG,
  COMPETITIVE_MIN_FIT,
  type FitBand,
  type FitPreferences,
  type FitStudent,
  type FitUniversity,
  type FitReason,
  type FitResult,
  type RankMode,
  recommend,
  testEvidence,
  careerFields,
  examOnRecord,
  type FitLabel,
  type Recommendation,
} from "./score-university-fit";
export * from "./funding";
export { extractPreferences, type ExtractedPreferences } from "./extract-signals";
export { explainFits, isGroundedExplanation, type FitExplanation } from "./explain-fit";
export {
  transcribeAndSummariseMeeting,
  transcribeDictation,
  draftToNote,
  parseMeetingDraft,
  type MeetingDraft,
} from "./transcribe-and-summarise-meeting";
export * from "./compass-fields";
export * from "./university-life";
export { forFamily, inVoice, keepsLabel, planPortrait, quotable, type PortraitPart, type PortraitSentence } from "./portrait";
export {
  computeCompass, fieldAffinity, scoreRiasec, scoreBigFive, scoreReasoning, RIASEC_LABEL, REASONING_LABEL,
  type CompassFacts, type CompassInput, type Scores, type Evidence,
} from "./compass";
export { generateCompass, plainCompass, isGroundedClaim, type Claim, type CompassContent } from "./generate-compass";
export * from "./opportunity-types";
export { discoverOpportunities, discoveryPrompt, parseCandidates, DISCOVERY_INPUT, type Candidate, type DiscoveryInput } from "./discover-opportunities";
export * from "./profile-plan";
export { explainPlan, draftReport, plainReport, isGroundedText, type ReportFacts } from "./explain-plan";
export { basedOn, basisText, type BasisInput, type BasisPart } from "./basis";
export { activityFields, fieldMentions } from "./field-mentions";
export { isGhostwritingRequest, looksLikeEssay, looksWritten, NO_GHOSTWRITING, REFUSAL } from "./academic-integrity";
export { ADMISSIONS_CONTEXT, systemsFor, SYSTEM_NAME, type AdmissionsSystem } from "./admissions-context";
export { acceptRoadmap, generateRoadmap, planRoadmap, roadmapWindow, ROADMAP_CATEGORIES, type DraftTask, type RoadmapDraft, type RoadmapInput } from "./generate-roadmap";
export { extractTranscript, type ExtractedTranscript } from "./extract-transcript";
export * from "./student-chat";
