import { assembleResultStory } from "@/lib/result-story/assemble";
import type { StoryRunner } from "@/lib/result-story/build";
import type { ResultStory } from "@/lib/result-story/types";

const TEAMS = [
  { team: "Alpha", runners: 10 },
  { team: "Bravo", runners: 16 },
  { team: "Charlie", runners: 27 },
  { team: "Delta", runners: 32 },
  { team: "Echo", runners: 15 },
];
const FIELD_SIZE = 100;

/** Finish times bunched in the middle like a real field, spread out at both ends. */
function sampleTimeMs(rank: number): number {
  const p = (rank - 0.5) / FIELD_SIZE;
  return Math.round(6580 + 480 * Math.log(p / (1 - p))) * 1000;
}

/** A made-up 100-runner race for the design playground. Never mixed with real results. */
export function sampleStory(): ResultStory {
  const field: StoryRunner[] = [];
  for (const t of TEAMS) {
    for (let i = 0; i < t.runners; i++) {
      field.push({
        id: `sample-${field.length + 1}`,
        firstName: "Sample",
        lastName: `Runner ${field.length + 1}`,
        finishTimeMs: sampleTimeMs(field.length + 1),
        overallRank: field.length + 1,
        team: t.team,
        teamPlace: i + 1,
        inFemalePool: field.length % 2 === 0,
        inMilitaryPool: field.length % 7 === 0,
      });
    }
  }
  const you = field.find((r) => r.team === "Charlie" && r.teamPlace === 3)!;

  const story = assembleResultStory({
    result: {
      id: you.id,
      eventId: "sample",
      distanceId: "sample",
      eventName: "Sample Race Weekend",
      raceDate: null,
      city: null,
      state: null,
      distanceLabel: "10 mile",
      bib: "128",
      finishTimeMs: you.finishTimeMs,
      overallRank: you.overallRank,
      division: you.team,
      divisionPlace: you.teamPlace,
      payoutCents: 20_000,
      femaleIncentiveDivision: "Alpha",
      femaleIncentivePlace: 15,
      femaleIncentivePayoutCents: 0,
      militaryIncentiveDivision: "Alpha",
      militaryIncentivePlace: 5,
      militaryIncentivePayoutCents: 0,
      prizes: [
        {
          id: "sample-prize",
          resultId: you.id,
          team: "Charlie",
          place: 3,
          item: "Engraved hard cooler",
          valueCents: 25_000,
        },
      ],
      publishedAt: null,
    },
    field,
    runnerName: "Jamie Example",
    sponsorLogoUrl: null,
    finishClip: null,
  });
  return {
    ...story,
    links: { result: "/dev/result-page", reveal: "/dev/result-page/reveal", fullResults: "/results", event: "/events" },
  };
}
