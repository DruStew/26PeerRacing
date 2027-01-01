import { createHash } from "crypto";

import { NextResponse } from "next/server";

import { createServiceRoleSupabaseClient } from "@/lib/supabase/service-role";

export const dynamic = "force-dynamic";

const RATE_LIMIT_PER_HOUR = 20;

function ipHash(request: Request): string {
  const ip =
    request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ||
    request.headers.get("x-real-ip")?.trim() ||
    "unknown";
  return createHash("sha256").update(ip).digest("hex").slice(0, 32);
}

/** POST: home page sign-up to hear when the first race is set. */
export async function POST(request: Request) {
  let body: { email?: unknown; website?: unknown } | null;
  try {
    body = (await request.json()) as typeof body;
  } catch {
    body = null;
  }
  if (!body || typeof body !== "object") {
    return NextResponse.json({ ok: false, error: "Invalid request." }, { status: 400 });
  }

  // Honeypot: a filled hidden field is a bot. Answer as if it worked.
  if (body.website) return NextResponse.json({ ok: true });

  const email = String(body.email ?? "").trim().toLowerCase();
  if (email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return NextResponse.json(
      { ok: false, error: "Enter an email address like you@example.com." },
      { status: 400 },
    );
  }

  const failed = () =>
    NextResponse.json(
      { ok: false, error: "We couldn't save that just now. Please try again in a few minutes." },
      { status: 503 },
    );

  const service = createServiceRoleSupabaseClient();
  if (!service) {
    console.error("[race-news] service role is not configured");
    return failed();
  }

  const hash = ipHash(request);
  const { count, error: countError } = await service
    .from("race_news_signups")
    .select("id", { count: "exact", head: true })
    .eq("ip_hash", hash)
    .gte("created_at", new Date(Date.now() - 60 * 60 * 1000).toISOString());
  if (countError) {
    console.error("[race-news] lookup failed:", countError.message);
    return failed();
  }
  if ((count ?? 0) >= RATE_LIMIT_PER_HOUR) {
    return NextResponse.json(
      { ok: false, error: "Too many sign-ups from this connection. Please try again in an hour." },
      { status: 429 },
    );
  }

  // Signing up twice is fine and gets the same answer.
  const { error } = await service
    .from("race_news_signups")
    .upsert({ email, ip_hash: hash }, { onConflict: "email", ignoreDuplicates: true });
  if (error) {
    console.error("[race-news] insert failed:", error.message);
    return failed();
  }
  return NextResponse.json({ ok: true });
}
