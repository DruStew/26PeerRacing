import Link from "next/link";

import { requireResultStory } from "@/app/my-results/[id]/load";
import { LandingNavbar } from "@/components/landing/LandingNavbar";
import { ResultPage } from "@/components/results/story/ResultPage";
import { MY_RESULTS_ROUTE } from "@/lib/routes";

export const dynamic = "force-dynamic";

export default async function RacerResultDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const story = await requireResultStory(id, `${MY_RESULTS_ROUTE}/${id}`);

  return (
    <div className="min-h-screen bg-[#fafbfc] font-sans text-[#1E3A5F]">
      <LandingNavbar />

      <main className="mx-auto max-w-3xl px-4 py-6 sm:px-6 sm:py-10">
        <Link
          href={MY_RESULTS_ROUTE}
          className="mb-4 inline-flex items-center gap-1 text-sm font-medium text-[#1E3A5F]/75 transition-colors hover:text-[#E87722]"
        >
          <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" aria-hidden>
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
          </svg>
          My Results
        </Link>

        <ResultPage story={story} />

        <div className="mt-8 flex flex-wrap items-center justify-center gap-3 sm:justify-start">
          {[
            { href: story.links.fullResults, label: "Full race results" },
            { href: story.links.event, label: "Event details" },
            { href: MY_RESULTS_ROUTE, label: "All my results" },
          ].map((l) => (
            <Link
              key={l.href}
              href={l.href}
              className="inline-flex min-h-11 items-center justify-center rounded-md border-2 border-[#1E3A5F]/20 px-5 text-sm font-semibold text-[#1E3A5F] transition-colors hover:border-[#E87722] hover:text-[#B4530F]"
            >
              {l.label}
            </Link>
          ))}
        </div>
      </main>
    </div>
  );
}
