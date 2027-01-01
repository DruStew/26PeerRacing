import { NextResponse } from "next/server";

import { loadFinishersForDistance } from "@/lib/results-console/finishers";
import { loadEventIsDemo } from "@/lib/demo/event";
import { gatePromoterEvent } from "@/lib/promoter/event-gate";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { createServiceRoleSupabaseClient } from "@/lib/supabase/service-role";

export const dynamic = "force-dynamic";

/** GET ?distanceId= — real finishers (matched import rows) ready for the console. */
export async function GET(request: Request, ctx: { params: Promise<{ id: string }> }) {
  const { id: eventId } = await ctx.params;
  const distanceId = new URL(request.url).searchParams.get("distanceId")?.trim() ?? "";
  if (!distanceId) {
    return NextResponse.json({ ok: false, error: "Missing distanceId" }, { status: 400 });
  }

  const supabase = await createServerSupabaseClient();
  const gated = await gatePromoterEvent(eventId, supabase);
  if (!gated.ok) return gated.response;

  const service = createServiceRoleSupabaseClient();
  if (!service) {
    return NextResponse.json({ ok: false, error: "Server is missing SUPABASE_SERVICE_ROLE_KEY." }, { status: 503 });
  }

  const { data: dist } = await service
    .from("distances")
    .select("id,results_published_at")
    .eq("id", distanceId)
    .eq("event_id", eventId)
    .maybeSingle();
  if (!dist) {
    return NextResponse.json({ ok: false, error: "Distance not found for this event." }, { status: 404 });
  }

  const { finishers, importedRowCount, error } = await loadFinishersForDistance(service, eventId, distanceId);
  if (error) {
    return NextResponse.json({ ok: false, error: error.message }, { status: 500 });
  }

  const isDemo = await loadEventIsDemo(service, eventId);

  const { count: registeredEntryCount } = await service
    .from("entries")
    .select("id", { count: "exact", head: true })
    .eq("event_id", eventId)
    .eq("distance_id", distanceId);

  return NextResponse.json({
    ok: true,
    finishers,
    importedRowCount,
    registeredEntryCount: registeredEntryCount ?? 0,
    resultsPublishedAt: (dist as { results_published_at: string | null }).results_published_at,
    isDemo,
  });
}
