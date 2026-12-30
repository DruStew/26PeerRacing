import "server-only";

import type { SupabaseClient } from "@supabase/supabase-js";

import type { ResultsEmail } from "@/lib/results-notify/email";

const PAGE = 1000;
const ID_CHUNK = 200;
/** A claim this old that never got a sent_at came from a request that died partway. */
const STALE_CLAIM_MS = 10 * 60_000;

export type NotifyStatus = {
  /** Runners who would be emailed now. */
  waiting: ResultsEmail[];
  alreadySent: number;
  /** Finishers with no account or no usable email address. */
  unreachable: number;
};

/** Addresses the test-race scripts use. Mailing them only produces bounces. */
const isTestAddress = (email: string) => /@example\.(com|org|net)$/i.test(email);

export async function loadNotifyStatus(service: SupabaseClient, distanceId: string): Promise<NotifyStatus> {
  const staleBefore = new Date(Date.now() - STALE_CLAIM_MS).toISOString();
  const { error: staleErr } = await service
    .from("result_notifications")
    .delete()
    .eq("distance_id", distanceId)
    .is("sent_at", null)
    .lt("claimed_at", staleBefore);
  if (staleErr) throw new Error(staleErr.message);

  const userIds = new Set<string>();
  let finishers = 0;
  let withAccount = 0;
  for (let from = 0; ; from += PAGE) {
    const { data, error } = await service
      .from("results")
      .select("id,user_id")
      .eq("distance_id", distanceId)
      .eq("published", true)
      .order("id", { ascending: true })
      .range(from, from + PAGE - 1);
    if (error) throw new Error(error.message);
    const rows = (data ?? []) as { id: string; user_id: string | null }[];
    finishers += rows.length;
    for (const r of rows) {
      if (!r.user_id) continue;
      withAccount += 1;
      userIds.add(r.user_id);
    }
    if (rows.length < PAGE) break;
  }

  const ids = [...userIds];
  const waiting: ResultsEmail[] = [];
  let alreadySent = 0;
  let noEmail = 0;
  for (let i = 0; i < ids.length; i += ID_CHUNK) {
    const chunk = ids.slice(i, i + ID_CHUNK);
    const [claims, profiles] = await Promise.all([
      service.from("result_notifications").select("user_id").eq("distance_id", distanceId).in("user_id", chunk),
      service.from("profiles").select("id,first_name,email").in("id", chunk),
    ]);
    if (claims.error) throw new Error(claims.error.message);
    if (profiles.error) throw new Error(profiles.error.message);
    const claimed = new Set(((claims.data ?? []) as { user_id: string }[]).map((c) => c.user_id));
    const profileById = new Map(
      ((profiles.data ?? []) as { id: string; first_name: string | null; email: string | null }[]).map((p) => [p.id, p]),
    );
    for (const userId of chunk) {
      if (claimed.has(userId)) {
        alreadySent += 1;
        continue;
      }
      const p = profileById.get(userId);
      const to = p?.email?.trim().toLowerCase() ?? "";
      if (!to.includes("@") || isTestAddress(to)) noEmail += 1;
      else waiting.push({ userId, to, firstName: p?.first_name ?? null });
    }
  }
  return { waiting, alreadySent, unreachable: finishers - withAccount + noEmail };
}

/** Mark runners as being emailed. Returns only the ones this request won, so two clicks can't double-send. */
export async function claimRecipients(
  service: SupabaseClient,
  distanceId: string,
  recipients: ResultsEmail[],
): Promise<ResultsEmail[]> {
  const { data, error } = await service
    .from("result_notifications")
    .upsert(
      recipients.map((r) => ({ distance_id: distanceId, user_id: r.userId })),
      { onConflict: "distance_id,user_id", ignoreDuplicates: true },
    )
    .select("user_id");
  if (error) throw new Error(error.message);
  const won = new Set(((data ?? []) as { user_id: string }[]).map((c) => c.user_id));
  return recipients.filter((r) => won.has(r.userId));
}

export async function finishClaims(
  service: SupabaseClient,
  distanceId: string,
  recipients: ResultsEmail[],
  sent: boolean,
): Promise<void> {
  const ids = recipients.map((r) => r.userId);
  const table = service.from("result_notifications");
  const { error } = await (sent ? table.update({ sent_at: new Date().toISOString() }) : table.delete())
    .eq("distance_id", distanceId)
    .in("user_id", ids);
  if (error) console.error("Could not update result notification claims", error.message);
}
