import "server-only";

import { NextResponse } from "next/server";
import type { SupabaseClient } from "@supabase/supabase-js";

import { loadEventForPromoterTools } from "@/lib/promoter/event-access";

export type GatedEvent = { id: string; name: string; promoter_id: string; artwork_url: string | null };

const deny = (error: string, status: number) => ({
  ok: false as const,
  response: NextResponse.json({ ok: false, error }, { status }),
});

/**
 * The one access check for producer API routes: the event's producer, an Admin or a Super Admin.
 * Pass the signed-in user's client, not the service role.
 */
export async function gatePromoterEvent(
  eventId: string,
  supabase: SupabaseClient,
): Promise<{ ok: true; userId: string; event: GatedEvent } | { ok: false; response: NextResponse }> {
  const { data } = await supabase.auth.getUser();
  if (!data.user) return deny("Unauthorized", 401);

  const access = await loadEventForPromoterTools(
    supabase,
    data.user.id,
    eventId,
    "id,name,promoter_id,artwork_url",
  );
  if (!access.ok) {
    return access.reason === "forbidden" ? deny("Forbidden", 403) : deny("Event not found", 404);
  }
  return { ok: true, userId: data.user.id, event: access.event as GatedEvent };
}
