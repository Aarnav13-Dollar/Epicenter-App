"use server";

import { createClient } from "@/lib/supabase/server";

export type UniversityResult = {
  id: string;
  name: string;
  country: string;
};

const MIN_LENGTH = 2;
const LIMIT = 25;

// Backs the UniversityCombobox (Stage 11 Prompt 11.2) — reads through the
// normal RLS-scoped request client like every other query in this app, even
// though `universities` is unrestricted reference data readable by any
// authenticated role.
export async function searchUniversities(
  query: string,
  country?: string,
): Promise<UniversityResult[]> {
  const q = query.trim();
  if (q.length < MIN_LENGTH) return [];
  const supabase = await createClient();

  let request = supabase
    .from("universities")
    .select("id, name, country")
    .ilike("name", `%${q}%`)
    .order("name")
    .limit(LIMIT);

  if (country) request = request.eq("country", country);

  const { data } = await request;
  return (data as UniversityResult[] | null) ?? [];
}

export async function listUniversityCountries(): Promise<string[]> {
  const supabase = await createClient();
  const { data } = await supabase
    .from("university_countries")
    .select("country")
    .order("country");
  return ((data as { country: string }[] | null) ?? []).map((r) => r.country);
}
