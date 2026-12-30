import type { Metadata } from "next";

import { LandingNavbar } from "@/components/landing/LandingNavbar";
import { ResultPage } from "@/components/results/story/ResultPage";
import { sampleStory } from "@/lib/result-story/sample";

export const metadata: Metadata = { title: "Sample result page | Peer Racing", robots: { index: false } };

/** Design playground: the real result page with a made-up race. */
export default function SampleResultPage() {
  return (
    <div className="min-h-screen bg-[#fafbfc] font-sans text-[#1E3A5F]">
      <LandingNavbar />
      <main className="mx-auto max-w-3xl px-4 py-6 sm:px-6 sm:py-10">
        <p className="mb-4 text-sm font-semibold">Sample only. The runners, times and winnings are made up.</p>
        <ResultPage story={sampleStory()} />
      </main>
    </div>
  );
}
