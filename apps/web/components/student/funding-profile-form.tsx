"use client";

// Stage 17: the answers that decide which funding routes a student qualifies for
// (citizenships, residency, family income band, prestige priority, career goal).
// Used on My Profile and as an onboarding step. Every field is optional; an
// unanswered citizenship or income makes the recommendations ask, never guess.
import { useState } from "react";
import { Button, cn } from "@epicenter/ui";
import { useSafeActionState } from "@/lib/use-safe-action-state";
import { updateFundingProfile } from "@/lib/actions/funding-profile";
import type { ProfileState } from "@/lib/actions/student-profile";
// Pure module, safe in the browser (no model client).
import { INCOME_BANDS, type IncomeBand, type PrestigePriority } from "../../../../packages/ai/src/funding";

export interface FundingAnswers {
  citizenships: string[]; residency: string | null; family_income_band: IncomeBand | null;
  prestige_priority: PrestigePriority | null; career_goal: string | null;
}

const COMMON = ["India", "OCI", "United States", "US green card", "United Kingdom", "UK settled status", "Canada", "Singapore", "United Arab Emirates"];
const PRESTIGE: { value: PrestigePriority; label: string }[] = [
  { value: "low", label: "Not important" }, { value: "medium", label: "Somewhat" }, { value: "high", label: "Very important" },
];
const field = "w-full rounded-md border border-border-strong bg-surface-raised px-3 py-2 text-sm text-ink outline-none focus-visible:ring-2 focus-visible:ring-yellow";
const initial: ProfileState = {};

export function FundingProfileForm({ answers, submitLabel = "Save" }: { answers: FundingAnswers; submitLabel?: string }) {
  const [state, formAction, pending] = useSafeActionState(updateFundingProfile, initial);
  return (
    <form action={formAction} className="flex flex-col gap-5" data-testid="funding-form">
      <FundingFields answers={answers} />
      <div className="flex items-center gap-3">
        <Button type="submit" disabled={pending}>{pending ? "Saving…" : submitLabel}</Button>
        <span aria-live="polite" className="text-sm">
          {state.error ? <span role="alert" className="text-error-ink">{state.error}</span> : state.savedAt ? <span className="text-ink-secondary">Saved.</span> : null}
        </span>
      </div>
    </form>
  );
}

/** The fields alone, so the onboarding step can post them with its own form. */
export function FundingFields({ answers }: { answers: FundingAnswers }) {
  const others = answers.citizenships.filter((c) => !COMMON.includes(c));
  const [other, setOther] = useState(others.join(", "));
  const otherList = other.split(",").map((x) => x.trim()).filter(Boolean);

  return (
    <div className="flex flex-col gap-5">
      <fieldset className="flex flex-col gap-2">
        <legend className="text-sm font-medium text-ink">Citizenships and statuses</legend>
        <p className="text-xs text-ink-secondary">Tick every passport or status you hold. Some scholarships and fee rates depend on it.</p>
        <div className="grid grid-cols-1 gap-1.5 sm:grid-cols-3">
          {COMMON.map((c) => (
            <label key={c} className="flex items-center gap-2 text-sm text-ink">
              <input type="checkbox" name="citizenships" value={c} defaultChecked={answers.citizenships.includes(c)} className="size-4 accent-yellow" />{c}
            </label>
          ))}
        </div>
        <label className="mt-1 flex flex-col gap-1.5 text-sm text-ink">
          Any other citizenship (separate with commas)
          <input value={other} onChange={(e) => setOther(e.target.value)} className={field} placeholder="e.g. Australia" />
        </label>
        {/* Always present, so unticking everything clears the list. */}
        <input type="hidden" name="citizenships" value="" />
        {otherList.map((c) => <input key={c} type="hidden" name="citizenships" value={c} />)}
      </fieldset>

      <label className="flex flex-col gap-1.5 text-sm font-medium text-ink">
        Country you live in
        <input name="residency" defaultValue={answers.residency ?? ""} className={field} placeholder="e.g. India" />
      </label>

      <label className="flex flex-col gap-1.5 text-sm font-medium text-ink">
        Family income each year (optional)
        <select name="family_income_band" defaultValue={answers.family_income_band ?? ""} className={field}>
          <option value="">Not answered yet</option>
          {INCOME_BANDS.map((b) => <option key={b.value} value={b.value}>{b.label}</option>)}
        </select>
        <span className="text-xs font-normal text-ink-secondary">Only used to check need-based scholarships. Your counsellor can see it; your parents can&rsquo;t.</span>
      </label>

      <fieldset className="flex flex-col gap-2">
        <legend className="text-sm font-medium text-ink">How much does a university&rsquo;s reputation matter to you?</legend>
        <div className="flex flex-wrap gap-2">
          {PRESTIGE.map((p) => (
            <label key={p.value} className={cn("flex items-center gap-2 rounded-pill border border-border-strong px-3 py-1.5 text-sm text-ink has-[:checked]:border-yellow has-[:checked]:bg-glass-heavy has-[:checked]:font-bold has-[:focus-visible]:outline has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-yellow")}>
              <input type="radio" name="prestige_priority" value={p.value} defaultChecked={answers.prestige_priority === p.value} className="sr-only" />{p.label}
            </label>
          ))}
        </div>
      </fieldset>

      <label className="flex flex-col gap-1.5 text-sm font-medium text-ink">
        Career goal (optional)
        <input name="career_goal" defaultValue={answers.career_goal ?? ""} maxLength={200} className={field} placeholder="e.g. Software engineering" />
      </label>
    </div>
  );
}
