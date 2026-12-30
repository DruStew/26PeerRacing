import type { SupabaseClient } from "@supabase/supabase-js";

import { fetchAllRows } from "@/lib/supabase/fetch-all";

/** A prize a runner actually won, saved when results publish. */
export type PrizeAward = {
  id: string;
  resultId: string;
  team: string;
  place: number;
  item: string;
  valueCents: number;
};

type AwardRow = {
  id: string;
  result_id: string;
  team: string;
  place: number;
  item: string;
  value_cents: number;
};

const COLUMNS = "id,result_id,team,place,item,value_cents";
const CHUNK = 200;

function toAward(row: AwardRow): PrizeAward {
  return {
    id: row.id,
    resultId: row.result_id,
    team: row.team,
    place: row.place,
    item: row.item,
    valueCents: Number(row.value_cents),
  };
}

/** Prizes won in one published distance. A failed read hides prizes rather than the results. */
export async function loadPrizeAwardsForDistance(
  supabase: SupabaseClient,
  distanceId: string,
): Promise<PrizeAward[]> {
  const { data, error } = await fetchAllRows<AwardRow>((from, to) =>
    supabase.from("prize_awards").select(COLUMNS).eq("distance_id", distanceId).order("id").range(from, to),
  );
  if (error) console.error("Could not load prize awards", error.message);
  return (data ?? []).map(toAward);
}

/** Prizes won by specific results, grouped by result id. */
export async function loadPrizeAwardsForResults(
  supabase: SupabaseClient,
  resultIds: string[],
): Promise<Map<string, PrizeAward[]>> {
  const byResult = new Map<string, PrizeAward[]>();
  for (let i = 0; i < resultIds.length; i += CHUNK) {
    const { data, error } = await supabase
      .from("prize_awards")
      .select(COLUMNS)
      .in("result_id", resultIds.slice(i, i + CHUNK));
    if (error) console.error("Could not load prize awards", error.message);
    for (const row of (data ?? []) as AwardRow[]) {
      const award = toAward(row);
      byResult.set(award.resultId, [...(byResult.get(award.resultId) ?? []), award]);
    }
  }
  return byResult;
}
