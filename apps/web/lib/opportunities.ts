import type { SupabaseClient } from "@supabase/supabase-js";
import type { Opportunity } from "@/lib/opportunity-view";

/** Sweeps passed deadlines first: there is no scheduler, so every page load does it. */
export async function loadOpportunities(db: SupabaseClient): Promise<Opportunity[]> {
  await db.rpc("expire_opportunities");
  const { data, error } = await db.from("opportunities").select("*").order("created_at", { ascending: false }).limit(1000);
  if (error) throw new Error(error.message);
  return (data ?? []) as Opportunity[];
}
