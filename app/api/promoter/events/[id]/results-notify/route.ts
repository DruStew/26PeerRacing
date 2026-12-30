import { NextResponse } from "next/server";

import { loadEventIsDemo } from "@/lib/demo/event";
import { loadEventForPromoterTools } from "@/lib/promoter/event-access";
import {
  EMAIL_BATCH_SIZE,
  emailIsConfigured,
  sendResultsEmails,
} from "@/lib/results-notify/email";
import { claimRecipients, finishClaims, loadNotifyStatus } from "@/lib/results-notify/recipients";
import { MY_RESULTS_ROUTE } from "@/lib/routes";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { createServiceRoleSupabaseClient } from "@/lib/supabase/service-role";

export const dynamic = "force-dynamic";
export const maxDuration = 120;

const fail = (error: string, status: number) => NextResponse.json({ ok: false, error }, { status });

/** The producer (or a platform admin), a real race, and published results. */
async function open(eventId: string, distanceId: string) {
  const supabase = await createServerSupabaseClient();
  const { data } = await supabase.auth.getUser();
  if (!data.user) return { ok: false as const, response: fail("Unauthorized", 401) };

  const access = await loadEventForPromoterTools(supabase, data.user.id, eventId);
  if (!access.ok) {
    return {
      ok: false as const,
      response: access.reason === "forbidden" ? fail("Forbidden", 403) : fail("Event not found", 404),
    };
  }
  const service = createServiceRoleSupabaseClient();
  if (!service) return { ok: false as const, response: fail("Server is missing SUPABASE_SERVICE_ROLE_KEY.", 503) };
  if (await loadEventIsDemo(service, eventId)) {
    return { ok: false as const, response: fail("Demo races don't email runners.", 403) };
  }

  const { data: dist } = await service
    .from("distances")
    .select("id,label,results_published_at")
    .eq("id", distanceId)
    .eq("event_id", eventId)
    .maybeSingle();
  const distance = dist as { id: string; label: string | null; results_published_at: string | null } | null;
  if (!distance) return { ok: false as const, response: fail("Distance not found for this event.", 404) };
  if (!distance.results_published_at) {
    return { ok: false as const, response: fail("Publish the results before emailing runners.", 409) };
  }
  return {
    ok: true as const,
    service,
    raceName: String(access.event.name ?? "Race"),
    distanceLabel: distance.label ?? "Race",
  };
}

/** GET ?distanceId= : how many runners are waiting to hear, already told, or can't be reached. */
export async function GET(request: Request, ctx: { params: Promise<{ id: string }> }) {
  const { id: eventId } = await ctx.params;
  const distanceId = new URL(request.url).searchParams.get("distanceId")?.trim() ?? "";
  if (!distanceId) return fail("Missing distanceId.", 400);
  const opened = await open(eventId, distanceId);
  if (!opened.ok) return opened.response;
  try {
    const s = await loadNotifyStatus(opened.service, distanceId);
    return NextResponse.json({
      ok: true,
      configured: emailIsConfigured(),
      waiting: s.waiting.length,
      alreadySent: s.alreadySent,
      unreachable: s.unreachable,
    });
  } catch (e) {
    return fail(e instanceof Error ? e.message : "Could not check who has been emailed.", 500);
  }
}

/** POST { distance_id } : email every finisher who hasn't been told yet. Never sends to anyone twice. */
export async function POST(request: Request, ctx: { params: Promise<{ id: string }> }) {
  const { id: eventId } = await ctx.params;
  const body = (await request.json().catch(() => ({}))) as { distance_id?: string };
  const distanceId = String(body.distance_id ?? "").trim();
  if (!distanceId) return fail("Missing distance_id.", 400);
  const opened = await open(eventId, distanceId);
  if (!opened.ok) return opened.response;
  if (!emailIsConfigured()) return fail("Email is not configured (missing RESEND_API_KEY).", 503);

  const { service, raceName, distanceLabel } = opened;
  const base = (process.env.APP_PUBLIC_URL?.trim() || new URL(request.url).origin).replace(/\/$/, "");
  const link = `${base}${MY_RESULTS_ROUTE}/race/${distanceId}`;

  let sent = 0;
  try {
    const { waiting } = await loadNotifyStatus(service, distanceId);
    // A fixed order keeps a retried batch identical, which is what stops the email service sending it twice.
    waiting.sort((a, b) => a.userId.localeCompare(b.userId));
    for (let i = 0; i < waiting.length; i += EMAIL_BATCH_SIZE) {
      const batch = await claimRecipients(service, distanceId, waiting.slice(i, i + EMAIL_BATCH_SIZE));
      if (batch.length === 0) continue;
      const result = await sendResultsEmails({ recipients: batch, distanceId, raceName, distanceLabel, link });
      await finishClaims(service, distanceId, batch, result.ok);
      if (!result.ok) return NextResponse.json({ ok: false, error: result.error, sent }, { status: 502 });
      sent += batch.length;
    }
  } catch (e) {
    const error = e instanceof Error ? e.message : "Could not email runners.";
    return NextResponse.json({ ok: false, error, sent }, { status: 500 });
  }
  return NextResponse.json({ ok: true, sent });
}
