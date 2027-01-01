/**
 * Loads real finishers for a distance: matched finish-time import rows joined to
 * entries and profiles, shaped for the shared console computation. Server-only
 * (service-role client) — used by the results-data GET and the publish POST.
 */

import type { PostgrestError, SupabaseClient } from "@supabase/supabase-js";

import { fetchAllRows, fetchByIds } from "@/lib/supabase/fetch-all";

import type { FinisherInput } from "./compute";

export interface FinisherRow extends FinisherInput {
  entryId: string;
  userId: string | null;
  prId: string | null;
  timeMs: number;
  timeDisplay: string;
  source: string | null;
}

function ageOn(dob: string | null, onDate: string | null): number {
  if (!dob) return 0;
  const d = new Date(dob);
  const ref = onDate ? new Date(onDate) : new Date();
  if (Number.isNaN(d.getTime()) || Number.isNaN(ref.getTime())) return 0;
  let age = ref.getFullYear() - d.getFullYear();
  const beforeBirthday =
    ref.getMonth() < d.getMonth() || (ref.getMonth() === d.getMonth() && ref.getDate() < d.getDate());
  if (beforeBirthday) age -= 1;
  return Math.max(0, age);
}

/** On `error` the list is incomplete: fine to show as empty, never to publish from. */
export async function loadFinishersForDistance(
  service: SupabaseClient,
  eventId: string,
  distanceId: string,
): Promise<{ finishers: FinisherRow[]; importedRowCount: number; error: PostgrestError | null }> {
  const { data: rawRows, error: rawError } = await fetchAllRows<{
    id: string;
    matched_entry_id: string | null;
    match_status: string;
    row_json: { parsed?: { time_ms?: number | null; time_display?: string | null } } | null;
    imported_at: string | null;
    source_filename: string | null;
  }>((from, to) =>
    service
      .from("results_raw")
      .select("id,matched_entry_id,match_status,row_json,imported_at,source_filename")
      .eq("event_id", eventId)
      .eq("distance_id", distanceId)
      .order("id")
      .range(from, to),
  );
  if (rawError) return { finishers: [], importedRowCount: 0, error: rawError };
  const allRows = rawRows;

  const matchedRaw = allRows.filter(
    (r) =>
      r.match_status === "matched" &&
      r.matched_entry_id &&
      typeof r.row_json?.parsed?.time_ms === "number" &&
      (r.row_json.parsed.time_ms as number) > 0,
  );

  /** One finisher per entry — if duplicates exist, keep the most recently imported row. */
  const bestByEntry = new Map<string, (typeof matchedRaw)[number]>();
  for (const r of matchedRaw) {
    const entryId = r.matched_entry_id as string;
    const prev = bestByEntry.get(entryId);
    if (!prev) {
      bestByEntry.set(entryId, r);
      continue;
    }
    const prevAt = prev.imported_at ?? "";
    const nextAt = r.imported_at ?? "";
    if (nextAt > prevAt || (nextAt === prevAt && r.id > prev.id)) {
      bestByEntry.set(entryId, r);
    }
  }
  const matched = [...bestByEntry.values()];

  if (matched.length === 0) {
    return { finishers: [], importedRowCount: allRows.length, error: null };
  }

  const { data: eventRow, error: eventError } = await service
    .from("events")
    .select("race_date")
    .eq("id", eventId)
    .single();
  if (eventError) return { finishers: [], importedRowCount: allRows.length, error: eventError };
  const raceDate = (eventRow as { race_date?: string | null }).race_date ?? null;

  const { data: entries, error: entriesError } = await fetchByIds<{
    id: string;
    user_id: string | null;
    first_name: string;
    last_name: string;
    dob: string | null;
    sex: string | null;
    bib: string | null;
    assigned_bib: string | null;
    active_or_retired_military: boolean | null;
  }>(
    matched.map((r) => r.matched_entry_id as string),
    (ids) =>
      service
        .from("entries")
        .select("id,user_id,first_name,last_name,dob,sex,bib,assigned_bib,active_or_retired_military")
        .in("id", ids),
  );
  if (entriesError) return { finishers: [], importedRowCount: allRows.length, error: entriesError };
  const entryById = new Map(entries.map((e) => [e.id, e]));

  const { data: profiles, error: profilesError } = await fetchByIds<{
    id: string;
    pr_id: string | null;
    active_or_retired_military: boolean | null;
  }>([...new Set(entries.map((e) => e.user_id).filter((v): v is string => !!v))], (ids) =>
    service.from("profiles").select("id,pr_id,active_or_retired_military").in("id", ids),
  );
  if (profilesError) return { finishers: [], importedRowCount: allRows.length, error: profilesError };
  const profileByUser = new Map(profiles.map((p) => [p.id, p]));

  const finishers: FinisherRow[] = [];
  for (const r of matched) {
    const entry = entryById.get(r.matched_entry_id as string);
    if (!entry) continue;
    const profile = entry.user_id ? profileByUser.get(entry.user_id) : undefined;
    const timeMs = r.row_json!.parsed!.time_ms as number;
    const timeDisplay = r.row_json?.parsed?.time_display?.trim() || null;
    const prId = profile?.pr_id?.trim() || null;
    finishers.push({
      entryId: entry.id,
      userId: entry.user_id,
      prId,
      timeMs,
      timeDisplay: timeDisplay ?? String(timeMs),
      source: r.source_filename ?? null,
      id: prId ?? entry.id,
      bib: entry.assigned_bib?.trim() || prId || entry.bib?.trim() || "",
      first: entry.first_name,
      last: entry.last_name,
      age: ageOn(entry.dob, raceDate),
      sex: (entry.sex ?? "").toLowerCase().startsWith("f") ? "Female" : "Male",
      timeS: Math.round(timeMs / 1000),
      // Entry-level flag (demo / entry-only runners) wins; profile is the fallback.
      military:
        entry.active_or_retired_military ?? profile?.active_or_retired_military ?? false,
    });
  }

  finishers.sort((a, b) => a.timeMs - b.timeMs);
  return { finishers, importedRowCount: allRows.length, error: null };
}
