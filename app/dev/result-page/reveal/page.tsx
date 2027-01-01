import type { Metadata } from "next";

import { TeamReveal } from "@/components/results/story/TeamReveal";
import { sampleStory } from "@/lib/result-story/sample";

export const metadata: Metadata = { title: "Sample team reveal | Peer Racing", robots: { index: false } };

/** Design playground: the real team reveal with a made-up race. */
export default function SampleRevealPage() {
  return <TeamReveal story={sampleStory()} />;
}
