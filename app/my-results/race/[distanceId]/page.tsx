import { redirect } from "next/navigation";

import { requireRunner, requireServiceClient } from "@/app/my-results/[id]/load";
import { MY_RESULTS_ROUTE } from "@/lib/routes";

export const dynamic = "force-dynamic";

/**
 * The link in the "results are official" email. Re-publishing a race gives every result a new id,
 * so the email points at the race and this finds the runner's current result.
 */
export default async function MyResultForRacePage({ params }: { params: Promise<{ distanceId: string }> }) {
  const { distanceId } = await params;
  const userId = await requireRunner(`${MY_RESULTS_ROUTE}/race/${distanceId}`);
  const { data } = await requireServiceClient()
    .from("results")
    .select("id")
    .eq("distance_id", distanceId)
    .eq("user_id", userId)
    .eq("published", true)
    .order("overall_rank", { ascending: true })
    .limit(1)
    .maybeSingle();
  const id = (data as { id: string } | null)?.id;
  redirect(id ? `${MY_RESULTS_ROUTE}/${id}/reveal` : MY_RESULTS_ROUTE);
}
