export const MAX_SECONDS = 45 * 60;
export const MAX_AUDIO_BYTES = 4_400_000; // under Vercel's request body limit
export const AUDIO_BITS_PER_SECOND = 12_000; // 45 minutes is about 4 MB
export const AUDIO_TYPES = ["audio/webm", "audio/mp4", "audio/ogg", "audio/wav", "audio/mpeg"];
export const isAllowedAudioType = (t: string) => AUDIO_TYPES.includes(t.split(";")[0].trim().toLowerCase());
export const elapsed = (s: number) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
export const defaultVisibility = (sensitive: string[], current: "shared" | "private" | "family") => (sensitive.length ? "private" : current);
