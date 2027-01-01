import { rulesForPlacement, type PrizeCategory, type PrizeRule } from "./types";

const MAX_PRIZE_PLACE = 12;

export type PrizeMatch<R> = {
  category: PrizeCategory;
  division: string;
  place: number;
  prize: PrizeRule;
  /** Null when nobody finished in that spot. */
  winner: R | null;
};

/** Pair every prize in one award group with the runner who finished in that team and place. */
export function matchPrizes<R>(
  rules: PrizeRule[],
  category: PrizeCategory,
  divisions: Map<string, R[]>,
): PrizeMatch<R>[] {
  const matches: PrizeMatch<R>[] = [];
  for (const [division, runners] of divisions) {
    for (let place = 1; place <= MAX_PRIZE_PLACE; place++) {
      for (const prize of rulesForPlacement(rules, category, division, place)) {
        matches.push({ category, division, place, prize, winner: runners[place - 1] ?? null });
      }
    }
  }
  return matches;
}
