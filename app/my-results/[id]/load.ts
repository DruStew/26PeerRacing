import "server-only";

import { notFound, redirect } from "next/navigation";

import { loadResultStory } from "@/lib/result-story/load";
import type { ResultStory } from "@/lib/result-story/types";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { createServiceRoleSupabaseClient } from "@/lib/supabase/service-role";

/** The signed-in runner's id, or a trip through login and back to `path`. */
export async function requireRunner(path: string): Promise<string> {
  const supabase = await createServerSupabaseClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect(`/login?returnUrl=${encodeURIComponent(path)}`);
  return user.id;
}

export function requireServiceClient() {
  const service = createServiceRoleSupabaseClient();
  if (!service) throw new Error("Server is missing SUPABASE_SERVICE_ROLE_KEY.");
  return service;
}

/** The signed-in runner's own result. Anyone else's, or an unpublished one, is a 404. */
export async function requireResultStory(resultId: string, path: string): Promise<ResultStory> {
  const userId = await requireRunner(path);
  const story = await loadResultStory(requireServiceClient(), userId, resultId);
  if (!story) notFound();
  return story;
}
