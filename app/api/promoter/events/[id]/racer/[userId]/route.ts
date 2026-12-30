import { NextResponse } from "next/server";

import { loadPromoterScopedRacerHistory } from "@/lib/promoter-racer-history";
import { gatePromoterEvent } from "@/lib/promoter/event-gate";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { createServiceRoleSupabaseClient } from "@/lib/supabase/service-role";

export const dynamic = "force-dynamic";

/**
 * Promoter-scoped racer race history. A producer viewing one of their events can
 * see a finisher's results across THAT promoter's events only — never the racer's
 * full profile or results from other promoters' races.
 */
export async function GET(
  _request: Request,
  ctx: { params: Promise<{ id: string; userId: string }> },
) {
  const { id: eventId, userId } = await ctx.params;
  const supabase = await createServerSupabaseClient();
  const gated = await gatePromoterEvent(eventId, supabase);
  if (!gated.ok) return gated.response;

  const service = createServiceRoleSupabaseClient();
  if (!service) {
    return NextResponse.json({ ok: false, error: "Server is missing SUPABASE_SERVICE_ROLE_KEY." }, { status: 503 });
  }

  const history = await loadPromoterScopedRacerHistory(service, gated.event.promoter_id, userId);
  return NextResponse.json({ ok: true, ...history });
}
