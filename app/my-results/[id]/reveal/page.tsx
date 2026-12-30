import { redirect } from "next/navigation";

import { requireResultStory } from "@/app/my-results/[id]/load";
import { TeamReveal } from "@/components/results/story/TeamReveal";
import { hasReveal } from "@/lib/result-story/types";
import { MY_RESULTS_ROUTE } from "@/lib/routes";

export const dynamic = "force-dynamic";

export default async function TeamRevealPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const story = await requireResultStory(id, `${MY_RESULTS_ROUTE}/${id}/reveal`);
  if (!hasReveal(story)) redirect(story.links.result);
  return <TeamReveal story={story} />;
}
