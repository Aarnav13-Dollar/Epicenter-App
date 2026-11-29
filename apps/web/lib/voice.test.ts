import { describe, expect, it } from "vitest";
import { AUDIO_BITS_PER_SECOND, MAX_AUDIO_BYTES, MAX_SECONDS, defaultVisibility, isAllowedAudioType } from "./voice";
import { draftToNote, parseMeetingDraft } from "../../../packages/ai/src/transcribe-and-summarise-meeting";

const raw = JSON.stringify({ transcript: "SECRET TRANSCRIPT", summary: "We met.", decisions: ["Apply to UCL"], actionItems: [{ title: "Draft essay", category: "nonsense" }], sensitive: ["Parents are separating"] });

describe("voice notes", () => {
  it("keeps sensitive points and the transcript out of the note body", () => {
    const note = draftToNote(parseMeetingDraft(raw));
    expect(note).toContain("Draft essay");
    expect(note).not.toContain("separating");
    expect(note).not.toContain("SECRET TRANSCRIPT");
  });
  it("coerces unknown categories and rejects a missing summary", () => {
    expect(parseMeetingDraft(raw).actionItems[0].category).toBe("other");
    expect(() => parseMeetingDraft("{}")).toThrow();
  });
  it("defaults to private when anything sensitive was heard", () => {
    expect(defaultVisibility(["x"], "shared")).toBe("private");
    expect(defaultVisibility([], "shared")).toBe("shared");
  });
  it("45 minutes fits the upload limit", () => {
    expect((MAX_SECONDS * AUDIO_BITS_PER_SECOND) / 8).toBeLessThan(MAX_AUDIO_BYTES);
  });
  it("accepts recorder formats only", () => {
    expect(isAllowedAudioType("audio/webm;codecs=opus")).toBe(true);
    expect(isAllowedAudioType("video/mp4")).toBe(false);
  });
});
