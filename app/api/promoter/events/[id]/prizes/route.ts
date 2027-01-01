import { NextResponse } from "next/server";

import { PRIZE_CATEGORIES, type PrizeCategory, type PrizeRule } from "@/lib/prizes/types";
import { gatePromoterEvent } from "@/lib/promoter/event-gate";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { createServiceRoleSupabaseClient } from "@/lib/supabase/service-role";

export const dynamic = "force-dynamic";

const DIVISIONS = new Set(["Alpha", "Bravo", "Charlie", "Delta", "Echo"]);

/** Producer, Admin or Super Admin, and the distance belongs to the event. Returns the service client to use. */
async function gate(eventId: string, distanceId: string) {
  const gated = await gatePromoterEvent(eventId, await createServerSupabaseClient());
  if (!gated.ok) return gated;
  const service = createServiceRoleSupabaseClient();
  if (!service) {
    return { ok: false as const, response: NextResponse.json({ ok: false, error: "Server is missing SUPABASE_SERVICE_ROLE_KEY." }, { status: 503 }) };
  }
  const { data: distance } = await service
    .from("distances")
    .select("id,results_published_at")
    .eq("id", distanceId)
    .eq("event_id", eventId)
    .maybeSingle();
  if (!distance) {
    return { ok: false as const, response: NextResponse.json({ ok: false, error: "Distance not found" }, { status: 404 }) };
  }
  return {
    ok: true as const,
    service,
    resultsPublishedAt: (distance as { results_published_at: string | null }).results_published_at,
  };
}

export async function GET(request: Request, ctx: { params: Promise<{ id: string }> }) {
  const { id: eventId } = await ctx.params;
  const distanceId = new URL(request.url).searchParams.get("distanceId")?.trim() ?? "";
  if (!distanceId) {
    return NextResponse.json({ ok: false, error: "Missing distanceId query parameter." }, { status: 400 });
  }
  const gated = await gate(eventId, distanceId);
  if (!gated.ok) return gated.response;
  const { service } = gated;

  const { data: settings, error } = await service
    .from("distance_prize_settings")
    .select("*")
    .eq("distance_id", distanceId)
    .maybeSingle();
  if (error) return NextResponse.json({ ok: false, error: error.message }, { status: 500 });

  let rules: PrizeRule[] = [];
  if (settings) {
    const { data, error: ruleError } = await service
      .from("distance_prize_rules")
      .select("id,category,division,place,sort_order,prize_name,cost_cents,retail_value_cents")
      .eq("distance_id", distanceId)
      .eq("config_id", (settings as { current_config_id: string }).current_config_id)
      .order("category")
      .order("division", { nullsFirst: true })
      .order("place")
      .order("sort_order");
    if (ruleError) return NextResponse.json({ ok: false, error: ruleError.message }, { status: 500 });
    rules = (data ?? []) as PrizeRule[];
  }

  return NextResponse.json({ ok: true, settings: settings ?? null, rules, resultsPublishedAt: gated.resultsPublishedAt });
}

export async function PUT(request: Request, ctx: { params: Promise<{ id: string }> }) {
  const { id: eventId } = await ctx.params;
  let body: Record<string, unknown>;
  try {
    body = (await request.json()) as Record<string, unknown>;
  } catch {
    return NextResponse.json({ ok: false, error: "Invalid JSON" }, { status: 400 });
  }
  const distanceId = typeof body.distance_id === "string" ? body.distance_id.trim() : "";
  if (!distanceId) return NextResponse.json({ ok: false, error: "Missing distance_id." }, { status: 400 });

  const gated = await gate(eventId, distanceId);
  if (!gated.ok) return gated.response;
  const { service } = gated;

  const rawRules = Array.isArray(body.rules) ? body.rules : [];
  if (rawRules.length > 300) {
    return NextResponse.json({ ok: false, error: "A distance cannot have more than 300 prize lines." }, { status: 400 });
  }

  const rules: PrizeRule[] = [];
  for (const value of rawRules) {
    const raw = value as Record<string, unknown>;
    const category = String(raw.category ?? "") as PrizeCategory;
    const division = raw.division == null || raw.division === "" ? null : String(raw.division);
    const place = Math.floor(Number(raw.place));
    const prizeName = String(raw.prize_name ?? "").trim();
    if (!PRIZE_CATEGORIES.includes(category) || (division !== null && !DIVISIONS.has(division))) {
      return NextResponse.json({ ok: false, error: "A prize has an invalid category or team." }, { status: 400 });
    }
    if (place < 1 || place > 12 || !prizeName || prizeName.length > 160) {
      return NextResponse.json({ ok: false, error: "Prize names are required and places must be between 1 and 12." }, { status: 400 });
    }
    rules.push({
      category,
      division,
      place,
      sort_order: Math.max(0, Math.floor(Number(raw.sort_order) || 0)),
      prize_name: prizeName,
      cost_cents: Math.max(0, Math.round(Number(raw.cost_cents) || 0)),
      retail_value_cents: Math.max(0, Math.round(Number(raw.retail_value_cents) || 0)),
    });
  }

  const { data: previous } = await service
    .from("distance_prize_settings")
    .select("current_config_id")
    .eq("distance_id", distanceId)
    .maybeSingle();
  const configId = crypto.randomUUID();
  if (rules.length > 0) {
    const { error: insertError } = await service.from("distance_prize_rules").insert(
      rules.map((rule) => ({ ...rule, distance_id: distanceId, config_id: configId })),
    );
    if (insertError) return NextResponse.json({ ok: false, error: insertError.message }, { status: 500 });
  }

  const updatedAt = new Date().toISOString();
  const publicAwardsDisplay = ["none", "cash", "prizes", "both"].includes(String(body.public_awards_display))
    ? String(body.public_awards_display)
    : "none";
  const settingsRow = {
    distance_id: distanceId,
    current_config_id: configId,
    main_prizes_enabled: body.main_prizes_enabled === true,
    female_prizes_enabled: body.female_prizes_enabled === true,
    military_prizes_enabled: body.military_prizes_enabled === true,
    show_individual_retail_values: body.show_individual_retail_values === true,
    show_total_award_value: body.show_total_award_value !== false,
    public_awards_display: publicAwardsDisplay,
    updated_at: updatedAt,
  };
  const { data: settings, error: settingsError } = await service
    .from("distance_prize_settings")
    .upsert(settingsRow, { onConflict: "distance_id" })
    .select("*")
    .single();
  if (settingsError) {
    await service.from("distance_prize_rules").delete().eq("distance_id", distanceId).eq("config_id", configId);
    return NextResponse.json({ ok: false, error: settingsError.message }, { status: 500 });
  }
  const previousConfigId = (previous as { current_config_id?: string } | null)?.current_config_id;
  if (previousConfigId && previousConfigId !== configId) {
    await service.from("distance_prize_rules").delete().eq("distance_id", distanceId).eq("config_id", previousConfigId);
  }

  return NextResponse.json({
    ok: true,
    settings,
    rules,
    requiresRepublish: Boolean(gated.resultsPublishedAt),
  });
}
