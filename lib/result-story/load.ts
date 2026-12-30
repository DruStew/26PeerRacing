import "server-only";

import type { SupabaseClient } from "@supabase/supabase-js";

import { assembleResultStory } from "@/lib/result-story/assemble";
import type { StoryRunner } from "@/lib/result-story/build";
import type { ResultStory } from "@/lib/result-story/types";
import { loadRacerResult, type RacerResult } from "@/lib/results-racer";
import { resolveSponsorLogo } from "@/lib/share/sponsor";

/** The API returns at most 1,000 rows a request, so bigger fields are read in pages. */
const PAGE = 1000;

/** Every published finisher in a distance. The same names and times the public results page shows. */
async function loadField(service: SupabaseClient, distanceId: string): Promise<StoryRunner[]> {
  const field: StoryRunner[] = [];
  for (let from = 0; ; from += PAGE) {
    const { data, error } = await service
      .from("results")
      .select("id,first_name,last_name,finish_time_ms,overall_rank,division,division_place")
      .eq("distance_id", distanceId)
      .eq("published", true)
      .order("overall_rank", { ascending: true })
      .order("id", { ascending: true })
      .range(from, from + PAGE - 1);
    if (error) throw new Error(`Could not load the race field: ${error.message}`);
    const rows = (data ?? []) as Array<{
      id: string;
      first_name: string | null;
      last_name: string | null;
      finish_time_ms: number | null;
      overall_rank: number | null;
      division: string | null;
      division_place: number | null;
    }>;
    for (const row of rows) {
      field.push({
        id: row.id,
        firstName: row.first_name ?? "",
        lastName: row.last_name ?? "",
        finishTimeMs: row.finish_time_ms,
        overallRank: row.overall_rank,
        team: row.division,
        teamPlace: row.division_place,
      });
    }
    if (rows.length < PAGE) return field;
  }
}

/** Finish-cam clip (camera-timed races): the runner's confirmed crossing, starting 6 seconds before it. */
async function loadFinishClip(
  service: SupabaseClient,
  userId: string,
  r: RacerResult,
): Promise<ResultStory["finishClip"]> {
  const { data: myEntries } = await service
    .from("entries")
    .select("id")
    .eq("event_id", r.eventId)
    .eq("distance_id", r.distanceId)
    .eq("user_id", userId);
  const entryIds = (myEntries ?? []).map((e) => (e as { id: string }).id);
  if (entryIds.length === 0) return null;

  const { data } = await service
    .from("timing_finish_events")
    .select("crossed_at,detail")
    .eq("event_id", r.eventId)
    .eq("status", "confirmed")
    .in("entry_id", entryIds)
    .not("detail->>clip_path", "is", null)
    .limit(1)
    .maybeSingle();
  const crossing = data as { crossed_at: string; detail: { clip_path?: string; clip_start_ms?: number } } | null;
  if (!crossing?.detail.clip_path) return null;

  const { data: pub } = service.storage.from("finish-clips").getPublicUrl(crossing.detail.clip_path);
  const startMs = crossing.detail.clip_start_ms;
  return {
    url: pub.publicUrl,
    startSeconds:
      typeof startMs === "number" ? Math.max(0, (new Date(crossing.crossed_at).getTime() - startMs) / 1000 - 6) : 0,
  };
}

/**
 * Load the story for a result the signed-in runner owns, or null when it isn't theirs or isn't
 * published. `userId` must be the verified auth user id: this runs with the service role.
 */
export async function loadResultStory(
  service: SupabaseClient,
  userId: string,
  resultId: string,
): Promise<ResultStory | null> {
  const result = await loadRacerResult(service, userId, resultId);
  if (!result) return null;

  const [field, { data: profile }, sponsorLogoUrl, finishClip] = await Promise.all([
    loadField(service, result.distanceId),
    service.from("profiles").select("first_name,last_name").eq("id", userId).maybeSingle(),
    resolveSponsorLogo(service, result.eventId, result.distanceId),
    loadFinishClip(service, userId, result),
  ]);
  const p = profile as { first_name: string | null; last_name: string | null } | null;
  const runnerName = p ? `${p.first_name ?? ""} ${p.last_name ?? ""}`.trim() || null : null;

  return assembleResultStory({ result, field, runnerName, sponsorLogoUrl, finishClip });
}
