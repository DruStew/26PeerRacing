import { sortPrizes, type PrizeListItem } from "./types";

export type PrizeMatch<R> = {
  prize: PrizeListItem;
  /** The runner who finished in the prize's team and place, or null when nobody did. */
  winner: R | null;
};

/** Hand each prize to whoever finished in its team and place. `teams` lists runners in finish order. */
export function matchPrizes<R>(prizes: PrizeListItem[], teams: Map<string, R[]>): PrizeMatch<R>[] {
  return sortPrizes(prizes).map((prize) => ({
    prize,
    winner: teams.get(prize.team)?.[prize.place - 1] ?? null,
  }));
}
