import type { Champion, FieldChart, Rival } from "@/lib/result-story/build";
import type { ShareCardData } from "@/lib/share/share-card";

/** Everything the result page and the team reveal need, ready to show. */
export type ResultStory = {
  raceTitle: string;
  distanceLabel: string;
  dateAndPlace: string;
  timeText: string;
  /** "10:14" a mile, when the distance is known. */
  paceText: string | null;
  overallPlaceText: string | null;
  finishers: number;
  team: string | null;
  teamPlace: number | null;
  teamPlaceText: string | null;
  teamSize: number;
  moneyLines: { label: string; amountText: string }[];
  totalWonText: string | null;
  prizes: { id: string; item: string; valueText: string }[];
  chart: FieldChart;
  rivals: Rival[];
  champions: Champion[];
  finishClip: { url: string; startSeconds: number } | null;
  share: ShareCardData;
  shareFileBase: string;
  links: { result: string; reveal: string; fullResults: string; event: string };
};

/** The reveal needs a team and a place to build up to. */
export function hasReveal(story: ResultStory): boolean {
  return story.team != null && story.teamPlace != null;
}
