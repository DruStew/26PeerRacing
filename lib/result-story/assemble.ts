import { formatCalendarDate } from "@/lib/format-calendar-date";
import { ordinal } from "@/lib/ordinal";
import { formatFinishTime, formatUsd } from "@/lib/result-format";
import { buildChampions, buildFieldChart, buildRivals, placeWithin, type StoryRunner } from "@/lib/result-story/build";
import { pacePerMile } from "@/lib/result-story/pace";
import type { ResultStory } from "@/lib/result-story/types";
import type { RacerResult } from "@/lib/results-racer";
import { MY_RESULTS_ROUTE } from "@/lib/routes";

/** Combine one runner's published result with the published field around it. */
export function assembleResultStory(args: {
  result: RacerResult;
  field: StoryRunner[];
  runnerName: string | null;
  sponsorLogoUrl: string | null;
  finishClip: ResultStory["finishClip"];
}): ResultStory {
  const { result: r, field, runnerName, sponsorLogoUrl, finishClip } = args;
  const finishers = field.length;
  const teamSize = r.division ? field.filter((f) => f.team === r.division).length : 0;

  const female = placeWithin(field.filter((f) => f.inFemalePool), r.id);
  const military = placeWithin(field.filter((f) => f.inMilitaryPool), r.id);
  const places = [
    r.overallRank
      ? { label: "Overall", placeText: ordinal(r.overallRank), ofText: `of ${finishers} ${finishers === 1 ? "finisher" : "finishers"}` }
      : null,
    female ? { label: "Female", placeText: ordinal(female.place), ofText: `of ${female.of}` } : null,
    military ? { label: "Military", placeText: ordinal(military.place), ofText: `of ${military.of}` } : null,
  ].filter((p) => p != null);
  // A producer can split an incentive into teams too. Then the check was won on a team, not across the pool.
  const incentiveWin = (pool: string, across: number | undefined, team: string | null, place: number | null) =>
    `${pool} incentive, ${team && across !== place ? `${team} ` : ""}${ordinal(place)}`;

  const money = [
    r.payoutCents > 0 && r.division
      ? { label: `Team ${r.division}, ${ordinal(r.divisionPlace)}`, cents: r.payoutCents }
      : null,
    r.femaleIncentivePayoutCents > 0
      ? {
          label: incentiveWin("Female", female?.place, r.femaleIncentiveDivision, r.femaleIncentivePlace),
          cents: r.femaleIncentivePayoutCents,
        }
      : null,
    r.militaryIncentivePayoutCents > 0
      ? {
          label: incentiveWin("Military", military?.place, r.militaryIncentiveDivision, r.militaryIncentivePlace),
          cents: r.militaryIncentivePayoutCents,
        }
      : null,
  ].filter((m) => m != null);
  const totalWon = money.reduce((s, m) => s + m.cents, 0);
  const totalWonText = totalWon > 0 ? formatUsd(totalWon) : null;

  // The producer decides whether runners see what each prize is worth.
  const prizes = r.prizes.map((p) => ({
    id: p.id,
    item: p.name,
    valueText: p.showRetailValue && p.retailValueCents > 0 ? `${formatUsd(p.retailValueCents)} value` : null,
  }));

  const poolText = (place: number | undefined, pool: string, cents: number) =>
    place == null ? null : `${ordinal(place).toUpperCase()} ${pool} POOL${cents > 0 ? ` · ${formatUsd(cents)}` : ""}`;

  return {
    raceTitle: r.eventName,
    distanceLabel: r.distanceLabel,
    dateAndPlace: [r.raceDate ? formatCalendarDate(r.raceDate) : null, [r.city, r.state].filter(Boolean).join(", ")]
      .filter(Boolean)
      .join(" · "),
    timeText: formatFinishTime(r.finishTimeMs),
    paceText: pacePerMile(r.finishTimeMs, r.distanceLabel),
    places,
    finishers,
    team: r.division,
    teamPlace: r.divisionPlace,
    teamPlaceText: r.divisionPlace ? ordinal(r.divisionPlace) : null,
    teamSize,
    moneyLines: money.map((m) => ({ label: m.label, amountText: formatUsd(m.cents) })),
    totalWonText,
    prizes,
    chart: buildFieldChart(field, r.id),
    rivals: buildRivals(field, r.id),
    champions: buildChampions(field),
    finishClip,
    share: {
      kind: "finish",
      eventName: r.eventName,
      distanceLabel: r.distanceLabel,
      runnerName,
      timeText: r.finishTimeMs != null ? formatFinishTime(r.finishTimeMs) : null,
      division: r.division,
      divisionPlaceText: r.divisionPlace ? ordinal(r.divisionPlace).toUpperCase() : null,
      overallText:
        r.overallRank != null
          ? `${ordinal(r.overallRank).toUpperCase()}${finishers > 0 ? ` OF ${finishers}` : ""} OVERALL`
          : null,
      femalePoolText: poolText(female?.place, "FEMALE", r.femaleIncentivePayoutCents),
      militaryPoolText: poolText(military?.place, "MILITARY", r.militaryIncentivePayoutCents),
      moneyLines:
        r.payoutCents > 0 && r.division
          ? [{ label: `TEAM ${r.division.toUpperCase()}`, amountText: formatUsd(r.payoutCents) }]
          : // No cash on the team: the card shows the prize won there instead.
            r.prizes
              .filter((p) => p.category === "main" && r.division)
              .map((p) => ({ label: "PRIZE", amountText: p.name })),
      totalWonText,
      sponsorLogoUrl,
    },
    shareFileBase: `${r.eventName.toLowerCase().replace(/[^a-z0-9]+/g, "-")}-finish`,
    links: {
      result: `${MY_RESULTS_ROUTE}/${r.id}`,
      reveal: `${MY_RESULTS_ROUTE}/${r.id}/reveal`,
      fullResults: `/events/${r.eventId}/results/${r.distanceId}`,
      event: `/events/${r.eventId}`,
    },
  };
}
