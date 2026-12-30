import { NextResponse } from "next/server";
import type { PostgrestError } from "@supabase/supabase-js";

import { computeConsoleResults } from "@/lib/results-console/compute";
import { loadFinishersForDistance } from "@/lib/results-console/finishers";
import { buildPublication } from "@/lib/results-console/publication";
import { DEMO_PUBLISH_BLOCKED, loadEventIsDemo } from "@/lib/demo/event";
import type { DistancePayoutSettingsRow } from "@/lib/payout/types";
import { isPlatformAdminForPromoterTools } from "@/lib/promoter/event-access";
import { gatePromoterEvent } from "@/lib/promoter/event-gate";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { createServiceRoleSupabaseClient } from "@/lib/supabase/service-role";
import {
  formatUnpublishBlockersMessage,
  getUnpublishSpendBlockers,
} from "@/lib/wallet/unpublish-spend-guard";

export const dynamic = "force-dynamic";
export const maxDuration = 120;

/** A database error means it rolled back. No code means the reply never arrived, so it may have gone through. */
const writeOutcome = (error: PostgrestError) =>
  error.code
    ? `Nothing was changed. (${error.message})`
    : "The connection dropped before we heard back. Refresh the page to see whether it went through.";

/**
 * POST { distance_id, action?: "publish" | "unpublish", min_percentile, max_percentile }
 *
 * Publish recomputes divisions/payouts server-side from the matched import rows and
 * the saved payout settings — the client never sends placements or dollar amounts.
 *
 * Both actions write through one database function, so they either finish or change nothing.
 */
export async function POST(request: Request, ctx: { params: Promise<{ id: string }> }) {
  const { id: eventId } = await ctx.params;
  const supabase = await createServerSupabaseClient();
  const gated = await gatePromoterEvent(eventId, supabase);
  if (!gated.ok) return gated.response;

  const service = createServiceRoleSupabaseClient();
  if (!service) {
    return NextResponse.json({ ok: false, error: "Server is missing SUPABASE_SERVICE_ROLE_KEY." }, { status: 503 });
  }

  if (await loadEventIsDemo(service, eventId)) {
    return NextResponse.json(
      { ok: false, error: DEMO_PUBLISH_BLOCKED, code: "demo_event" },
      { status: 403 },
    );
  }

  let body: {
    distance_id?: string;
    action?: string;
    min_percentile?: number;
    max_percentile?: number;
    force_unpublish?: boolean;
  };
  try {
    body = (await request.json()) as typeof body;
  } catch {
    return NextResponse.json({ ok: false, error: "Invalid JSON" }, { status: 400 });
  }

  const distanceId = String(body.distance_id ?? "").trim();
  if (!distanceId) {
    return NextResponse.json({ ok: false, error: "Missing distance_id." }, { status: 400 });
  }

  const { data: dist } = await service
    .from("distances")
    .select("id,label,entry_fee_cents")
    .eq("id", distanceId)
    .eq("event_id", eventId)
    .maybeSingle();
  if (!dist) {
    return NextResponse.json({ ok: false, error: "Distance not found for this event." }, { status: 404 });
  }

  const action = body.action === "unpublish" ? "unpublish" : "publish";

  if (action === "unpublish") {
    const forceUnpublish =
      body.force_unpublish === true && (await isPlatformAdminForPromoterTools(supabase, gated.userId));
    if (!forceUnpublish) {
      const { blockers, error: guardError } = await getUnpublishSpendBlockers(service, distanceId);
      if (guardError) {
        return NextResponse.json(
          { ok: false, error: `Could not check wallets. Nothing was changed. (${guardError.message})` },
          { status: 500 },
        );
      }
      if (blockers.length > 0) {
        return NextResponse.json(
          {
            ok: false,
            code: "unpublish_wallet_spent",
            error: formatUnpublishBlockersMessage(blockers),
            blockers,
          },
          { status: 409 },
        );
      }
    }

    const { error } = await service.rpc("unpublish_distance_results", {
      p_event_id: eventId,
      p_distance_id: distanceId,
    });
    if (error) {
      return NextResponse.json(
        { ok: false, error: `Could not unpublish. ${writeOutcome(error)}` },
        { status: 500 },
      );
    }
    return NextResponse.json({ ok: true, action: "unpublish" });
  }

  const minPercentile = Math.min(50, Math.max(0, Number(body.min_percentile ?? 5)));
  const maxPercentile = Math.min(100, Math.max(50, Number(body.max_percentile ?? 95)));

  // Money depends on all of these, so a failed read stops the publish instead of falling back.
  const [loaded, settingsRes, entryCountRes] = await Promise.all([
    loadFinishersForDistance(service, eventId, distanceId),
    service.from("distance_payout_settings").select("*").eq("distance_id", distanceId).maybeSingle(),
    service
      .from("entries")
      .select("id", { count: "exact", head: true })
      .eq("event_id", eventId)
      .eq("distance_id", distanceId),
  ]);
  const readError = loaded.error ?? settingsRes.error ?? entryCountRes.error;
  if (readError) {
    return NextResponse.json(
      { ok: false, error: `Could not load the race. Nothing was changed. (${readError.message})` },
      { status: 500 },
    );
  }
  const { finishers } = loaded;
  if (finishers.length === 0) {
    return NextResponse.json(
      { ok: false, error: "Need at least one matched finisher to publish." },
      { status: 400 },
    );
  }

  const { label, entry_fee_cents } = dist as { label: string | null; entry_fee_cents: number | null };
  const comp = computeConsoleResults({
    rows: finishers,
    settings: settingsRes.data as DistancePayoutSettingsRow | null,
    distanceId,
    liveFeeCents: Math.max(0, entry_fee_cents ?? 0),
    registeredEntryCount: entryCountRes.count,
    minPercentile,
    maxPercentile,
  });
  if ("error" in comp) {
    return NextResponse.json({ ok: false, error: comp.error }, { status: 400 });
  }

  const publishedAt = new Date().toISOString();
  const { publication, summary } = buildPublication(comp, finishers, {
    eventId,
    distanceId,
    eventName: gated.event.name ?? "Race",
    distanceLabel: label ?? "Race",
    promoterId: gated.event.promoter_id,
    publishedAt,
  });

  const { error } = await service.rpc("publish_distance_results", {
    p_event_id: eventId,
    p_distance_id: distanceId,
    p_publication: publication,
  });
  if (error) {
    return NextResponse.json(
      { ok: false, error: `Could not publish. ${writeOutcome(error)}` },
      { status: 500 },
    );
  }

  return NextResponse.json({ ok: true, action: "publish", publishedAt, summary });
}
