import { cache } from "react";
import type { SupabaseClient } from "@supabase/supabase-js";
import { todayIST, type Opportunity } from "@/lib/opportunity-view";

// Not in the reference cache on purpose: RLS varies this by role, school and
// what the school has hidden. Shared only within one request.
const COLUMNS = "id, title, organiser, type, subjects, vertical, grades, india_eligible, eligibility_notes, cost_type, cost_note, pay_to_play, effort_hours, format, location, deadline, last_deadline, event_date, recurring, self_paced, registration_url, source_url, grounding_urls, ib_links, value_note, status, scope, school_id, discovered, verified_at";

// Sweeping passed deadlines is needed once a day, not once a page.
let sweptOn = "";
export const loadOpportunities = cache(async (db: SupabaseClient): Promise<Opportunity[]> => {
  const today = todayIST();
  if (sweptOn !== today) {
    const { error } = await db.rpc("expire_opportunities");
    if (!error) sweptOn = today;
  }
  const { data, error } = await db.from("opportunities").select(COLUMNS).order("created_at", { ascending: false }).limit(1000);
  if (error) throw new Error(error.message);
  return (data ?? []) as unknown as Opportunity[];
});
