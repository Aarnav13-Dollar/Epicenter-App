const TITLE = /^(mr|mrs|ms|miss|dr|prof|professor|sri|smt)\.?$/i;
/** What to call someone: their first name in full, never a title, an initial or part of an email. */
export function firstName(full: string | null | undefined, fallback = "there"): string {
  const parts = (full ?? "").trim().split(/\s+/).filter(Boolean);
  if (parts.length === 1 && parts[0]!.includes("@")) return fallback;
  return parts.find((p) => !TITLE.test(p) && p.replace(/\./g, "").length > 1 && !/^([A-Z]\.)+$/i.test(p)) ?? fallback;
}
