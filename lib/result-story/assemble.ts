import { formatCalendarDate } from "@/lib/format-calendar-date";
import { ordinal } from "@/lib/ordinal";
import { formatFinishTime, formatUsd } from "@/lib/result-format";
import { buildChampions, buildFieldChart, buildRivals, type StoryRunner } from "@/lib/result-story/build";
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

  const money = [
    r.payoutCents > 0 && r.division
      ? { label: `Team ${r.division}, ${ordinal(r.divisionPlace)}`, cents: r.payoutCents }
      : null,
    r.femaleIncentivePayoutCents > 0
      ? { label: `Female incentive, ${ordinal(r.femaleIncentivePlace)}`, cents: r.femaleIncentivePayoutCents }
      : null,
    r.militaryIncentivePayoutCents > 0
      ? { label: `Military incentive, ${ordinal(r.militaryIncentivePlace)}`, cents: r.militaryIncentivePayoutCents }
      : null,
  ].filter((m) => m != null);
  const totalWon = money.reduce((s, m) => s + m.cents, 0);
  const totalWonText = totalWon > 0 ? formatUsd(totalWon) : null;

  const poolText = (place: number | null, pool: string, cents: number) =>
    place == null ? null : `${ordinal(place).toUpperCase()} ${pool} POOL${cents > 0 ? ` · ${formatUsd(cents)}` : ""}`;

  return {
    raceTitle: r.eventName,
    distanceLabel: r.distanceLabel,
    dateAndPlace: [r.raceDate ? formatCalendarDate(r.raceDate) : null, [r.city, r.state].filter(Boolean).join(", ")]
      .filter(Boolean)
      .join(" · "),
    timeText: formatFinishTime(r.finishTimeMs),
    paceText: pacePerMile(r.finishTimeMs, r.distanceLabel),
    overallPlaceText: r.overallRank ? ordinal(r.overallRank) : null,
    finishers,
    team: r.division,
    teamPlace: r.divisionPlace,
    teamPlaceText: r.divisionPlace ? ordinal(r.divisionPlace) : null,
    teamSize,
    moneyLines: money.map((m) => ({ label: m.label, amountText: formatUsd(m.cents) })),
    totalWonText,
    prizes: r.prizes.map((p) => ({ id: p.id, item: p.item, valueText: formatUsd(p.valueCents) })),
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
      femalePoolText: poolText(r.femaleIncentivePlace, "FEMALE", r.femaleIncentivePayoutCents),
      militaryPoolText: poolText(r.militaryIncentivePlace, "MILITARY", r.militaryIncentivePayoutCents),
      moneyLines:
        r.payoutCents > 0 && r.division
          ? [{ label: `TEAM ${r.division.toUpperCase()}`, amountText: formatUsd(r.payoutCents) }]
          : [],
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
